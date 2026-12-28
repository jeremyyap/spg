import { describe, expect, it } from 'vitest'
import { beganAt, CHANGES, judge, REGRIP_MS, FLIP_MS, sliceList, stage, timing, TIMING, VARY, type Kind } from './rules'

const kinds = Object.keys(TIMING) as Kind[]

describe('slices', () => {
  const lists = Array.from({ length: 200 }, () => sliceList())
  it('need 1 to 3 flips each, and every count and kind turns up', () => {
    const counts = new Set(lists.flat().map((s) => s.flips.length))
    expect([...counts].sort()).toEqual([1, 2, 3])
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
  it('give every side its own wait, and only after the colour changes', () => {
    for (const s of lists.flat()) {
      expect(s.waits).toHaveLength(s.flips.length + 1)
      expect(s.waits.every((w) => w >= 0 && w <= VARY[s.kind])).toBe(true)
    }
    expect(timing('thin', 100)).toEqual({ early: 700, perfect: 850, late: 1400, burnt: 1850 })
    for (const k of kinds) expect(CHANGES[k].every((at) => at < TIMING[k].perfect)).toBe(true)
  })
})

describe('scoring', () => {
  it('pays 0, 1, 2, 1, 0 as a side cooks', () => {
    for (const k of kinds) {
      const t = TIMING[k]
      expect([0, t.early, t.perfect, t.late, t.burnt].map((ms) => judge(t, ms, true).points)).toEqual([0, 1, 2, 1, 0])
      expect(judge(t, t.perfect - 1, true).verdict).toBe('early')
      expect(judge(t, t.late - 1, true).verdict).toBe('perfect')
    }
  })
  it('counts what the player saw, not what a slow or jumpy phone felt', () => {
    const { perfect, late } = TIMING.plain
    const at = (first: number, clear: number, lag = 0) => judge(TIMING.plain, beganAt(TIMING.plain, first, clear, lag), true).verdict
    expect(at(perfect - 900, perfect + 200)).toBe('perfect')
    expect(at(perfect - 100, perfect - 20, 300)).toBe('perfect')
    expect(at(late - 50, late + 80)).toBe('perfect')
    // It doesn't forgive a flip that was early or late on both counts.
    expect(at(perfect - 200, perfect - 100, 40)).toBe('early')
    expect(at(perfect - 400, late + 100)).not.toBe('perfect')
    expect(at(late + 10, late + 90, 500)).toBe('late')
  })
  it('gives nothing for a wrong move', () => {
    expect(judge(TIMING.plain, TIMING.plain.perfect, false).points).toBe(0)
    expect(judge(TIMING.plain, 0, false).points).toBe(0)
  })
  it('is never perfect before the hands are back in place', () => {
    for (const k of kinds) expect(TIMING[k].perfect).toBeGreaterThan(REGRIP_MS - FLIP_MS)
  })
  it('makes waiting for perfect worth more than flipping as early as it pays', () => {
    // Points per second, counting the time in the air.
    for (const k of kinds) expect(2 / (TIMING[k].perfect + 200 + FLIP_MS)).toBeGreaterThan(1.2 * (1 / (TIMING[k].early + FLIP_MS)))
  })
  it('cooks steadily through the stages', () => {
    expect(stage(TIMING.plain, -50)).toBeLessThanOrEqual(0)
    let last = -1
    for (let ms = 0; ms < 6000; ms += 50) {
      const s = stage(TIMING.thick, ms)
      expect(s).toBeGreaterThanOrEqual(last)
      last = s
    }
    expect(last).toBe(4)
  })
})
