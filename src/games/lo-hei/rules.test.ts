import { describe, expect, it } from 'vitest'
import { rank } from '../../shared/ranking'
import { botToss, lineFor, ROUNDS, scoreToss, shakeHeight, swipeHeight } from './rules'

describe('scoreToss', () => {
  it('pays the height up to and including the line', () => {
    expect(scoreToss(69, 70)).toEqual({ score: 69, over: false })
    expect(scoreToss(70, 70)).toEqual({ score: 70, over: false })
  })
  it('pays nothing above the line', () => {
    expect(scoreToss(71, 70)).toEqual({ score: 0, over: true })
  })
})

describe('controls', () => {
  it('ignores a hand that is only trembling', () => {
    expect(shakeHeight(1.5)).toBe(0)
  })
  it('lets both controls reach low and cross the highest line', () => {
    for (const [height, gentle, wild] of [
      [shakeHeight, 6, 60],
      [swipeHeight, 0.6, 14],
    ] as const) {
      expect(height(gentle)).toBeLessThan(40)
      expect(height(wild)).toBeGreaterThan(lineFor(0, () => 1))
      expect(height(1e9)).toBe(100)
    }
  })
})

describe('bots', () => {
  it('stay in range, usually score, and sometimes cross', () => {
    const line = lineFor(ROUNDS - 1)
    const tosses = Array.from({ length: 5000 }, () => botToss(line))
    expect(Math.min(...tosses)).toBeGreaterThanOrEqual(4)
    expect(Math.max(...tosses)).toBeLessThanOrEqual(100)
    const over = tosses.filter((h) => scoreToss(h, line).over).length / tosses.length
    expect(over).toBeGreaterThan(0.03)
    expect(over).toBeLessThan(0.3)
  })
})

describe('rank', () => {
  it('pays 5, 3, 2 and then 1', () => {
    const s = rank([10, 40, 30, 20, 5].map((score) => ({ score, tieBreak: 0 })))
    expect(s.map((x) => x.rank)).toEqual([4, 1, 2, 3, 5])
    expect(s.map((x) => x.points)).toEqual([1, 5, 3, 2, 1])
  })
  it('splits equal scores on the tie-break, and shares a rank when that is equal too', () => {
    const s = rank([
      { score: 100, tieBreak: 40 },
      { score: 100, tieBreak: 60 },
      { score: 90, tieBreak: 50 },
      { score: 90, tieBreak: 50 },
    ])
    expect(s.map((x) => x.rank)).toEqual([2, 1, 3, 3])
  })
})
