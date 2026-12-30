import { describe, expect, it } from 'vitest'
import { PLAY_SECONDS } from '../../shared/format'
import { rank } from '../../shared/ranking'
import { ACTIONS } from '../../phone/gestures'
import { ALL_INGREDIENTS, ingredient, type IngredientId } from './ingredients'
import { CALL_SECONDS, PLATE_SECONDS, platingRound, PREP_SECONDS, prepList, result, REVEAL_SECONDS, swap, TIP_SECONDS, TOSS_SECONDS, TRAY_SECONDS, TRAY_SIZE } from './rules'

describe('the clock', () => {
  it('fills the time that every minigame gets', () => {
    const plate = PLATE_SECONDS.reduce((a, b) => a + b)
    expect(PREP_SECONDS + TRAY_SECONDS + plate + TIP_SECONDS + REVEAL_SECONDS + CALL_SECONDS + TOSS_SECONDS).toBeCloseTo(PLAY_SECONDS)
  })
})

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
    expect(new Set(prepList()).size).toBe(13)
  })
})

describe('platingRound', () => {
  it('asks for eight different things that are on the tray, one of them the fish, for 18 seconds', () => {
    for (let n = 0; n < 200; n++) {
      const { tray, prompts } = platingRound()
      const seen = new Set<IngredientId>(tray)
      let now = tray
      prompts.forEach((p, i) => {
        expect(now).toContain(p.item)
        expect(p.item).not.toBe(prompts[i - 1]?.next)
        const spot = now.indexOf(p.item)
        now = swap(now, p)
        expect(now.indexOf(p.next)).toBe(spot)
        expect(new Set(now).size).toBe(TRAY_SIZE)
        seen.add(p.next)
      })
      expect(seen.size).toBe(ALL_INGREDIENTS.length)
      expect(ALL_INGREDIENTS).toHaveLength(17)
      expect(new Set(prompts.map((p) => p.item)).size).toBe(8)
      expect(prompts.map((p) => p.item)).toContain('fish')
    }
    expect(PLATE_SECONDS.reduce((a, b) => a + b)).toBeCloseTo(18)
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
