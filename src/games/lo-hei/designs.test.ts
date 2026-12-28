import { describe, expect, it } from 'vitest'
import { arrange } from './arrange'
import { ALL_DESIGNS, DESIGNS } from './designs'
import { MAX_DESIGN_PIECES } from './scene'

describe('designs', () => {
  it('has enough for 8 plates', () => expect(ALL_DESIGNS.length).toBeGreaterThanOrEqual(8))

  it.each(ALL_DESIGNS)('%s fits on the plate and always looks the same', (id) => {
    const pieces = arrange(DESIGNS[id]())
    expect(pieces.length).toBeGreaterThan(300)
    expect(pieces.length).toBeLessThanOrEqual(MAX_DESIGN_PIECES)
    for (const { position: [x, , z] } of pieces) expect(Math.hypot(x, z)).toBeLessThan(1.85)
    expect(arrange(DESIGNS[id]())).toEqual(pieces)
  })
})
