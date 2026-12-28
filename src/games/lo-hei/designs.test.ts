import { describe, expect, it } from 'vitest'
import { arrange } from './arrange'
import { DESIGNS, pickDesigns, type DesignId } from './designs'
import { MAX_DESIGN_PIECES } from './scene'

describe('designs', () => {
  const special = ['peacock', 'merlion', 'otter', 'orchid']

  it('gives a better score a rarer design', () => {
    const [none, one, nine, ten, below, zodiac, stillZodiac, top, more] = pickDesigns([0, 1, 9, 10, 19, 20, 29, 30, 38])
    expect([none, one, nine, ten, below]).toEqual([undefined, 'classic', 'classic', 'rose', 'rose'])
    for (const id of [zodiac, stillZodiac]) expect(['classic', 'rose', ...special]).not.toContain(id)
    for (const id of [top, more]) expect(special).toContain(id)
  })

  it('repeats a design only when there are too few', () => {
    expect(new Set(pickDesigns(Array(8).fill(25))).size).toBe(8)
    expect(new Set(pickDesigns(Array(4).fill(35))).size).toBe(4)
    const all = pickDesigns(Array(8).fill(35))
    for (const id of special) expect(all.filter((d) => d === id).length).toBe(2)
  })

  it.each(Object.keys(DESIGNS) as DesignId[])('%s fits on the plate and always looks the same', (id) => {
    const pieces = arrange(DESIGNS[id]())
    expect(pieces.length).toBeGreaterThan(300)
    expect(pieces.length).toBeLessThanOrEqual(MAX_DESIGN_PIECES)
    for (const { position: [x, , z] } of pieces) expect(Math.hypot(x, z)).toBeLessThan(1.85)
    expect(arrange(DESIGNS[id]())).toEqual(pieces)
  })
})
