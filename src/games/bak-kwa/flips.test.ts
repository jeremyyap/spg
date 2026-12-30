import { describe, expect, it } from 'vitest'
import type { Vec } from '../../phone/gestures'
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
  readonly got: { move: Move; at: number; clear: number }[] = []
  starts = 0
  cancels = 0
  readonly reader: FlipReader
  private readonly text: Vec

  constructor(private readonly o: { topLeft: boolean; iphone: boolean; tilt?: number; noise?: number; upright?: boolean; over?: boolean }) {
    this.axes = o.upright ? [[1, 0, 0], [0, 1, 0], [0, 0, 1]] : o.topLeft ? [[0, 1, 0], [-1, 0, 0], [0, 0, 1]] : [[0, -1, 0], [1, 0, 0], [0, 0, 1]]
    const right: Vec = o.upright ? [1, 0, 0] : [0, o.topLeft ? -1 : 1, 0]
    // The text on an upright page is made for the top on the left. `over` turns it upside down.
    const text: Vec = this.text = [0, (o.upright || o.topLeft) !== !!o.over ? -1 : 1, 0]
    this.reader = new FlipReader(
      { start: () => this.starts++, cancel: () => this.cancels++, move: (move, at, clear) => this.got.push({ move, at, clear }) },
      () => ({ right, long: [0, 1, 0], text }))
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

  /** Turns the phone at an even speed around any axis. */
  twist(axis: Vec, degrees: number, ms: number) {
    const steps = Math.round(ms / 16)
    for (let i = 0; i < steps; i++) {
      this.rotate(axis, degrees / steps)
      this.sample(axis.map((x) => (x * degrees) / (ms / 1000)) as Vec, [0, 0, 0])
    }
  }

  hold(ms: number) {
    for (let t = 0; t < ms; t += 16) this.sample([0, 0, 0], [0, 0, 0])
  }

  /** Turns smoothly by `degrees`, with a scoop upwards like a real flip. */
  turn(flip: Flip, ms = 450, degrees = 180, pauseAt = 0, crooked = 0) {
    const straight = ({ away: [-1, 0, 0], towards: [1, 0, 0], right: [0, 1, 0], left: [0, -1, 0] } as Record<Flip, Vec>)[flip]
    const a = (crooked * Math.PI) / 180
    const axis: Vec = [straight[0] * Math.cos(a) - straight[1] * Math.sin(a), straight[0] * Math.sin(a) + straight[1] * Math.cos(a), 0]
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

  /** Brings the long side back to `off` degrees from straight across, tipped by `lean`. */
  straighten(off: number, lean: number) {
    const across = this.axes[1]
    const now = (Math.atan2(across[1], across[0]) * 180) / Math.PI
    const near = Math.round(now / 180) * 180
    this.twist([0, 0, 1], near + off - now, 300)
    const z = this.axes[2]
    const tip = (Math.atan2(-z[1] * Math.sign(z[2]), Math.abs(z[2])) * 180) / Math.PI
    this.twist([1, 0, 0], lean - tip, 300)
  }

  /** Turns it face up and round until its words can be read. */
  faceWords() {
    if (this.axes[2][2] < 0) this.twist([1, 0, 0], 180, 500)
    if (this.axes[1][0] * this.text[1] * (this.reader.over ? -1 : 1) < 0) this.twist([0, 0, 1], 180, 600)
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

describe('which way round', () => {
  // Someone taps Ready with the phone upright, then turns it until the words face them.
  it.each([true, false].flatMap((iphone) => [0, 8, -8].map((lean) => ({ topLeft: true, iphone, lean }))))(
    'goes by the words after a turn from upright to sideways: iPhone $iphone, leaning $lean', ({ topLeft, iphone, lean }) => {
      const h = new Hands({ topLeft, iphone, upright: true, tilt: 40 })
      h.twist([1, 0, 0], lean - 40, 300)
      h.twist([0, 0, 1], topLeft ? 90 : -90, 400)
      for (const f of ['away', 'left', 'towards', 'right', 'away'] as const) {
        h.next()
        h.turn(f)
      }
      expect(h.got.map((g) => g.move)).toEqual(['away', 'left', 'towards', 'right', 'away'])
    })

  it('still knows after practice, a tap on Ready and a second countdown', () => {
    for (const { topLeft, iphone } of holds) for (const over of [false, true]) {
      const h = new Hands({ topLeft, iphone, tilt: 5 })
      h.next()
      h.turn('left')
      h.hold(400)
      // Some leave it face down when the countdown starts.
      if (!over) h.turn('right')
      h.reader.calibrate()
      h.hold(1500)
      for (const f of FLIPS) {
        h.next()
        h.turn(f)
      }
      expect(h.got.slice(1).map((g) => g.move)).toEqual(FLIPS)
    }
  })

  // Tipping the phone to tap Ready, then turning it while tipped, looks like a sideways hold.
  it('gets the first flip right after a tap on Ready with the phone upright', () => {
    for (const { topLeft, iphone } of holds) for (const lean of [0, 35, -35]) for (const f of FLIPS) {
      const h = new Hands({ topLeft, iphone, tilt: 15 })
      for (const p of FLIPS) {
        h.next()
        h.turn(p)
      }
      const side = topLeft ? 1 : -1
      h.twist([0, 0, 1], -90 * side, 500)
      h.twist([1, 0, 0], 20, 300)
      h.twist([0, 1, 0], lean, 300)
      h.hold(600)
      h.reader.calibrate()
      h.hold(300)
      h.twist([0, 1, 0], -lean, 300)
      h.twist([0, 0, 1], 90 * side, 500)
      h.hold(300)
      h.straighten(0, 10)
      h.next()
      h.turn(f)
      expect(h.got.at(-1)?.move).toBe(f)
    }
  })

  it('keeps its bearings from one game to the next, whatever the hands do in between', () => {
    for (let n = 0; n < 60; n++) {
      const h = new Hands({ topLeft: n % 2 > 0, iphone: n % 4 > 1, tilt: 15 })
      const some = Array.from({ length: 7 }, () => FLIPS[Math.floor(Math.random() * 4)])
      for (const round of [FLIPS, some, FLIPS, some]) {
        const before = h.got.length
        for (const f of round) {
          h.next()
          h.turn(f)
        }
        expect(h.got.slice(before).map((g) => g.move)).toEqual(round)
        h.hold(500)
        // Turn it upright, tip it to read, tap a button, and take it by both ends again.
        const side = Math.random() < 0.5 ? 1 : -1
        const way = Math.random() * 2 * Math.PI
        const axis: Vec = [Math.cos(way), Math.sin(way), 0]
        h.twist([0, 0, 1], 90 * side, 500)
        h.twist(axis, 40, 300)
        h.hold(Math.random() * 2000)
        h.reader.calibrate()
        h.hold(Math.random() * 1000)
        h.twist(axis, -40, 300)
        h.twist([0, 0, 1], 90 * (Math.random() < 0.5 ? 1 : -1), 500)
        h.faceWords()
      }
    }
  })

  it('turns the words round for someone who never let go', () => {
    for (const { topLeft, iphone } of holds) for (const first of FLIPS) {
      const h = new Hands({ topLeft, iphone, tilt: 10 })
      // These leave it face up, with the words upside down.
      for (const f of ['away', 'left'] as const) {
        h.next()
        h.turn(f)
      }
      h.hold(2000)
      h.reader.calibrate()
      expect(h.reader.over).toBe(true)
      h.next()
      h.turn(first)
      expect(h.got.at(-1)?.move).toBe(first)
    }
  })

  it('turns the words round when they came up in the middle of a flip', () => {
    for (const { topLeft, iphone } of holds) for (const last of ['left', 'right'] as const) {
      const h = new Hands({ topLeft, iphone, tilt: 10 })
      h.next()
      h.turn('away')
      h.hold(1000)
      h.turn(last, 300, 90)
      h.reader.calibrate()
      h.turn(last, 300, 90)
      h.hold(1200)
      expect(h.reader.over).toBe(true)
      h.next()
      h.turn('towards')
      expect(h.got.at(-1)?.move).toBe('towards')
    }
  })

  it('goes by the words even without a practice, and can be put right if they are upside down', () => {
    const h = new Hands({ topLeft: true, iphone: true, over: true, tilt: 10 })
    h.next()
    h.turn('away')
    h.next()
    h.turn('towards')
    expect(h.got.map((g) => g.move)).toEqual(['towards', 'away'])
    h.reader.swapSides()
    h.hold(1000)
    h.reader.calibrate()
    h.next()
    h.turn('away')
    expect(h.got.at(-1)?.move).toBe('away')
  })

  it('does not take raising the phone into place for a lift', () => {
    const h = new Hands({ topLeft: true, iphone: true })
    h.hold(1000)
    h.reader.arm(false)
    h.raise(0.28, 500)
    h.hold(400)
    h.turn('away')
    expect(h.got.map((g) => g.move)).toEqual(['away'])
  })

  it('reads long random games with crooked flips and wandering hands', () => {
    for (let game = 0; game < 40; game++) {
      const h = new Hands({ topLeft: game % 2 > 0, iphone: game % 4 > 1, tilt: Math.random() * 30 })
      const asked: Flip[] = []
      for (let i = 0; i < 40; i++) {
        const f = FLIPS[Math.floor(Math.random() * 4)]
        const crooked = (Math.random() - 0.5) * 50
        asked.push(f)
        h.next()
        h.turn(f, 250 + Math.random() * 900, 180, Math.random() < 0.3 ? 400 : 0, crooked)
        // Hands straighten out again, but never quite.
        h.straighten(Math.random() * 16 - 8, Math.random() * 30 - 15)
      }
      expect(h.got.map((g) => g.move)).toEqual(asked)
    }
  })
})

describe('timing', () => {
  // Waiting hands tremble, and often start to tip the phone before the glow.
  it('knows when a flip really began, even after an early tip', () => {
    const h = new Hands({ topLeft: true, iphone: true, tilt: 10 })
    h.next()
    h.twist([-1, 0, 0], 16, 300)
    for (let i = 0; i < 8; i++) h.twist([i % 2 ? 1 : -1, 0, 0], 6, 120)
    const from = h.t
    h.turn('away')
    expect(h.got[0].move).toBe('away')
    expect(h.got[0].at).toBeLessThan(from - 1000)
    expect(h.got[0].clear - from).toBeGreaterThan(0)
    expect(h.got[0].clear - from).toBeLessThan(200)
  })
  it('knows when a lift really began', () => {
    const h = new Hands({ topLeft: true, iphone: true })
    h.next()
    const from = h.t
    h.raise(0.28, 450)
    expect(h.got[0].clear - from).toBeGreaterThan(0)
    expect(h.got[0].clear - from).toBeLessThan(250)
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
    const h = new Hands({ ...how, noise: 1.2 })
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
