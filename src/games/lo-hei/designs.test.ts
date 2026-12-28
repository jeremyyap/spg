import { describe, expect, it } from 'vitest'
import { arrange } from './arrange'
import { DESIGNS, PICTURES, type DesignId } from './designs'
import { MAX_DESIGN_PIECES } from './scene'

describe('designs', () => {
  it('has enough pictures for 8 plates', () => expect(PICTURES.length).toBeGreaterThanOrEqual(8))

  it.each(Object.keys(DESIGNS) as DesignId[])('%s fits on the plate and always looks the same', (id) => {
    const pieces = arrange(DESIGNS[id]())
    expect(pieces.length).toBeGreaterThan(300)
    expect(pieces.length).toBeLessThanOrEqual(MAX_DESIGN_PIECES)
    for (const { position: [x, , z] } of pieces) expect(Math.hypot(x, z)).toBeLessThan(1.85)
    expect(arrange(DESIGNS[id]())).toEqual(pieces)
  })
})
