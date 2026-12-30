import { describe, expect, it } from 'vitest'
import type { Motion, Touch, Vec } from '../../phone/gestures'
import { FingerReader, PaperReader } from './reader'
import { wrap } from './rules'

type Mat = [Vec, Vec, Vec]
const D = Math.PI / 180
const mul = (a: Mat, b: Mat) => a.map((r) => [0, 1, 2].map((j) => r[0] * b[0][j] + r[1] * b[1][j] + r[2] * b[2][j])) as Mat
const about = (axis: Vec, deg: number): Mat => {
  const [x, y, z] = axis
  const c = Math.cos(deg * D)
  const s = Math.sin(deg * D)
  const k = 1 - c
  return [
    [c + x * x * k, x * y * k - z * s, x * z * k + y * s],
    [y * x * k + z * s, c + y * y * k, y * z * k - x * s],
    [z * x * k - y * s, z * y * k + x * s, c + z * z * k],
  ]
}

/** A phone in someone's hands, with sensors like a real one. x is the player's right, y is up, and z is towards them. */
class FakePhone {
  t = 1000
  log: string[] = []
  dirs: number[] = []
  reader = new PaperReader({ tip: (d) => (this.log.push('tip'), this.dirs.push(d)), back: () => this.log.push('back') })
  /** Columns are the phone's own x, y and z. */
  private pose: Mat
  constructor(lean = 40, private readonly sign = 1, private readonly gyro = true) {
    this.pose = about([1, 0, 0], -lean)
    this.wait(400)
  }

  /** The way out of the screen, while the player looks straight at it. */
  private get normal(): Vec {
    return [this.pose[0][2], this.pose[1][2], this.pose[2][2]]
  }

  private read(turn: Vec) {
    this.t += 16
    const gravity = [0, 1, 2].map((j) => this.pose[1][j] * 9.8 * this.sign) as Vec
    this.reader.motion({ t: this.t, move: [0, 0, 0], gravity, ...(this.gyro && { turn }) } satisfies Motion)
  }

  /** Turns around an axis in the room. */
  spin(axis: Vec, deg: number, ms: number) {
    const steps = Math.max(1, Math.round(ms / 16))
    for (let i = 0; i < steps; i++) {
      const own = [0, 1, 2].map((j) => axis[0] * this.pose[0][j] + axis[1] * this.pose[1][j] + axis[2] * this.pose[2][j]) as Vec
      this.pose = mul(about(axis, deg / steps), this.pose)
      const rate = (deg / steps / 16) * 1000
      this.read(own.map((v) => v * rate) as Vec)
    }
    return this
  }

  /** Clockwise, as the player sees it. */
  steer(deg: number, ms = 600) {
    return this.spin(this.normal, -deg, ms)
  }

  wait(ms: number) {
    for (let i = 0; i < ms / 16; i++) this.read([0, 0, 0])
    return this
  }
}

/** Where "right" is for a player who looks at a leaning screen. It stays level. */
const RIGHT: Vec = [1, 0, 0]
const upFor = (lean: number): Vec => [0, Math.cos(lean * D), -Math.sin(lean * D)]

describe('turning like a steering wheel', () => {
  for (const lean of [0, 40, 70])
    for (const sign of [1, -1])
      it(`is followed when leaning ${lean}, gravity ${sign}`, () => {
        const p = new FakePhone(lean, sign)
        const from = p.reader.angle
        for (const by of [70, -140, 160, -90]) {
          const before = p.reader.angle
          p.steer(by).wait(200)
          expect(Math.abs(wrap(p.reader.angle - before - by))).toBeLessThan(3)
        }
        expect(Math.abs(wrap(p.reader.angle - from))).toBeLessThan(3)
        expect(p.log).toEqual([])
      })

  it('works without a gyroscope', () => {
    const p = new FakePhone(40, 1, false)
    const from = p.reader.angle
    p.steer(80).wait(300)
    expect(Math.abs(wrap(p.reader.angle - from - 80))).toBeLessThan(3)
  })

  it('is not a tip, even with a wobble', () => {
    const p = new FakePhone()
    p.steer(80, 300).spin(RIGHT, 25, 200).steer(-160, 300).spin([0, 1, 0], 30, 200).wait(300)
    expect(p.log).toEqual([])
  })

  it('remembers how it was before a tap', () => {
    const p = new FakePhone()
    p.wait(200)
    const before = p.reader.angle
    const t = p.t
    p.steer(8, 100)
    expect(Math.abs(wrap(p.reader.at(t) - before))).toBeLessThan(0.5)
  })
})

describe('tipping', () => {
  const lean = 40
  const ways: [string, Vec, number, number][] = [
    ['right', upFor(lean), 80, 0],
    ['left', upFor(lean), -80, 180],
    ['towards the floor', RIGHT, 80, -90],
    ['towards the ceiling', RIGHT, -80, 90],
  ]
  for (const sign of [1, -1])
    for (const ms of [250, 900, 2500])
      for (const [name, axis, deg, dir] of ways)
        it(`counts ${name} in ${ms} ms, gravity ${sign}`, () => {
          const p = new FakePhone(lean, sign)
          const from = p.reader.angle
          p.spin(axis, deg, ms)
          expect(p.log).toEqual(['tip'])
          p.spin(axis, -deg, ms).wait(300)
          expect(p.log).toEqual(['tip', 'back'])
          expect(Math.abs(wrap(p.dirs[0] - dir))).toBeLessThan(15)
          expect(Math.abs(wrap(p.reader.angle - from))).toBeLessThan(6)
        })

  it('knows the direction when the phone is turned', () => {
    const p = new FakePhone(lean).steer(90).wait(200)
    p.spin(upFor(lean), 80, 300)
    expect(Math.abs(wrap(p.dirs[0]))).toBeLessThan(15)
  })

  it('needs about 60 degrees', () => {
    expect(new FakePhone(lean).spin(RIGHT, 50, 300).spin(RIGHT, -50, 300).log).toEqual([])
    expect(new FakePhone(lean).spin(RIGHT, 68, 300).log).toEqual(['tip'])
  })

  it('works again and again', () => {
    const p = new FakePhone(lean)
    for (let i = 0; i < 20; i++) p.spin(RIGHT, 75, 250).spin(RIGHT, -75, 250).steer(i % 2 ? 60 : -60, 300)
    expect(p.log.filter((x) => x === 'tip').length).toBe(20)
    expect(p.log.filter((x) => x === 'back').length).toBe(20)
  })

  it('gives up when the phone stays there', () => {
    const p = new FakePhone(lean).spin(RIGHT, 80, 300).wait(2500)
    expect(p.log).toEqual(['tip', 'back'])
    expect(p.wait(500).log).toEqual(['tip', 'back'])
  })
})

describe('fingers', () => {
  const run = (...events: [number, Touch['kind'], number, number, number?][]) => {
    const log: string[] = []
    const r = new FingerReader({ tap: () => log.push('tap'), swipe: (x, y) => log.push(Math.abs(x) > Math.abs(y) ? (x > 0 ? 'right' : 'left') : y > 0 ? 'down' : 'up') })
    for (const [t, kind, x, y, id = 1] of events) r.touch({ t, kind, id, x, y })
    return log
  }
  it('tap', () => expect(run([0, 'down', 0.5, 0.5], [90, 'up', 0.51, 0.5])).toEqual(['tap']))
  it('swipe once', () => expect(run([0, 'down', 0.5, 0.5], [40, 'move', 0.6, 0.5], [80, 'move', 0.75, 0.5], [90, 'move', 0.9, 0.5], [99, 'up', 0.9, 0.5])).toEqual(['right']))
  it('swipe after resting', () => expect(run([0, 'down', 0.5, 0.5], [3000, 'move', 0.5, 0.49], [3060, 'move', 0.5, 0.4], [3100, 'move', 0.5, 0.3])).toEqual(['up']))
  it('rest and lift without doing anything', () => expect(run([0, 'down', 0.5, 0.5], [900, 'up', 0.5, 0.5])).toEqual([]))
  it('drift slowly without doing anything', () => expect(run(...Array.from({ length: 20 }, (_, i): [number, Touch['kind'], number, number] => [i * 100, i ? 'move' : 'down', 0.2 + i * 0.03, 0.5]))).toEqual([]))
  it('tap with one while the other rests', () => expect(run([0, 'down', 0.1, 0.5, 1], [500, 'down', 0.9, 0.5, 2], [600, 'up', 0.9, 0.5, 2])).toEqual(['tap']))
})
