import { PLAY_SECONDS } from '../../shared/format'
import { FOOD_IDS, FOODS, type FoodId } from './foods'
import { SURPRISES, type Move } from './moves'

// ---- What there is to tune, in ms ----

/** For throwing out something you didn't want. */
export const CHEW_MS = 1500
/** For tapping your own food while it is raw, or someone else's while it is protected, so that hammering doesn't pay. */
export const LOCK_MS = 1000
/** Between adding one food and the next, so that nobody just throws in everything they have. */
export const COOK_GAP_MS = 1000
/** The phone does the waiting. A tap that was quicker to arrive than the one before still counts. */
const GAP_SLACK_MS = 120
/** Without an answer for this long, the TV shows what someone wants. */
export const HELP_MS = 6000
/** How long a team has for a move together. */
export const MOVE_MS = 3200
/** A phone's answer may arrive a little late. */
export const MOVE_LATE_MS = 250
/** The table turns at these times, and brings everyone new ingredients. */
export const TURN_AT = [20_000, 40_000]
/** The earliest and latest start for each surprise, clear of the turns. The last may come right after one. */
const SURPRISE_AT = [[8000, 14_000], [26_000, 34_000], [44_000, 50_000]] as const
const YAMSENG_AT = PLAY_SECONDS * 1000 - 4000

export const TEAMS = [{ name: 'Team Chilli', color: '#d7232b' }, { name: 'Team Lime', color: '#4c8a22' }] as const

/** Raw foods for each player. There are more foods than spaces, so that cooking everything clogs the pot. */
export const plateSize = (teamSize: number) => (teamSize === 4 ? 3 : 4)
export const potSpaces = (teamSize: number) => (teamSize === 4 ? 9 : 8)

/** How many sit down, with bots, when this many people play: two even teams, or one family against the bots. */
export function tableFor(people: number, atLeast = 0): number {
  const n = people <= 3 ? Math.max(4, people * 2) : people + (people % 2)
  return Math.min(8, Math.max(n, atLeast + (atLeast % 2)))
}

function shuffle<T>(list: T[], random: () => number): T[] {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[list[i], list[j]] = [list[j], list[i]]
  }
  return list
}

/** What is on the table, with a fair share of quick and slow foods. Whatever isn't in `old` comes first. */
function pickFoods(count: number, random: () => number, old: readonly FoodId[] = []): FoodId[] {
  const times = shuffle([...new Set(FOOD_IDS.map((f) => FOODS[f].cook))], random)
  const groups = times.map((ms) => shuffle(FOOD_IDS.filter((f) => FOODS[f].cook === ms), random).sort((a, b) => Number(old.includes(b)) - Number(old.includes(a))))
  return Array.from({ length: count }, (_, k) => groups[k % groups.length].pop()!)
}

/** Which team each seat is in. Two or three people always stay together, because bots can't hear. */
export function pickTeams(bots: readonly boolean[], random = Math.random): number[] {
  const size = bots.length / 2
  const order = (bot: boolean) => shuffle(bots.flatMap((b, i) => (b === bot ? [i] : [])), random)
  const people = order(false)
  const teams = Array<number>(bots.length).fill(1)
  if (people.length <= 3) [...people, ...order(true)].slice(0, size).forEach((i) => (teams[i] = 0))
  else [...people, ...order(true)].forEach((i, n) => (teams[i] = n % 2))
  return teams
}

/** Something in the pot. */
export interface Piece {
  /** Counts up, so that a late tap never lands on the next thing in the same square. */
  n: number
  food: FoodId
  /** Which team put it in. */
  team: number
  floatsAt: number
  /** Until then only someone who wants it can take it. */
  guardedUntil: number
  /** Until then it is fresh and worth 2. After that it is soggy and worth 1, and stays until someone takes it. */
  soggyAt: number
}

export interface Player {
  team: number
  want: FoodId
  /** Since when they have wanted it. */
  since: number
  plate: FoodId[]
  /** Until then their taps do nothing. */
  busyUntil: number
  /** Until then they can scoop, but not cook. */
  nextCookAt: number
}

export interface TeamMove {
  n: number
  move: Move
  startedAt: number
  endsAt: number
  did: Set<number>
  /** For each team, whether it managed. Undefined while it still can. */
  result: (boolean | undefined)[]
}

export type News =
  | { t: 'cook'; i: number; piece: Piece }
  | { t: 'eat'; i: number; piece: Piece; points: number }
  | { t: 'toss'; i: number; piece: Piece }
  /** The pot boiled over. */
  | { t: 'gone'; piece: Piece }
  | { t: 'no'; i: number; why: 'raw' | 'guarded' | 'full'; lock?: number }
  | { t: 'move'; move: TeamMove }
  | { t: 'did'; i: number }
  | { t: 'moved'; team: number; move: Move; ok: boolean }

/** The whole game without a screen. Times are in ms since the start. */
export class Steamboat {
  readonly size: number
  readonly players: Player[]
  /** The squares on everyone's phone. A piece stays in its own until it leaves. */
  readonly pot: (Piece | undefined)[]
  readonly scores = [0, 0]
  /** How many were scooped fresh, for a tie. */
  readonly fresh = [0, 0]
  move?: TeamMove
  private foods: FoodId[]
  private readonly plan: { at: number; move: Move }[]
  private pieces = 0
  private moves = 0

  constructor(teams: readonly number[], private readonly tell: (news: News) => void = () => {}, private readonly random = Math.random) {
    this.size = teams.length / 2
    const each = plateSize(this.size)
    this.foods = pickFoods(this.size * each, random)
    this.pot = Array(potSpaces(this.size)).fill(undefined)
    const dealt = [0, 1].map(() => shuffle([...this.foods], random))
    this.players = teams.map((team) => ({ team, want: this.foods[0], since: 0, plate: dealt[team].splice(0, each), busyUntil: 0, nextCookAt: 0 }))
    const chosen = new Set<number>()
    this.players.forEach((p, i) => {
      p.want = this.craving(i, chosen)
      chosen.add(i)
    })

    const kinds = shuffle([...SURPRISES], random)
    this.plan = SURPRISE_AT.map(([from, to], k) => ({ at: from + random() * (to - from), move: kinds[k] }))
    this.plan.push(...TURN_AT.map((at) => ({ at, move: 'turn' as const })), { at: YAMSENG_AT, move: 'yamseng' })
    this.plan.sort((a, b) => a.at - b.at)
  }

  /** Something that a teammate has and that nobody else wants. `among` is who already wants something. */
  private craving(i: number, among?: Set<number>): FoodId {
    const me = this.players[i]
    const taken = this.players.filter((_, j) => j !== i && (!among || among.has(j))).map((p) => p.want)
    // Never empty: the teammates' plates always hold more foods than the other players can want.
    const free = this.foods.filter((f) => !me.plate.includes(f) && !taken.includes(f))
    // Better if it takes a shout, and if it isn't the same again.
    const best = [
      free.filter((f) => (among || f !== me.want) && !this.find(f)),
      free.filter((f) => f !== me.want),
      free,
    ].find((l) => l.length)!
    return best[Math.floor(this.random() * best.length)]
  }

  find(food: FoodId): Piece | undefined {
    return this.pot.find((p) => p?.food === food)
  }

  private take(piece: Piece) {
    this.pot[this.pot.indexOf(piece)] = undefined
  }

  wantedBy(team: number, food: FoodId) {
    return this.players.some((p) => p.team === team && p.want === food)
  }

  /** Whether player `i`'s wish should be on the TV. */
  needsHelp(i: number, now: number) {
    const p = this.players[i]
    return now - p.since > HELP_MS && !this.find(p.want)
  }

  cook(i: number, food: FoodId, now: number) {
    const p = this.players[i]
    if (now < p.busyUntil || now < p.nextCookAt || !p.plate.includes(food)) return
    // Pressing something that is already in there costs the same wait.
    p.nextCookAt = now + COOK_GAP_MS - GAP_SLACK_MS
    if (this.find(food)) return
    const space = this.pot.indexOf(undefined)
    if (space < 0) return this.tell({ t: 'no', i, why: 'full' })
    const ms = FOODS[food].cook
    const piece: Piece = { n: ++this.pieces, food, team: p.team, floatsAt: now + ms, guardedUntil: now + ms * 2, soggyAt: now + ms * 3 }
    this.pot[space] = piece
    this.tell({ t: 'cook', i, piece })
  }

  scoop(i: number, n: number, now: number) {
    const p = this.players[i]
    const piece = this.pot.find((x) => x?.n === n)
    if (now < p.busyUntil || !piece) return
    const wanted = piece.food === p.want
    const raw = now < piece.floatsAt
    if (raw || (!wanted && now < piece.guardedUntil)) {
      // Throwing out raw food can't work however often you tap, so trying it costs nothing.
      const lock = wanted || !raw ? LOCK_MS : 0
      if (lock) p.busyUntil = now + lock
      return this.tell({ t: 'no', i, why: raw ? 'raw' : 'guarded', lock })
    }
    this.take(piece)
    if (!wanted) {
      p.busyUntil = now + CHEW_MS
      this.settleWants(now)
      return this.tell({ t: 'toss', i, piece })
    }
    const points = now < piece.soggyAt ? 2 : 1
    this.scores[p.team] += points
    if (points === 2) this.fresh[p.team]++
    p.want = this.craving(i)
    p.since = now
    this.settleWants(now)
    this.tell({ t: 'eat', i, piece, points })
  }

  /** Player `i` has done their part of move number `n`. */
  did(i: number, n: number, now: number) {
    const m = this.move
    const { team } = this.players[i]
    if (!m || m.n !== n || m.result[team] !== undefined || m.did.has(i) || now < m.startedAt) return
    m.did.add(i)
    this.tell({ t: 'did', i })
    if (this.players.every((p, j) => p.team !== team || m.did.has(j))) this.finishMove(m, team, true, now)
  }

  private finishMove(m: TeamMove, team: number, ok: boolean, now: number) {
    m.result[team] = ok
    if (ok) this.scores[team] += this.size
    this.tell({ t: 'moved', team, move: m.move, ok })
    if (m.move !== 'boil' || ok) return
    for (const piece of this.pot) {
      if (piece?.team !== team) continue
      this.take(piece)
      this.tell({ t: 'gone', piece })
    }
    this.settleWants(now)
    // What they were waiting for may be gone, so they get their time to shout again.
    for (const p of this.players) if (p.team === team) p.since = Math.max(p.since, now - HELP_MS / 2)
  }

  /**
   * New ingredients for everyone, starting with those that weren't on the table. It happens to
   * both teams as the move begins, while it fills their phones, so they always hold the same foods.
   */
  private turnTable(now: number) {
    const each = plateSize(this.size)
    this.foods = pickFoods(this.foods.length, this.random, this.foods)
    for (const team of [0, 1]) {
      const mates = this.players.filter((p) => p.team === team)
      const before = mates.map((p) => p.plate)
      // Nobody keeps anything. A shuffle that manages that turns up quickly.
      for (let tries = 0; tries < 500; tries++) {
        const dealt = shuffle([...this.foods], this.random)
        mates.forEach((p, k) => (p.plate = dealt.slice(k * each, (k + 1) * each)))
        if (mates.every((p, k) => !p.plate.some((f) => before[k].includes(f)))) break
      }
    }
    this.settleWants(now)
  }

  /** Someone who can no longer get what they want, from the pot or from a teammate, wants something else. */
  private settleWants(now: number) {
    this.players.forEach((p, i) => {
      if (this.find(p.want) || this.players.some((q) => q !== p && q.team === p.team && q.plate.includes(p.want))) return
      p.want = this.craving(i)
      p.since = now
    })
  }

  update(now: number) {

    const m = this.move
    if (m && now > m.endsAt + MOVE_LATE_MS) {
      this.move = undefined
      for (const team of [0, 1]) if (m.result[team] === undefined) this.finishMove(m, team, false, now)
    }
    if (!this.move && this.plan.length && now >= this.plan[0].at) {
      const { move } = this.plan.shift()!
      this.move = { n: ++this.moves, move, startedAt: now, endsAt: now + MOVE_MS, did: new Set(), result: [undefined, undefined] }
      if (move === 'turn') this.turnTable(now)
      this.tell({ t: 'move', move: this.move })
    }
  }
}
