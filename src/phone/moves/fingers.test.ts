import { describe, expect, it, vi } from 'vitest'
import { DialReader, FingerReader, PinchReader } from './fingers'
import { ForceMeter } from './force'
import type { Touch } from './input'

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

describe('dial', () => {
  vi.stubGlobal('innerWidth', 400)
  vi.stubGlobal('innerHeight', 800)
  /** In the middle of the screen, which is 1 wide and 2 high. */
  const box = { left: 100, top: 300, width: 200, height: 200 }
  const at = (kind: Touch['kind'], degrees: number, r = 0.2, id = 1): Touch =>
    ({ t: 0, kind, id, x: 0.5 + r * Math.sin((degrees * Math.PI) / 180), y: 1 - r * Math.cos((degrees * Math.PI) / 180) })

  it('follows a finger past half a turn, and stays when it lets go', () => {
    const d = new DialReader()
    d.touch(at('down', 90), box)
    for (let a = 100; a <= 300; a += 10) expect(d.touch(at('move', a), box)).toBe(true)
    expect(d.angle).toBeCloseTo(210)
    d.touch(at('up', 300), box)
    d.touch(at('down', 10), box)
    d.touch(at('move', 0), box)
    expect(d.angle).toBeCloseTo(200)
  })

  it('ignores a second finger, and the middle', () => {
    const d = new DialReader()
    d.touch(at('down', 0), box)
    d.touch(at('down', 180, 0.2, 2), box)
    expect(d.touch(at('move', 220, 0.2, 2), box)).toBe(false)
    d.touch(at('move', 170, 0.02), box)
    expect(d.angle).toBe(0)
  })
})

describe('force', () => {
  it('is more for a harder shake, never above 1, and fades', () => {
    const shaken = (a: number) => {
      const f = new ForceMeter()
      for (let i = 0; i < 30; i++) f.motion({ t: i * 16, move: [a, 0, 0], gravity: [0, 9.8, 0] })
      return f
    }
    expect(shaken(11).read()).toBeCloseTo(0.5, 2)
    const hard = shaken(60)
    expect(hard.read()).toBeCloseTo(1, 2)
    expect(hard.read()).toBeCloseTo(0.8, 2)
  })

  it('works by rubbing', () => {
    const f = new ForceMeter()
    for (let i = 0; i < 30; i++) f.touch({ t: i * 16, kind: i ? 'move' : 'down', id: 1, x: i % 2 ? 0.4 : 0.6, y: 0.5 })
    expect(f.read()).toBeGreaterThan(0.9)
  })
})

describe('pinch', () => {
  const run = (...events: [Touch['kind'], number, number, number][]) => {
    const sum = { x: 0, y: 0, zoom: 1 }
    const r = new PinchReader({ drag: (x, y) => { sum.x += x; sum.y += y }, pinch: (k) => { sum.zoom *= k } })
    for (const [kind, id, x, y] of events) r.touch({ t: 0, kind, id, x, y })
    return sum
  }
  it('drags with one finger', () => {
    const s = run(['down', 1, 0.2, 0.2], ['move', 1, 0.3, 0.2], ['move', 1, 0.5, 0.1], ['up', 1, 0.5, 0.1])
    expect(s.x).toBeCloseTo(0.3)
    expect(s.y).toBeCloseTo(-0.1)
    expect(s.zoom).toBe(1)
  })
  it('zooms with two, and drags nothing until both are gone', () => {
    const s = run(['down', 1, 0.4, 0.5], ['down', 2, 0.6, 0.5], ['move', 1, 0.3, 0.5], ['move', 2, 0.7, 0.5], ['up', 2, 0.7, 0.5], ['move', 1, 0.1, 0.9])
    expect(s.zoom).toBeCloseTo(2)
    expect([s.x, s.y]).toEqual([0, 0])
  })
  it('ignores a third finger', () => {
    expect(run(['down', 1, 0.4, 0.5], ['down', 2, 0.6, 0.5], ['down', 3, 0.9, 0.9], ['move', 3, 0.1, 0.9]).zoom).toBe(1)
  })
})
