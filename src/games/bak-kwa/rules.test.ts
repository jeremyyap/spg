import { describe, expect, it } from 'vitest'
import { judge, REGRIP_MS, FLIP_MS, sliceList, stage, TIMING, type Kind } from './rules'

const kinds = Object.keys(TIMING) as Kind[]

describe('slices', () => {
  const lists = Array.from({ length: 200 }, () => sliceList())
  it('need 1 to 4 flips each, and every count and kind turns up', () => {
    const counts = new Set(lists.flat().map((s) => s.flips.length))
    expect([...counts].sort()).toEqual([1, 2, 3, 4])
    expect(new Set(lists.flat().map((s) => s.kind)).size).toBe(4)
  })
  it('start with away and towards, then bring in left and right', () => {
    for (const list of lists) {
      expect(list.slice(0, 2).flatMap((s) => s.flips).every((f) => f === 'away' || f === 'towards')).toBe(true)
      expect(['left', 'right']).toContain(list[2].flips[0])
    }
  })
  it('never ask for the same flip three times in a row', () => {
    for (const list of lists) {
      const f = list.flatMap((s) => s.flips)
      expect(f.some((x, i) => i > 1 && x === f[i - 1] && x === f[i - 2])).toBe(false)
    }
  })
})

describe('scoring', () => {
  it('pays 0, 1, 3, 1, 0 as a side cooks', () => {
    for (const k of kinds) {
      const t = TIMING[k]
      expect([0, t.early, t.perfect, t.late, t.burnt].map((ms) => judge(k, ms, true).points)).toEqual([0, 1, 3, 1, 0])
      expect(judge(k, t.perfect - 1, true).verdict).toBe('early')
      expect(judge(k, t.late - 1, true).verdict).toBe('perfect')
    }
  })
  it('caps a wrong move at 1', () => {
    expect(judge('plain', TIMING.plain.perfect, false).points).toBe(1)
    expect(judge('plain', 0, false).points).toBe(0)
  })
  it('is never perfect before the hands are back in place', () => {
    for (const k of kinds) expect(TIMING[k].early).toBeGreaterThan(REGRIP_MS - FLIP_MS)
  })
  it('makes waiting for perfect worth more than flipping as early as it pays', () => {
    // Points per second, counting the time in the air.
    for (const k of kinds) expect(3 / (TIMING[k].perfect + 200 + FLIP_MS)).toBeGreaterThan(1.5 * (1 / (TIMING[k].early + FLIP_MS)))
  })
  it('cooks steadily through the stages', () => {
    expect(stage('plain', -50)).toBeLessThanOrEqual(0)
    let last = -1
    for (let ms = 0; ms < 6000; ms += 50) {
      const s = stage('thick', ms)
      expect(s).toBeGreaterThanOrEqual(last)
      last = s
    }
    expect(last).toBe(4)
  })
})
