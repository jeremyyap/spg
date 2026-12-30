import { describe, expect, it } from 'vitest'
import type { Motion, Vec } from '../lo-hei/gestures'
import { FREEZE_MS, readerFor } from './reader'

const DOWN: Vec = [0, -9.8, 0]
const still = (t: number, move: Vec = [0, 0, 0], gravity = DOWN): Motion => ({ t, move, gravity })
const swipe = (g: ReturnType<typeof readerFor>, dx: number, dy: number) => {
  for (let k = 0; k <= 5; k++) g.touch?.({ t: k * 20, kind: k ? 'move' : 'down', id: 1, x: 0.4 + (dx * k) / 5, y: 0.9 + (dy * k) / 5 })
}

describe('team moves', () => {
  it('turns the table with one swipe to either side, but not down', () => {
    for (const [dx, dy, done] of [[0.4, 0.05, 1], [-0.4, 0, 1], [0.05, 0.4, 0]]) {
      const g = readerFor('turn', true)
      swipe(g, dx, dy)
      expect(g.progress).toBe(done)
    }
  })

  it('raises the phone, whichever sign its gravity has, but not for a wobble or a sideways shake', () => {
    const lift = (gravity: Vec, size: number, along: 0 | 1) => {
      const g = readerFor('yamseng', true)
      // Half a second: speeding up, then slowing down.
      for (let t = 0; t <= 500; t += 16) {
        const a = size * Math.sin((t / 500) * 2 * Math.PI)
        g.motion?.(still(t, along ? [0, a, 0] : [a, 0, 0], gravity))
      }
      return g.progress
    }
    expect(lift(DOWN, 10, 1)).toBe(1)
    expect(lift([0, 9.8, 0], 10, 1)).toBe(1)
    expect(lift(DOWN, 2, 1)).toBeLessThan(1)
    expect(lift(DOWN, 14, 0)).toBeLessThan(1)
  })

  it('takes the photo only if nobody moves once it has settled', () => {
    for (const [at, done] of [[300, true], [1500, false]] as const) {
      const g = readerFor('photo', true)
      for (let t = 0; t <= FREEZE_MS + 50; t += 16) {
        g.motion?.(still(t, Math.abs(t - at) < 20 ? [6, 0, 0] : [0.3, 0.2, 0]))
        g.tick?.(t)
      }
      expect(g.progress === 1).toBe(done)
    }
  })

  it('boils down with eight taps', () => {
    const g = readerFor('boil', true)
    for (let k = 0; k < 8; k++) {
      expect(g.progress).toBeLessThan(1)
      g.touch?.({ t: k * 100, kind: 'down', id: k, x: 0.5, y: 0.5 })
    }
    expect(g.progress).toBe(1)
  })
})
