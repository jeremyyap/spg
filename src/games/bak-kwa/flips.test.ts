import { describe, expect, it } from 'vitest'
import type { Vec } from '../lo-hei/gestures'
import { FlipReader, SwipeReader } from './flips'
import type { Flip, Move } from './rules'

/**
 * A pretend phone in pretend hands. World axes are the player's right, far
 * side and up. It reports what a real phone's sensors would.
 */
class Hands {
  t = 0
  /** The phone's x, y and z axes in the world. */
  axes: [Vec, Vec, Vec]
  readonly got: { move: Move; at: number }[] = []
  starts = 0
  cancels = 0
  readonly reader: FlipReader

  constructor(private readonly o: { topLeft: boolean; iphone: boolean; tilt?: number; wrongScreen?: boolean; noise?: number }) {
    this.axes = o.topLeft ? [[0, 1, 0], [-1, 0, 0], [0, 0, 1]] : [[0, -1, 0], [1, 0, 0], [0, 0, 1]]
    const right: Vec = [0, o.topLeft !== !!o.wrongScreen ? -1 : 1, 0]
    this.reader = new FlipReader(
      { start: () => this.starts++, cancel: () => this.cancels++, move: (move, at) => this.got.push({ move, at }) },
      () => ({ right, long: [0, 1, 0] }))
    // Tipped towards the player, to read the screen.
    this.rotate([1, 0, 0], o.tilt ?? 25)
    this.reader.calibrate()
    this.hold(600)
  }

  private rotate(axis: Vec, degrees: number) {
    const a = (degrees * Math.PI) / 180
    const [x, y, z] = axis
    this.axes = this.axes.map((v): Vec => {
      const c: Vec = [y * v[2] - z * v[1], z * v[0] - x * v[2], x * v[1] - y * v[0]]
      const d = (x * v[0] + y * v[1] + z * v[2]) * (1 - Math.cos(a))
      return [0, 1, 2].map((i) => v[i] * Math.cos(a) + c[i] * Math.sin(a) + axis[i] * d) as Vec
    }) as [Vec, Vec, Vec]
  }

  private sample(spin: Vec, accel: Vec) {
    const n = () => (Math.random() - 0.5) * (this.o.noise ?? 0.3)
    const seen = (v: Vec) => this.axes.map((a) => a[0] * v[0] + a[1] * v[1] + a[2] * v[2]) as Vec
    const s = this.o.iphone ? -1 : 1
    this.reader.motion({
      t: this.t,
      gravity: seen([0, 0, 9.8 * s]),
      move: seen([accel[0] * s + n(), accel[1] * s + n(), accel[2] * s + n()]),
      turn: seen(spin).map((x) => x + n() * 20) as Vec,
    })
    this.t += 16
  }

  hold(ms: number) {
    for (let t = 0; t < ms; t += 16) this.sample([0, 0, 0], [0, 0, 0])
  }

  /** Turns smoothly by `degrees`, with a scoop upwards like a real flip. */
  turn(flip: Flip, ms = 450, degrees = 180, pauseAt = 0) {
    const axis = ({ away: [-1, 0, 0], towards: [1, 0, 0], right: [0, 1, 0], left: [0, -1, 0] } as Record<Flip, Vec>)[flip]
    const steps = Math.round(ms / 16)
    for (let i = 0; i < steps; i++) {
      if (pauseAt && i === Math.round(steps / 2)) this.hold(pauseAt)
      const ease = (k: number) => (1 - Math.cos(k * Math.PI)) / 2
      const d = (ease((i + 1) / steps) - ease(i / steps)) * degrees
      this.rotate(axis, d)
      const w = d / 0.016
      const T = ms / 1000
      this.sample([axis[0] * w, axis[1] * w, axis[2] * w], [0, 0, 0.06 * (2 * Math.PI / T) ** 2 / 2 * Math.cos((i / steps) * 2 * Math.PI)])
    }
  }

  /** Raises or lowers the phone by `height` metres. */
  raise(height: number, ms: number) {
    const T = ms / 1000
    for (let t = 0; t < ms; t += 16) this.sample([0, 0, 0], [0, 0, ((height * 2 * Math.PI) / T ** 2) * Math.sin((t / ms) * 2 * Math.PI)])
  }

  next() {
    this.hold(1000)
    this.reader.arm()
    this.hold(300)
  }
}

const holds = [true, false].flatMap((topLeft) => [true, false].map((iphone) => ({ topLeft, iphone })))
const FLIPS: Flip[] = ['away', 'towards', 'left', 'right']

describe.each(holds)('held with top left: $topLeft, iPhone: $iphone', (how) => {
  it('reads every flip after every other flip, face up or down', () => {
    const h = new Hands(how)
    const asked: Move[] = FLIPS.flatMap((a) => FLIPS.flatMap((b) => [a, b]))
    for (const f of asked) {
      h.next()
      h.turn(f as Flip)
    }
    expect(h.got.map((g) => g.move)).toEqual(asked)
  })

  it('reads slow flips the same, and times them from when they start', () => {
    const h = new Hands(how)
    for (const [f, ms] of [['away', 250], ['left', 1500], ['right', 3000], ['towards', 3000]] as const) {
      h.next()
      const from = h.t
      h.turn(f, ms)
      expect(h.got.at(-1)?.move).toBe(f)
      const lag = h.got.at(-1)!.at - from
      expect(lag).toBeGreaterThanOrEqual(-20)
      expect(lag).toBeLessThan(ms * 0.2)
    }
  })

  it('allows a pause halfway to change hands', () => {
    const h = new Hands(how)
    h.next()
    h.turn('right', 700, 180, 900)
    expect(h.got.map((g) => g.move)).toEqual(['right'])
  })

  it('reads a lift, fast or slow, and not the way back down', () => {
    const h = new Hands(how)
    for (const [height, ms] of [[0.25, 350], [0.3, 700], [0.3, 1200]]) {
      h.next()
      const n = h.got.length
      h.raise(height, ms)
      expect(h.got.slice(n).map((g) => g.move)).toEqual(['lift'])
      h.next()
      h.raise(-height, ms)
      h.hold(600)
      expect(h.got.length).toBe(n + 1)
      h.reader.disarm()
    }
    h.next()
    h.turn('left')
    expect(h.got.at(-1)?.move).toBe('left')
  })
})

describe('forgiving', () => {
  const how = { topLeft: true, iphone: false }
  it('copes with sloppy half turns that never get level', () => {
    const h = new Hands(how)
    for (const f of [...FLIPS, ...FLIPS]) {
      h.next()
      h.turn(f, 400, 160)
      h.hold(900)
      h.turn(f, 300, 20)
    }
    expect(h.got.map((g) => g.move)).toEqual([...FLIPS, ...FLIPS])
  })
  it('trusts the tilt over a browser that has its rotation the wrong way round', () => {
    const h = new Hands({ ...how, wrongScreen: true })
    h.next()
    h.turn('away')
    expect(h.got[0]?.move).toBe('away')
  })
  it('works when held perfectly flat', () => {
    const h = new Hands({ ...how, tilt: 0 })
    h.next()
    h.turn('right')
    expect(h.got[0]?.move).toBe('right')
  })
  it('does nothing for a tilt that goes back, or while not armed', () => {
    const h = new Hands(how)
    h.hold(500)
    h.turn('away')
    expect(h.got).toEqual([])
    h.next()
    h.turn('left', 400, 60)
    h.turn('right', 400, 60)
    h.hold(400)
    expect(h.got).toEqual([])
    expect([h.starts, h.cancels]).toEqual([1, 1])
  })
  it('does not mistake shaky hands for a lift', () => {
    const h = new Hands({ ...how, noise: 1.5 })
    h.next()
    h.hold(20_000)
    expect(h.got).toEqual([])
  })
})

describe('touch', () => {
  it('reads swipes and a tap', () => {
    const got: Move[] = []
    const r = new SwipeReader({ move: (m) => got.push(m) })
    const go = (dx: number, dy: number, armed = true) => {
      if (armed) r.arm()
      r.touch({ t: 0, id: 1, kind: 'down', x: 0.5, y: 0.5 })
      r.touch({ t: 50, id: 1, kind: 'move', x: 0.5 + dx, y: 0.5 + dy })
      r.touch({ t: 90, id: 1, kind: 'up', x: 0.5 + dx, y: 0.5 + dy })
    }
    go(0, -0.3)
    go(0, 0.3)
    go(-0.3, 0.05)
    go(0.3, 0)
    go(0, 0)
    go(0.3, 0, false)
    expect(got).toEqual(['away', 'towards', 'left', 'right', 'lift'])
  })
})
