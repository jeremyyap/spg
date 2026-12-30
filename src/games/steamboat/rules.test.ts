import { describe, expect, it } from 'vitest'
import { Bot } from './bot'
import { FOOD_IDS, FOODS } from './foods'
import {
  CHEW_MS, COOK_GAP_MS, LOCK_MS, MOVE_LATE_MS, MOVE_MS, pickTeams, Steamboat, tableFor, type News,
} from './rules'

const four = [0, 0, 0, 0, 1, 1, 1, 1]
const setUp = (teams = four) => {
  const news: News[] = []
  return { news, game: new Steamboat(teams, (n) => news.push(n)) }
}
/** Someone on player `i`'s team who can cook what they want. */
const cookFor = (g: Steamboat, i: number, now: number) => {
  const { team, want } = g.players[i]
  const cook = g.players.findIndex((p) => p.team === team && p.plate.includes(want))
  g.cook(cook, want, now)
  return { cook, piece: g.find(want)! }
}

describe('teams', () => {
  it('fills the table with bots, and keeps two or three people together', () => {
    expect([1, 2, 3, 4, 5, 6, 7, 8].map((n) => tableFor(n))).toEqual([4, 4, 6, 4, 6, 6, 8, 8])
    expect([tableFor(1, 8), tableFor(1, 5), tableFor(0)]).toEqual([8, 6, 4])
    for (let k = 0; k < 50; k++)
      for (let people = 1; people <= 8; people++) {
        const bots = Array.from({ length: tableFor(people) }, (_, i) => i >= people)
        const teams = pickTeams(bots)
        expect(teams.filter((t) => t === 0).length).toBe(bots.length / 2)
        const mine = [0, 1].map((t) => teams.filter((x, i) => x === t && !bots[i]).length)
        if (people <= 3) expect(mine).toEqual([people, 0])
        else expect(Math.abs(mine[0] - mine[1])).toBeLessThanOrEqual(1)
      }
  })

  it('deals 4 foods each, or 3 in teams of four, and one of everything to each team', () => {
    for (const [teams, each, spaces] of [[four, 3, 9], [[0, 1, 0, 1, 0, 1], 4, 8], [[0, 1, 1, 0], 4, 8]] as const) {
      const { game } = setUp([...teams])
      expect(game.pot.length).toBe(spaces)
      const plates = [0, 1].map((t) => game.players.filter((p) => p.team === t).flatMap((p) => p.plate).sort())
      expect(plates[0]).toEqual(plates[1])
      expect(new Set(plates[0]).size).toBe(each * game.size)
      // As many quick foods as slow ones.
      const quick = [1500, 2000, 2500, 3000].map((ms) => plates[0].filter((f) => FOODS[f].cook === ms).length)
      expect(Math.max(...quick) - Math.min(...quick)).toBeLessThanOrEqual(1)
    }
  })
})

describe('the pot', () => {
  it('has four foods for each cooking time, and puts all of them on the table sometimes', () => {
    for (const ms of [1500, 2000, 2500, 3000]) expect(FOOD_IDS.filter((f) => FOODS[f].cook === ms).length).toBe(4)
    const seen = new Set(Array.from({ length: 60 }, () => setUp().game.players.flatMap((p) => p.plate)).flat())
    expect(seen.size).toBe(16)
  })

  it('is protected for as long again as it cooks, and soggy after three times that', () => {
    const { game } = setUp()
    const { piece } = cookFor(game, 0, 100)
    const { cook } = FOODS[piece.food]
    expect([piece.floatsAt, piece.guardedUntil, piece.soggyAt]).toEqual([100 + cook, 100 + cook * 2, 100 + cook * 3])
  })

  it('pays 2 for fresh food and 1 for soggy, and asks for something else', () => {
    for (const [late, points] of [[-1, 2], [1, 1]]) {
      const { game } = setUp()
      const { want } = game.players[0]
      const { piece } = cookFor(game, 0, 0)
      game.scoop(0, piece.n, piece.soggyAt + late)
      expect(game.scores).toEqual([points, 0])
      expect(game.players[0].want).not.toBe(want)
      expect(game.find(want)).toBeUndefined()
    }
  })

  it('has one of each food at most, and only takes what is on your plate', () => {
    const { game } = setUp()
    const { cook, piece } = cookFor(game, 0, 0)
    game.cook(cook, piece.food, 10)
    game.cook((cook + 1) % 4, piece.food, 10)
    expect(game.pot.filter(Boolean)).toEqual([piece])
  })

  it('takes a second between adding one food and the next, but scooping needs no wait', () => {
    const { game } = setUp()
    const [a, b] = game.players[0].plate
    game.cook(0, a, 0)
    game.cook(0, b, 300)
    expect(game.find(b)).toBeUndefined()
    // Another player isn't held up, and a tap may travel a little faster than the last one.
    game.cook(1, game.players[1].plate[0], 300)
    game.cook(0, b, COOK_GAP_MS - 50)
    expect(game.pot.filter(Boolean).length).toBe(3)
    const piece = game.find(b)!
    game.players[0].want = b
    game.scoop(0, piece.n, piece.floatsAt)
    expect(game.scores[0]).toBe(2)
  })

  it('takes the same wait after pressing something that is already in the pot', () => {
    const { game } = setUp()
    const [a, b] = game.players[0].plate
    // Someone on the other team has all the same foods.
    game.cook(game.players.findIndex((p) => p.team === 1 && p.plate.includes(a)), a, 0)
    game.cook(0, a, 100)
    game.cook(0, b, 600)
    expect(game.find(b)).toBeUndefined()
    game.cook(0, b, 100 + COOK_GAP_MS)
    expect(game.find(b)).toBeDefined()
  })

  it('locks you out for tapping raw food, or theirs while it is protected', () => {
    const { game, news } = setUp()
    const { piece } = cookFor(game, 0, 0)
    game.scoop(0, piece.n, piece.floatsAt - 100)
    expect(news.at(-1)).toMatchObject({ t: 'no', why: 'raw' })
    game.scoop(5, piece.n, piece.floatsAt - 100)
    expect(game.players[0].busyUntil).toBe(piece.floatsAt - 100 + LOCK_MS)
    expect(game.players[5].busyUntil).toBe(piece.floatsAt - 100 + LOCK_MS)
    game.scoop(6, piece.n, piece.floatsAt + 100)
    expect(news.at(-1)).toMatchObject({ t: 'no', why: 'guarded' })
    expect(game.players[6].busyUntil).toBe(piece.floatsAt + 100 + LOCK_MS)
    game.scoop(0, piece.n, piece.floatsAt + 100)
    expect(game.scores[0]).toBe(0)
    game.scoop(0, piece.n, piece.floatsAt - 100 + LOCK_MS)
    expect(game.scores[0]).toBe(2)
  })

  it('guards food for a moment before anyone else can throw it out', () => {
    const { game, news } = setUp()
    const { piece } = cookFor(game, 0, 0)
    game.scoop(5, piece.n, piece.guardedUntil - 1)
    expect(news.at(-1)).toMatchObject({ t: 'no', why: 'guarded' })
    game.scoop(6, piece.n, piece.guardedUntil)
    expect(news.at(-1)).toMatchObject({ t: 'toss', i: 6 })
    expect(game.scores).toEqual([0, 0])
    expect(game.players[6].busyUntil).toBe(piece.guardedUntil + CHEW_MS)
    // A late tap on what is gone does nothing.
    game.scoop(0, piece.n, piece.guardedUntil)
    expect(game.scores).toEqual([0, 0])
  })

  it('keeps food until someone takes it, however soggy', () => {
    const { game, news } = setUp()
    const { piece } = cookFor(game, 0, 0)
    for (let t = 0; t < 19_000; t += 50) {
      game.update(t)
      // Otherwise it may be lost when the pot boils over.
      for (let i = 0; i < 8; i++) if (game.move) game.did(i, game.move.n, t)
    }
    game.scoop(0, piece.n, 19_000)
    expect(news.filter((n) => n.t === 'eat')).toMatchObject([{ i: 0, points: 1 }])
  })
})

describe('moves together', () => {
  /** Plays on until a move of this kind begins. */
  const until = (move: string) => {
    for (;;) {
      const { game, news } = setUp()
      for (let t = 0; t < 60_000; t += 50) {
        game.update(t)
        if (game.move?.move === move && game.move.startedAt === t) return { game, news, t, n: game.move.n }
      }
    }
  }

  it('comes to three surprises, the table turning at 20 and 40 seconds, and then yam seng', () => {
    const { game, news } = setUp()
    for (let t = 0; t < 60_000; t += 50) game.update(t)
    const all = news.flatMap((n) => (n.t === 'move' ? [n.move] : []))
    const moves = all.map((m) => m.move)
    expect([...moves].sort()).toEqual(['boil', 'soup', 'stir', 'turn', 'turn', 'yamseng'])
    expect(all.filter((m) => m.move === 'turn').map((m) => m.startedAt)).toEqual([20_000, 40_000])
    expect(moves.at(-1)).toBe('yamseng')
    expect(news.filter((n) => n.t === 'moved').length).toBe(12)
  })

  it('pays a point for each teammate, but only if everyone does it', () => {
    const { game, t, n } = until('stir')
    for (const i of [0, 1, 2, 3, 4, 5, 6]) game.did(i, n, t + 500)
    expect(game.scores).toEqual([4, 0])
    game.update(t + MOVE_MS + MOVE_LATE_MS + 1)
    game.did(7, n, t + MOVE_MS + MOVE_LATE_MS + 2)
    expect(game.scores).toEqual([4, 0])
  })

  it('gives everyone new ingredients when the table turns, and uses all that were left out', () => {
    for (const teams of [four, [0, 0, 0, 1, 1, 1], [0, 0, 1, 1]])
      for (let k = 0; k < 20; k++) {
        const { game } = setUp([...teams])
        for (let t = 0; t < 20_000; t += 50) game.update(t)
        const before = game.players.map((p) => p.plate)
        const { piece } = cookFor(game, 0, 19_900)
        game.update(20_000)
        game.players.forEach((p, i) => expect(p.plate.filter((f) => before[i].includes(f))).toEqual([]))
        const plates = [0, 1].map((t) => game.players.filter((p) => p.team === t).flatMap((p) => p.plate).sort())
        expect(plates[0]).toEqual(plates[1])
        for (const f of FOOD_IDS) if (!before.flat().includes(f)) expect(plates[0]).toContain(f)
        // Food in the pot is still wanted, until it is lost and nobody can cook it.
        expect(game.players[0].want).toBe(piece.food)
        // Whoever took it wanted it too, or threw it out.
        const other = game.players.findIndex((p) => p.team === 1 && p.want !== piece.food)
        game.scoop(other, piece.n, piece.guardedUntil)
        const { want } = game.players[0]
        expect([1, 2, 3, 4, 5, 6, 7].some((j) => game.players[j]?.team === 0 && game.players[j].plate.includes(want))).toBe(true)
      }
  })

  it('costs a team its food when the pot boils over', () => {
    const { game, t, n } = until('boil')
    const mine = cookFor(game, 0, t).piece
    const theirs = cookFor(game, 4, t).piece
    for (const i of [0, 1, 2, 3]) game.did(i, n, t + 500)
    game.update(t + MOVE_MS + MOVE_LATE_MS + 1)
    expect(game.pot.filter(Boolean)).toEqual([mine])
    expect(theirs.team).toBe(1)
  })
})

describe('a whole game', () => {
  it('never has two people after the same food, and always has a teammate who can cook it', () => {
    const wrong: string[] = []
    for (const teams of [four, [0, 0, 0, 1, 1, 1], [0, 0, 1, 1]])
      for (let k = 0; k < 25; k++) {
        const { game } = setUp([...teams])
        const bots = teams.map((_, i) => new Bot(i))
        for (let t = 0; t < 60_000; t += 50) {
          game.update(t)
          bots.forEach((b) => b.update(game, t))
          for (const p of game.players) {
            // One `expect` for each of these would take longer than the games.
            if (game.players.some((q) => q !== p && q.want === p.want)) wrong.push(`${t}: two people want ${p.want}`)
            if (!game.find(p.want) && !game.players.some((q) => q.team === p.team && q !== p && q.plate.includes(p.want))) wrong.push(`${t}: nobody has ${p.want}`)
          }
          const pot = game.pot.flatMap((p) => (p ? [p.food] : []))
          if (new Set(pot).size !== pot.length) wrong.push(`${t}: two of one food`)
        }
      }
    expect(wrong).toEqual([])
  })

  it('has bots that play like beginners', () => {
    const totals: number[] = []
    for (let k = 0; k < 40; k++) {
      const { game } = setUp()
      const bots = four.map((_, i) => new Bot(i))
      for (let t = 0; t < 60_000; t += 50) {
        game.update(t)
        bots.forEach((b) => b.update(game, t))
      }
      totals.push(...game.scores)
    }
    const mean = totals.reduce((a, b) => a + b) / totals.length
    expect(mean).toBeGreaterThan(40)
    expect(mean).toBeLessThan(100)
  })
})
