import { GAME_IDS, GAMES, type GameId } from './games'
import { shuffle } from './maths'

/** How the games of a series are chosen. */
export const HOWS = {
  host: { name: 'The host picks', about: 'Choose the games now', says: 'Picked by the host, played in random order.' },
  random: { name: 'Random', about: 'A surprise every time', says: 'Every game is a surprise.' },
  vote: { name: 'Everyone votes', about: 'Before each game, one vote is drawn', says: 'Everyone votes before each game.' },
  last: { name: 'Last place picks', about: 'The lowest total chooses the next game', says: 'Last place picks the next game.' },
  special: { name: 'Special episode', about: 'A fixed set of games', says: '' },
} as const
export type How = keyof typeof HOWS

/** Fixed sets of games. The lobby gets the class `special-<id>` on its `.backdrop`, for a background in tv.css. */
export const SPECIALS = {
  cny: { name: 'Chinese New Year special', games: ['lo-hei', 'bak-kwa', 'hu', 'fu', 'steamboat'] },
} satisfies Record<string, { name: string; games: GameId[] }>
export type SpecialId = keyof typeof SPECIALS

export const MIN_GAMES = 2
/** No game comes up twice in a series. */
export const MAX_GAMES = GAME_IDS.length

/** What the host has set in the lobby. */
export interface Plan {
  /** Or a single game. */
  series: boolean
  /** The single game. */
  game: GameId
  how: How
  /** How many games, unless it's a special episode. */
  length: number
  /** What the host has picked for a series, which may not be enough yet. */
  picks: GameId[]
  special: SpecialId
}

export const FIRST_PLAN: Plan = { series: true, game: GAME_IDS[0], how: 'vote', length: 5, picks: [], special: 'cny' }

/** Makes something usable of a plan that came from a phone. Anything odd stays as it was in `old`. */
export function cleanPlan(plan: Partial<Plan> | undefined, old: Plan, offered: readonly GameId[] = GAME_IDS): Plan {
  const { series, game, how, length, picks, special } = plan ?? {}
  const size = Number.isInteger(length) ? Math.max(MIN_GAMES, Math.min(MAX_GAMES, length!)) : old.length
  return {
    series: typeof series === 'boolean' ? series : old.series,
    game: offered.includes(game!) ? game! : old.game,
    how: how && Object.hasOwn(HOWS, how) ? how : old.how,
    length: size,
    picks: (Array.isArray(picks) ? [...new Set(picks)].filter((g) => offered.includes(g)) : old.picks).slice(0, size),
    special: special && Object.hasOwn(SPECIALS, special) ? special : old.special,
  }
}

export const lengthOf = (p: Plan) => (p.how === 'special' ? SPECIALS[p.special].games.length : p.length)
/** False while the host still has games to pick. */
export const isReady = (p: Plan) => !p.series || p.how !== 'host' || p.picks.length === p.length

export function planTitle(p: Plan) {
  if (!p.series) return GAMES[p.game].name
  return p.how === 'special' ? SPECIALS[p.special].name : `Series of ${p.length}`
}

export function planText(p: Plan) {
  if (p.how === 'special') return `${lengthOf(p)} games in random order.`
  if (!isReady(p)) return `The host has picked ${p.picks.length} of ${p.length}.`
  return HOWS[p.how].says
}

export interface Placed {
  id: string
  points: number
  /** 1 for whoever has the most. Players who can't be separated share it. */
  place: number
}

/** One evening's series: what is on next, and who has how many points. */
export class Series {
  readonly length: number
  /** The games so far, with everyone's points and who won. */
  readonly played: { game: GameId; points: Map<string, number>; winners: Set<string> }[] = []
  /** What is still to come, if that was settled at the start. */
  private readonly queue?: GameId[]

  constructor(readonly plan: Plan, private readonly offered: readonly GameId[] = GAME_IDS, random = Math.random) {
    this.length = Math.min(lengthOf(plan), offered.length)
    if (plan.how === 'host') this.queue = shuffle(plan.picks, random)
    if (plan.how === 'special') this.queue = shuffle(SPECIALS[plan.special].games, random)
    if (plan.how === 'random') this.queue = shuffle(offered, random).slice(0, this.length)
  }

  /** Which game is on or comes next, counted from 1. */
  get number() {
    return this.played.length + 1
  }

  get over() {
    return this.played.length >= this.length
  }

  /** The games that haven't been played. */
  left(): GameId[] {
    return this.offered.filter((g) => !this.played.some((p) => p.game === g))
  }

  /** The next game, or nothing if the players still have to choose it. */
  next(): GameId | undefined {
    if (this.queue) return this.queue[this.played.length]
    const left = this.left()
    return left.length === 1 ? left[0] : undefined
  }

  record(game: GameId, results: { id: string; points: number; won: boolean }[]) {
    this.played.push({
      game,
      points: new Map(results.map((r) => [r.id, r.points])),
      winners: new Set(results.filter((r) => r.won).map((r) => r.id)),
    })
  }

  total(id: string) {
    return this.played.reduce((sum, g) => sum + (g.points.get(id) ?? 0), 0)
  }

  /** The most points first. A tie goes to whoever won more games. */
  standings(ids: readonly string[]): Placed[] {
    const all = ids.map((id) => ({ id, points: this.total(id), wins: this.played.filter((g) => g.winners.has(id)).length }))
    const ahead = (a: (typeof all)[0], b: (typeof all)[0]) => a.points > b.points || (a.points === b.points && a.wins > b.wins)
    return all
      .map((p) => ({ id: p.id, points: p.points, place: 1 + all.filter((o) => ahead(o, p)).length }))
      .sort((a, b) => a.place - b.place)
  }

  /** Whoever has the fewest points, for choosing the next game. Several if they are level. */
  last(ids: readonly string[]): string[] {
    const fewest = Math.min(...ids.map((id) => this.total(id)))
    return ids.filter((id) => this.total(id) === fewest)
  }
}
