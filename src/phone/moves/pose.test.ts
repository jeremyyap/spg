import { describe, expect, it } from 'vitest'
import { about, between, degrees, mul, turn, unit, type Quat } from '../../shared/quat'
import type { Vec } from './input'
import { PoseDragReader, PoseReader } from './pose'

const inverse = ([x, y, z, w]: Quat): Quat => [-x, -y, -z, w]

/** A phone in someone's hands, with sensors like a real one. x is the player's right, y is up, and z is towards them. */
class FakePhone {
  t = 1000
  reader: PoseReader
  private pose: Quat
  /** `roll` is how it is held: 90 is on its side, with its top to the left. */
  constructor({ lean = 35, roll = 90, sign = 1, drift = 0, page = [1, 0, 0] as Vec, text = [0, -1, 0] as Vec } = {}) {
    this.reader = new PoseReader(() => ({ right: page, text }))
    this.sign = sign
    this.drift = drift
    this.pose = mul(about([1, 0, 0], -lean), about([0, 0, 1], roll))
    this.wait(300)
    this.reader.recentre()
    this.wait(100)
    this.start = this.pose
  }
  private readonly sign: number
  private readonly drift: number
  private readonly start: Quat

  private read(rate: Vec) {
    this.t += 16
    const gravity = turn(inverse(this.pose), [0, 9.8 * this.sign, 0])
    this.reader.motion({ t: this.t, move: [0, 0, 0], gravity, turn: rate.map((v) => v + this.drift) as Vec })
  }

  /** Turns around an axis that the player sees: x is right, y is up along the screen, and z is out of it. */
  spin(axis: Vec, deg: number, ms = 600) {
    const steps = Math.round(ms / 16)
    // The player sees it from straight in front of the screen, which leans back.
    const lean = mul(this.start, about([0, 0, 1], -90))
    const real = turn(lean, axis)
    for (let i = 0; i < steps; i++) {
      this.pose = unit(mul(about(real, deg / steps), this.pose))
      const own = turn(inverse(this.pose), real)
      const k = (deg / steps / 16) * 1000 / Math.hypot(...real)
      this.read(own.map((v) => v * k) as Vec)
    }
    return this
  }

  wait(ms: number) {
    for (let i = 0; i < ms / 16; i++) this.read([0, 0, 0])
    return this
  }

  /** How far the reader is from the truth, in degrees. */
  off(...turns: Quat[]) {
    const real = turns.reduce((all, q) => mul(q, all))
    return degrees(mul(inverse(real), this.reader.pose))
  }
}

const X: Vec = [1, 0, 0]
const Y: Vec = [0, 1, 0]
const Z: Vec = [0, 0, 1]

describe('a phone that is turned freely', () => {
  it('follows a turn around every axis, whatever the sign of gravity', () => {
    for (const sign of [1, -1])
      for (const lean of [0, 35, 80])
        for (const axis of [X, Y, Z])
          for (const deg of [90, -90, 170])
            expect(new FakePhone({ sign, lean }).spin(axis, deg).off(about(axis, deg))).toBeLessThan(6)
  })

  it('goes all the way over and comes back', () => {
    const p = new FakePhone().spin(X, 180).wait(300).spin(Y, 180).wait(300).spin(X, -180).spin(Y, -180)
    expect(p.off(about(X, 180), about(Y, 180), about(X, -180), about(Y, -180))).toBeLessThan(8)
  })

  it('stays right through a minute of turning with a sensor that drifts', () => {
    const p = new FakePhone({ drift: 0.15 })
    const turns: Quat[] = []
    for (let i = 0; i < 25; i++) {
      const axis = [X, Y, Z][i % 3]
      const deg = [90, -180, 180, -90][i % 4]
      p.spin(axis, deg, 900).wait(1300)
      turns.push(about(axis, deg))
    }
    expect(p.off(...turns)).toBeLessThan(20)
  })

  it('knows when the screen can be read', () => {
    const p = new FakePhone()
    expect(p.reader.readable).toBe(true)
    p.spin(Y, 90)
    expect(p.reader.readable).toBe(false)
    p.wait(200)
    expect(p.reader.readable).toBe(false)
    p.spin(Y, -90).wait(200)
    expect(p.reader.readable).toBe(true)
  })

  it('starts again from however it is held', () => {
    const p = new FakePhone().spin(Y, 60).wait(200)
    p.reader.recentre()
    p.wait(50)
    expect(degrees(p.reader.pose)).toBeLessThan(2)
  })

  it('waits for a turn to end before it starts again', () => {
    const p = new FakePhone()
    p.reader.recentre()
    p.spin(Y, 80, 500).wait(100)
    expect(degrees(p.reader.pose)).toBeLessThan(2)
  })

  it('lets a slowly changing grip become the new one', () => {
    const p = new FakePhone().spin(X, 15).wait(4000)
    expect(degrees(p.reader.pose)).toBeLessThan(2)
  })

  it('gives someone who holds it upright their own left and right', () => {
    const p = new FakePhone({ roll: 0, lean: 20 })
    // Around the phone's own long side, which is upright here.
    for (let i = 0; i < 40; i++) p.reader.motion({ t: (p.t += 16), move: [0, 0, 0], gravity: turn(about(Y, 90 * i / 40 * -1), turn(about(X, 20), [0, 9.8, 0])), turn: [0, 90 / 40 / 0.016, 0] })
    expect(between(turn(p.reader.pose, Z), X)).toBeLessThan(12)
  })
})

describe('without motion', () => {
  it('rolls the way the finger goes', () => {
    const r = new PoseDragReader()
    const at = (kind: 'down' | 'move' | 'up', x: number, y: number) => r.touch({ t: 0, id: 1, kind, x, y })
    at('down', 0.2, 0.5)
    at('move', 0.575, 0.5)
    at('up', 0.575, 0.5)
    // What faced the player now faces right, and what was on the left faces the player.
    expect(between(turn(r.pose, Z), X)).toBeLessThan(1)
    expect(at('move', 0.9, 0.5)).toBe(false)
    at('down', 0.5, 0.2)
    at('up', 0.5, 0.575)
    expect(between(turn(r.pose, [-1, 0, 0]), [0, -1, 0])).toBeLessThan(1)
  })
})
