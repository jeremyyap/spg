import { describe, expect, it } from 'vitest'
import { rank } from '../../shared/ranking'
import { ACTIONS, ingredient } from './ingredients'
import { PLATE_SECONDS, platingRound, prepList, result, TRAY_SIZE } from './rules'

describe('prepList', () => {
  it('has every action equally often, never twice in a row, and never grate next to pound', () => {
    for (let n = 0; n < 200; n++) {
      const actions = prepList().map((id) => ingredient(id).action!)
      expect(actions).toHaveLength(40)
      for (const a of ACTIONS) expect(actions.filter((b) => b === a)).toHaveLength(5)
      actions.slice(1).forEach((a, i) => {
        expect(a).not.toBe(actions[i])
        expect([a, actions[i]].sort().join()).not.toBe('grate,pound')
      })
    }
  })
  it('uses every ingredient that needs preparing', () => {
    expect(new Set(prepList()).size).toBe(12)
  })
})

describe('platingRound', () => {
  it('asks only for things on the tray, for ten seconds', () => {
    const { tray, prompts } = platingRound()
    expect(new Set(tray).size).toBe(TRAY_SIZE)
    expect(prompts.every((p) => tray.includes(p))).toBe(true)
    expect(prompts).toHaveLength(PLATE_SECONDS.length)
    expect(PLATE_SECONDS.reduce((a, b) => a + b)).toBeCloseTo(10)
  })
})

describe('scoring', () => {
  it('counts both rounds and gives ties to the faster plater', () => {
    const s = rank([
      { prepared: 10, plated: 5, tapMs: 5 * 700 },
      { prepared: 8, plated: 7, tapMs: 7 * 600 },
      { prepared: 15, plated: 0, tapMs: 0 },
      { prepared: 12, plated: 4, tapMs: 4 * 900 },
    ].map(result))
    expect(s.map((x) => x.rank)).toEqual([3, 2, 4, 1])
  })
  it('pays 5, 3, 2 and then 1 party points, and shares a rank on a true tie', () => {
    const s = rank([9, 9, 7, 3, 1].map((prepared) => result({ prepared, plated: 0, tapMs: 0 })))
    expect(s.map((x) => x.rank)).toEqual([1, 1, 3, 4, 5])
    expect(s.map((x) => x.points)).toEqual([5, 5, 2, 1, 1])
  })
})
