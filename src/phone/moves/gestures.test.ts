import { describe, expect, it } from 'vitest'
import { gestureFor, isDone, leaning, type Gesture } from './gestures'
import type { Motion, Vec } from './input'

const G: Vec = [0, 6.9, 6.9] // Held at 45 degrees
const UP: Vec = [0, 0.707, 0.707]
const SIDE: Vec = [1, 0, 0]
const scale = (v: Vec, k: number): Vec => [v[0] * k, v[1] * k, v[2] * k]

/** Shakes at 3 Hz and returns the seconds it took, or null if it never finished. */
function shake(g: Gesture, axis: Vec, force = 14, limit = 3) {
  for (let t = 0; t < limit * 1000; t += 16) {
    g.motion!({ t, move: scale(axis, force * Math.sin((t / 1000) * 3 * 2 * Math.PI)), gravity: G })
    if (isDone(g)) return t / 1000
  }
  return null
}

const finger = (g: Gesture, id: number, points: [number, number][], from = 0) =>
  points.forEach(([x, y], i) =>
    g.touch!({ t: from + i * 16, id, x, y, kind: i === 0 ? 'down' : i === points.length - 1 ? 'up' : 'move' }))
const path = (n: number, f: (k: number) => [number, number]) => Array.from({ length: n + 1 }, (_, i) => f(i / n))

describe('motion', () => {
  it('shakes sideways and up and down in about a second', () => {
    expect(shake(gestureFor('shake-sideways', true), SIDE)).toBeLessThan(1.4)
    expect(shake(gestureFor('shake-up-down', true), UP)).toBeLessThan(1.4)
  })
  it('accepts a sloppy diagonal, but only for the one it is closer to', () => {
    const at = (degrees: number): Vec => {
      const a = (degrees * Math.PI) / 180
      return [Math.cos(a), Math.sin(a) * 0.707, Math.sin(a) * 0.707]
    }
    expect(shake(gestureFor('shake-sideways', true), at(40))).not.toBeNull()
    expect(shake(gestureFor('shake-up-down', true), at(40))).toBeNull()
    expect(shake(gestureFor('shake-up-down', true), at(50))).not.toBeNull()
    expect(shake(gestureFor('shake-sideways', true), at(50))).toBeNull()
  })
  it('shakes in any direction when the direction does not matter', () => {
    for (const way of [SIDE, UP]) {
      expect(shake(gestureFor('shake', true, 6), way)).toBeLessThan(1.4)
      expect(shake(gestureFor('shake', true, 6), way, 3)).toBeNull()
    }
  })
  it('ignores the clearly wrong direction, and a hand that is only trembling', () => {
    expect(shake(gestureFor('shake-sideways', true), UP)).toBeNull()
    expect(shake(gestureFor('shake-up-down', true), SIDE)).toBeNull()
    expect(shake(gestureFor('shake-sideways', true), SIDE, 3)).toBeNull()
  })
  it('tells sideways from up and down, even though a real arm swings in an arc', () => {
    // A phone at the end of a forearm that swings `swing` degrees each way around `rest`.
    const swing = (action: 'shake-sideways' | 'shake-up-down', how: 'up' | 'level' | 'wave', rest: number, swing: number, hz: number) => {
      const g = gestureFor(action, true)
      const at = (t: number) => {
        const a = (rest + swing * Math.sin(t * hz * 2 * Math.PI)) * (Math.PI / 180)
        return [0.35 * Math.cos(a), 0.35 * Math.sin(a)]
      }
      const h = 0.002
      for (let t = 0; t < 3; t += 1 / 60) {
        const [out, along] = [0, 1].map((k) => (at(t + h)[k] - 2 * at(t)[k] + at(t - h)[k]) / (h * h))
        // Up and down with the arm pointing forward, sideways with it pointing forward, or waving with it pointing up.
        const [x, up, back] = { up: [0, along, out], level: [along, 0, out], wave: [along, out, 0] }[how]
        g.motion!({ t: t * 1000, move: [x, (up - back) * 0.707, (up + back) * 0.707], gravity: G })
      }
      return g
    }
    for (const hz of [2, 3, 4])
      for (const degrees of [15, 25, 35])
        for (const rest of [-20, 0, 20])
          for (const how of ['up', 'level', 'wave'] as const) {
            const [right, wrong] = how === 'up' ? (['shake-up-down', 'shake-sideways'] as const) : (['shake-sideways', 'shake-up-down'] as const)
            const name = `${how}, ${hz} Hz, ${degrees} degrees around ${rest}`
            expect(isDone(swing(right, how, rest, degrees, hz)), name).toBe(true)
            expect(swing(wrong, how, rest, degrees, hz).progress, name).toBeLessThan(0.4)
          }
  })
  it.each([-1, 1])('tips when the phone is tipped over to either side and not when it is level (%i)', (side) => {
    const g = gestureFor('tip', true)
    const at = (t: number, degrees: number) => {
      const a = (degrees * Math.PI) / 180
      g.motion!({ t, move: [0, 0, 0], gravity: [9.8 * Math.sin(a), 9.8 * Math.cos(a), 0] })
    }
    for (let t = 0; t < 1000; t += 16) at(t, 20 * Math.sin(t))
    expect(g.progress).toBe(0)
    for (let t = 1000; t < 1600; t += 16) at(t, 90 * side)
    expect(isDone(g)).toBe(true)
  })
})

describe('leaning', () => {
  it('is the same on phones that report gravity the other way round', () => {
    for (const sign of [1, -1]) {
      const at = (left: number): [number, number, number] => {
        const a = (left * Math.PI) / 180
        return [-Math.sin(a) * 7 * sign, -Math.cos(a) * 7 * sign, -6 * sign]
      }
      expect(leaning(at(0), at(90))).toBeCloseTo(90)
      expect(leaning(at(10), at(-60))).toBeCloseTo(-70)
    }
  })

  it('says nothing when the phone lies flat', () => {
    expect(leaning([0, 0.5, 9.8], [9, 0, 2])).toBeUndefined()
  })
})

describe('touch', () => {
  it('cuts with three swipes, however they go', () => {
    const g = gestureFor('cut-across', true)
    for (const [a, b] of [[0.2, 0.7], [0.7, 0.2]] as const) finger(g, 1, path(6, (k) => [a + (b - a) * k, 0.5]))
    expect(isDone(g)).toBe(false)
    finger(g, 1, path(6, (k) => [0.2 + k * 0.5, 0.5 + k * 0.2]))
    expect(isDone(g)).toBe(true)
  })
  it('tells pinching from pulling apart, not the reverse', () => {
    const move = (g: Gesture, gaps: number[]) => {
      gaps.forEach((gap, i) => {
        for (const id of [1, 2])
          g.touch!({ t: i, id, kind: i ? 'move' : 'down', x: 0.5 + (id === 1 ? -gap : gap) / 2, y: 0.5 })
      })
      for (const id of [1, 2]) g.touch!({ t: 99, id, kind: 'up', x: 0, y: 0 })
    }
    const together = [0.6, 0.5, 0.4, 0.3, 0.2]
    const apart = [...together].reverse()
    const lime = gestureFor('pinch', true)
    const pack = gestureFor('spread', true)
    move(lime, apart)
    move(pack, together)
    expect([lime.progress, pack.progress]).toEqual([0, 0])
    for (let i = 1; i <= 3; i++) {
      move(lime, together)
      move(pack, apart)
      // One each, however far the fingers go.
      expect([lime.progress, pack.progress]).toEqual([expect.closeTo(i / 3), expect.closeTo(i / 3)])
    }
    expect([isDone(lime), isDone(pack)]).toEqual([true, true])
  })

  it('counts pinches without lifting the fingers, once they have gone back', () => {
    const gaps = [0.6, 0.45, 0.3, 0.2, 0.3, 0.45, 0.6, 0.45, 0.3, 0.2, 0.3, 0.45, 0.6, 0.45, 0.3, 0.2]
    for (const action of ['pinch', 'spread'] as const) {
      const g = gestureFor(action, true)
      const path = action === 'pinch' ? gaps : gaps.map((v) => 0.8 - v)
      path.forEach((gap, i) => {
        for (const id of [1, 2]) g.touch!({ t: i, id, kind: i ? 'move' : 'down', x: 0.5 + (id === 1 ? -gap : gap) / 2, y: 0.5 })
        if (i === 3) expect(g.progress).toBeCloseTo(1 / 3)
      })
      expect(isDone(g)).toBe(true)
    }
  })
  it('needs no more than one thumb and finger, even with the other thumb resting on the screen', () => {
    // On a phone 71 mm wide, from 45 mm apart to 20 mm, and the other way.
    for (const [action, from, to] of [['pinch', 45, 20], ['spread', 20, 45]] as const) {
      const g = gestureFor(action, true)
      g.touch!({ t: 0, id: 9, kind: 'down', x: 0.02, y: 1.2 })
      for (let n = 0; n < 3; n++) {
        for (let i = 0; i <= 10; i++)
          for (const id of [1, 2])
            g.touch!({ t: i, id, kind: i ? 'move' : 'down', x: 0.5 + ((id === 1 ? -1 : 1) * (from + ((to - from) * i) / 10)) / 71 / 2, y: 0.8 })
        for (const id of [1, 2]) g.touch!({ t: 11, id, kind: 'up', x: 0, y: 0 })
      }
      expect(isDone(g)).toBe(true)
    }
  })
  it('turns with circles in either direction, and not with a straight line', () => {
    for (const way of [1, -1]) {
      const g = gestureFor('circle', true)
      finger(g, 1, path(60, (k) => [0.5 + 0.2 * Math.cos(way * k * 11), 0.5 + 0.17 * Math.sin(way * k * 11)]))
      expect(isDone(g)).toBe(true)
    }
    const g = gestureFor('circle', true)
    for (let i = 0; i < 6; i++) finger(g, 1, path(10, (k) => [0.1 + k * 0.8, 0.5]))
    expect(g.progress).toBeLessThan(0.1)
  })
  it('cuts down with three swipes up or down, not with taps or swipes across', () => {
    const g = gestureFor('cut-down', true)
    finger(g, 1, [[0.5, 0.5], [0.5, 0.5]])
    finger(g, 1, path(10, (k) => [0.2 + 0.6 * k, 0.8]))
    expect(g.progress).toBe(0)
    for (let i = 0; i < 3; i++) {
      expect(isDone(g)).toBe(false)
      finger(g, i, path(10, (k) => [0.5, i % 2 ? 1 - 0.4 * k : 0.6 + 0.4 * k]))
    }
    expect(isDone(g)).toBe(true)
  })
  it('has a version of every motion for phones without sensors', () => {
    const rub = (axis: 'x' | 'y') =>
      path(120, (k) => {
        const p = 0.5 + 0.2 * Math.sin(k * 24)
        return axis === 'x' ? [p, 0.5] : [0.5, p]
      })
    const grate = gestureFor('shake-sideways', false)
    const pound = gestureFor('shake-up-down', false)
    finger(grate, 1, rub('y'))
    finger(pound, 1, rub('x'))
    expect([grate.progress, pound.progress]).toEqual([0, 0])
    finger(grate, 1, rub('x'))
    finger(pound, 1, rub('y'))
    expect([isDone(grate), isDone(pound)]).toEqual([true, true])

    for (const axis of ['x', 'y'] as const) {
      const any = gestureFor('shake', false, 6)
      finger(any, 1, rub(axis))
      expect(isDone(any)).toBe(true)
    }

    const pour = gestureFor('tip', false)
    pour.touch!({ t: 0, id: 1, kind: 'down', x: 0.5, y: 0.5 })
    for (let t = 1; t < 1000; t += 16) pour.tick!(t)
    expect(isDone(pour)).toBe(true)
  })
})

const DOWN: Vec = [0, -9.8, 0]
const still = (t: number, move: Vec = [0, 0, 0], gravity = DOWN): Motion => ({ t, move, gravity })
const swipe = (g: Gesture, dx: number, dy: number) => {
  for (let k = 0; k <= 5; k++) g.touch?.({ t: k * 20, kind: k ? 'move' : 'down', id: 1, x: 0.4 + (dx * k) / 5, y: 0.9 + (dy * k) / 5 })
}

describe('one move', () => {
  it('takes one swipe to either side, but not down', () => {
    for (const [dx, dy, done] of [[0.4, 0.05, 1], [-0.4, 0, 1], [0.05, 0.4, 0]]) {
      const g = gestureFor('swipe-sideways', true)
      swipe(g, dx, dy)
      expect(g.progress).toBe(done)
    }
  })

  it('raises the phone, whichever sign its gravity has, but not for a wobble or a sideways shake', () => {
    const lift = (gravity: Vec, size: number, along: 0 | 1) => {
      const g = gestureFor('raise', true)
      // Half a second: speeding up, then slowing down.
      for (let t = 0; t <= 500; t += 16) {
        const a = size * Math.sin((t / 500) * 2 * Math.PI)
        g.motion?.(still(t, along ? [0, a, 0] : [a, 0, 0], gravity))
      }
      return g.progress
    }
    expect(lift(DOWN, 10, 1)).toBe(1)
    expect(lift([0, 9.8, 0], 10, 1)).toBe(1)
    // A gentle toast is enough: half a metre a second or so.
    expect(lift(DOWN, 4, 1)).toBe(1)
    expect(lift(DOWN, 2, 1)).toBeLessThan(1)
    expect(lift(DOWN, 14, 0)).toBeLessThan(1)
  })

  it('takes eight taps', () => {
    const g = gestureFor('tap', true)
    for (let k = 0; k < 8; k++) {
      expect(g.progress).toBeLessThan(1)
      g.touch?.({ t: k * 100, kind: 'down', id: k, x: 0.5, y: 0.5 })
    }
    expect(g.progress).toBe(1)
  })

  it('takes as many times as the game wants', () => {
    const g = gestureFor('tap', true, 3)
    for (let k = 0; k < 3; k++) {
      expect(isDone(g)).toBe(false)
      g.touch?.({ t: k * 100, kind: 'down', id: k, x: 0.5, y: 0.5 })
    }
    expect(isDone(g)).toBe(true)
    // The usual six strokes take about a second, and twice as many take longer.
    expect(shake(gestureFor('shake-sideways', true, 12), SIDE)).toBeGreaterThan(1.4)
  })
})
