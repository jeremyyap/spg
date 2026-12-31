import { describe, expect, it } from 'vitest'
import { GAME_IDS, type GameId } from './games'
import { cleanPlan, FIRST_PLAN, isReady, lengthOf, MAX_GAMES, Series, SPECIALS, type Plan } from './series'

const plan = (p: Partial<Plan>): Plan => ({ ...FIRST_PLAN, ...p })
const played = (s: Series, ...rounds: Record<string, number>[]) => {
  for (const r of rounds) {
    const best = Math.max(...Object.values(r))
    s.record(s.next() ?? s.left()[0], Object.entries(r).map(([id, points]) => ({ id, points, won: points === best })))
  }
  return s
}

describe('the plan', () => {
  it('starts with five games', () => expect(lengthOf(FIRST_PLAN)).toBe(5))
  it('ignores what makes no sense', () => {
    const odd = { series: 'yes', game: 'chess', how: 'toString', length: 2.5, picks: 3, special: 'x' } as unknown as Partial<Plan>
    expect(cleanPlan(odd, FIRST_PLAN)).toEqual(FIRST_PLAN)
    expect(cleanPlan(undefined, FIRST_PLAN)).toEqual(FIRST_PLAN)
    expect(cleanPlan({ length: 99 }, FIRST_PLAN).length).toBe(MAX_GAMES)
    expect(cleanPlan({ length: 0 }, FIRST_PLAN).length).toBe(2)
  })
  it('drops picks that come twice or don’t fit any more', () => {
    const picks: GameId[] = ['fu', 'fu', 'hu', 'kopi', 'chess' as GameId]
    expect(cleanPlan({ length: 2, picks }, FIRST_PLAN).picks).toEqual(['fu', 'hu'])
  })
  it('waits for the host to pick enough', () => {
    expect(isReady(plan({ how: 'host', length: 2, picks: ['fu'] }))).toBe(false)
    expect(isReady(plan({ how: 'host', length: 2, picks: ['fu', 'hu'] }))).toBe(true)
    expect(isReady(plan({ how: 'host', series: false }))).toBe(true)
  })
})

describe('a series', () => {
  const run = (s: Series) => {
    const games: GameId[] = []
    while (!s.over) {
      const next = s.next()!
      games.push(next)
      s.record(next, [])
    }
    return games
  }
  it('plays a fixed set once each, in random order', () => {
    const orders = new Set<string>()
    for (let i = 0; i < 40; i++) {
      const games = run(new Series(plan({ how: 'special' })))
      expect([...games].sort()).toEqual([...SPECIALS.cny.games].sort())
      orders.add(games.join())
    }
    expect(orders.size).toBeGreaterThan(5)
    const picks: GameId[] = ['kopi', 'snap', 'fu']
    expect(run(new Series(plan({ how: 'host', length: 3, picks }))).sort()).toEqual([...picks].sort())
  })
  it('never repeats a random game', () => {
    const games = run(new Series(plan({ how: 'random', length: MAX_GAMES })))
    expect(new Set(games).size).toBe(MAX_GAMES)
  })
  it('leaves the choice to the players, until only one game is left', () => {
    const s = new Series(plan({ how: 'vote', length: MAX_GAMES }))
    for (const g of GAME_IDS.slice(0, -1)) {
      expect(s.next()).toBeUndefined()
      expect(s.left()).toContain(g)
      s.record(g, [])
    }
    expect(s.next()).toBe(GAME_IDS.at(-1))
  })
  it('adds up the points, and gives a tie to whoever won more games', () => {
    const s = played(new Series(plan({ how: 'vote' })), { a: 3, b: 2, c: 1 }, { a: 1, b: 2, c: 3 }, { a: 3, b: 3, c: 1 })
    expect(s.standings(['a', 'b', 'c'])).toEqual([{ id: 'a', points: 7, place: 1 }, { id: 'b', points: 7, place: 2 }, { id: 'c', points: 5, place: 3 }])
  })
  it('shares a place when nothing separates two players, and counts someone who missed a game', () => {
    const s = played(new Series(plan({ how: 'vote' })), { a: 2, b: 1 }, { a: 1, b: 2, late: 3 })
    expect(s.standings(['a', 'b', 'late']).map((p) => [p.id, p.place])).toEqual([['a', 1], ['late', 1], ['b', 3]])
  })
  it('finds who is last, which is everyone before the first game', () => {
    const s = new Series(plan({ how: 'last' }))
    expect(s.last(['a', 'b'])).toEqual(['a', 'b'])
    expect(played(s, { a: 2, b: 1 }).last(['a', 'b'])).toEqual(['b'])
  })
})
