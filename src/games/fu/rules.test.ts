import { describe, expect, it } from 'vitest'
import { FIRST_MIRROR, judgeStick, judgeSwipe, MISPRINTS, paperList, SINGLE_UNTIL, type Paper } from './rules'
import { wrap } from '../../shared/maths'

const twists = (p: Paper) => [p.lantern, p.back, p.misprint, p.mirror].filter(Boolean).length
const lists = Array.from({ length: 300 }, () => paperList())
const plain: Paper = { target: 0, lantern: false, back: false, mirror: false }

describe('the papers', () => {
  it('start plain, with at most one twist up to paper 6', () => {
    for (const l of lists) {
      expect(twists(l[0])).toBe(0)
      for (const p of l.slice(0, SINGLE_UNTIL)) expect(twists(p)).toBeLessThanOrEqual(1)
      const early = l.slice(0, SINGLE_UNTIL)
      expect(early.some((p) => p.lantern) && early.some((p) => p.back) && early.some((p) => p.misprint)).toBe(true)
    }
  })

  it('combine twists from 7 to 12, still without a mirror', () => {
    for (const l of lists) {
      const middle = l.slice(SINGLE_UNTIL, FIRST_MIRROR - 1)
      expect(middle.length).toBe(6)
      expect(middle.filter((p) => twists(p) > 1).length).toBeGreaterThanOrEqual(2)
      expect(middle.some((p) => p.mirror)).toBe(false)
    }
  })

  it('have the first mirror at 13, alone, and later ones with other twists', () => {
    for (const l of lists) {
      expect(l[FIRST_MIRROR - 1]).toMatchObject({ mirror: true, lantern: false, back: false })
      expect(l.findIndex((p) => p.mirror)).toBe(FIRST_MIRROR - 1)
    }
    expect(lists.some((l) => l.slice(FIRST_MIRROR).some((p) => p.mirror && twists(p) > 1))).toBe(true)
  })

  it('never put a misprint in the mirror', () => {
    for (const l of lists) for (const p of l) expect(p.mirror && p.misprint).toBeFalsy()
  })

  it('have few misprints, of every kind', () => {
    for (const l of lists) {
      const wrong = l.flatMap((p) => p.misprint ?? [])
      expect(wrong.length / l.length).toBeLessThan(0.14)
      expect(new Set(wrong.slice(0, 4)).size).toBe(MISPRINTS.length)
    }
  })

  it('always need a turn, but never a painful one', () => {
    for (const l of lists)
      l.forEach((p, i) => {
        expect(Math.abs(p.target)).toBeLessThanOrEqual(90)
        expect(Math.abs(p.target - (l[i - 1]?.target ?? 0))).toBeGreaterThanOrEqual(40)
      })
  })
})

describe('points', () => {
  it('go by how straight it hangs', () => {
    const points = (off: number) => judgeStick(plain, off, false).points
    expect([0, 5, -5, 6, -14, 15, 35, 36, 90, 180].map(points)).toEqual([3, 3, 3, 2, 2, 1, 1, 0, 0, 0])
    expect(points(358)).toBe(3)
    expect(judgeStick(plain, 179, false).says).toBe('Right way up!')
  })

  it('are nothing for a blank side or a misprint', () => {
    expect(judgeStick(plain, 0, true).points).toBe(0)
    expect(judgeStick({ ...plain, misprint: 'half' }, 0, false).points).toBe(0)
  })

  it('reward throwing away misprints only', () => {
    expect(judgeSwipe({ ...plain, misprint: 'dotless' }).points).toBe(1)
    expect(judgeSwipe(plain).points).toBe(0)
  })

  it('make throwing everything away worse than a beginner', () => {
    // Even at two a second.
    const swiped = lists.map((l) => l.slice(0, 120).reduce((n, p) => n + judgeSwipe(p).points, 0))
    expect(Math.max(...swiped)).toBeLessThan(18)
  })
})

it('wraps angles', () => {
  expect([0, 180, 190, -190, 540, -360].map(wrap)).toEqual([0, -180, -170, 170, -180, 0])
})
