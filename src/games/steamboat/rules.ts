import { PLAY_SECONDS } from '../../shared/format'
import { FIRST_FOODS, FOODS, isBall, LATE_FOODS, type FoodId } from './foods'
import { SURPRISES, type Move } from './moves'

// ---- What there is to tune, in ms ----

/** Once it floats, only someone who wants it can take it for this long. */
export const GUARDED_MS = 1000
/** Scooped within this long of floating up, it is worth 2. */
export const FRESH_MS = 2500
/** After that it is soggy and worth 1, for this long. Then it falls apart. */
export const SOGGY_MS = 3000
/** For throwing out something you didn't want. */
export const CHEW_MS = 1500
/** For tapping something that can't be taken yet, so that hammering doesn't pay. */
export const LOCK_MS = 1000
/** Without an answer for this long, the TV shows what someone wants. */
export const HELP_MS = 6000
/** How long a team has for a move together. */
export const MOVE_MS = 3200
/** A phone's answer may arrive a little late. */
export const MOVE_LATE_MS = 250
/** When the other two balls turn up. */
export const LATE_FOODS_AT = 40_000
/** The earliest and latest start for each surprise. The last two come back to back. */
const SURPRISE_AT = [[8000, 13_000], [18_500, 24_000], [29_500, 35_000], [43_000, 46_000]] as const
const BACK_TO_BACK_MS = 4000
const YAMSENG_AT = PLAY_SECONDS * 1000 - 4000

export const TEAMS = [{ name: 'Team Chilli', color: '#d7232b' }, { name: 'Team Lime', color: '#4c8a22' }] as const

/** Raw foods for each player. A pair gets more, because they only ever ask each other. */
export const plateSize = (teamSize: number) => (teamSize === 2 ? 4 : 3)
export const potSpaces = (teamSize: number) => (teamSize === 2 ? 8 : 9)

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
}

export interface Player {
  team: number
  want: FoodId
  /** Since when they have wanted it. */
  since: number
  plate: FoodId[]
  /** Until then their taps do nothing. */
  busyUntil: number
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
  /** Nobody took it in time, or the pot boiled over. */
  | { t: 'gone'; piece: Piece; boiled: boolean }
  | { t: 'no'; i: number; why: 'raw' | 'guarded' | 'full' }
  | { t: 'move'; move: TeamMove }
  | { t: 'did'; i: number }
  | { t: 'moved'; team: number; move: Move; ok: boolean }
  | { t: 'new-foods' }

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
  private lateFoods: FoodId[] = [...LATE_FOODS]
  private pieces = 0
  private moves = 0

  constructor(teams: readonly number[], private readonly tell: (news: News) => void = () => {}, private readonly random = Math.random) {
    this.size = teams.length / 2
    const each = plateSize(this.size)
    // Always the fishball, for the other balls to be mixed up with.
    this.foods = ['fishball', ...shuffle(FIRST_FOODS.filter((f) => f !== 'fishball'), random).slice(0, this.size * each - 1)]
    this.pot = Array(potSpaces(this.size)).fill(undefined)
    const dealt = [0, 1].map(() => shuffle([...this.foods], random))
    this.players = teams.map((team) => ({ team, want: 'fishball' as FoodId, since: 0, plate: dealt[team].splice(0, each), busyUntil: 0 }))
    const chosen = new Set<number>()
    this.players.forEach((p, i) => {
      p.want = this.craving(i, chosen)
      chosen.add(i)
    })

    const kinds = shuffle([...SURPRISES], random)
    this.plan = SURPRISE_AT.map(([from, to], k) => ({ at: from + random() * (to - from), move: kinds[k] }))
    this.plan.push({ at: this.plan[3].at + BACK_TO_BACK_MS, move: kinds[4] }, { at: YAMSENG_AT, move: 'yamseng' })
  }

  /** Something that a teammate has and that nobody on the other team wants. `among` is who already wants something. */
  private craving(i: number, among?: Set<number>): FoodId {
    const me = this.players[i]
    const wanted = (theirs: boolean) => this.players.filter((p, j) => j !== i && (!among || among.has(j)) && (p.team !== me.team) === theirs).map((p) => p.want)
    const rivals = wanted(true)
    const mates = wanted(false)
    const free = this.foods.filter((f) => !me.plate.includes(f) && !rivals.includes(f) && (among || f !== me.want))
    // Better if it takes a shout, and if two people don't end up racing for it.
    const best = [
      free.filter((f) => !mates.includes(f) && !this.find(f)),
      free.filter((f) => !mates.includes(f)),
      free,
      this.foods.filter((f) => !rivals.includes(f)),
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
    if (now < p.busyUntil || !p.plate.includes(food) || this.find(food)) return
    const space = this.pot.indexOf(undefined)
    if (space < 0) return this.tell({ t: 'no', i, why: 'full' })
    const piece: Piece = { n: ++this.pieces, food, team: p.team, floatsAt: now + FOODS[food].cook }
    this.pot[space] = piece
    this.tell({ t: 'cook', i, piece })
  }

  scoop(i: number, n: number, now: number) {
    const p = this.players[i]
    const piece = this.pot.find((x) => x?.n === n)
    if (now < p.busyUntil || !piece) return
    const wanted = piece.food === p.want
    const raw = now < piece.floatsAt
    if (raw || (!wanted && now < piece.floatsAt + GUARDED_MS)) {
      p.busyUntil = now + LOCK_MS
      return this.tell({ t: 'no', i, why: raw ? 'raw' : 'guarded' })
    }
    this.take(piece)
    if (!wanted) {
      p.busyUntil = now + CHEW_MS
      return this.tell({ t: 'toss', i, piece })
    }
    const points = now < piece.floatsAt + FRESH_MS ? 2 : 1
    this.scores[p.team] += points
    if (points === 2) this.fresh[p.team]++
    p.want = this.craving(i)
    p.since = now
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
    if (m.move === 'turn') this.passPlates(team)
    this.tell({ t: 'moved', team, move: m.move, ok })
    if (m.move !== 'boil' || ok) return
    for (const piece of this.pot) {
      if (piece?.team !== team) continue
      this.take(piece)
      this.tell({ t: 'gone', piece, boiled: true })
    }
    // What they were waiting for may be gone, so they get their time to shout again.
    for (const p of this.players) if (p.team === team) p.since = Math.max(p.since, now - HELP_MS / 2)
  }

  /** Everyone gets the plate of the teammate before them. */
  private passPlates(team: number) {
    const mates = this.players.filter((p) => p.team === team)
    const plates = mates.map((p) => p.plate)
    mates.forEach((p, k) => (p.plate = plates[(k + plates.length - 1) % plates.length]))
  }

  /** Swaps in the other balls for foods that nobody is waiting for. */
  private bringLateFoods() {
    let changed = false
    for (const ball of [...this.lateFoods]) {
      const spare = this.foods.filter((f) => !isBall(f) && !this.players.some((p) => p.want === f))
      if (!spare.length) break
      const old = spare[Math.floor(this.random() * spare.length)]
      this.foods = this.foods.map((f) => (f === old ? ball : f))
      for (const p of this.players) p.plate = p.plate.map((f) => (f === old ? ball : f))
      this.lateFoods = this.lateFoods.filter((f) => f !== ball)
      changed = true
    }
    if (changed) this.tell({ t: 'new-foods' })
  }

  update(now: number) {
    for (const piece of this.pot) {
      if (!piece || now < piece.floatsAt + FRESH_MS + SOGGY_MS) continue
      this.take(piece)
      this.tell({ t: 'gone', piece, boiled: false })
    }
    if (now >= LATE_FOODS_AT && this.lateFoods.length) this.bringLateFoods()

    const m = this.move
    if (m && now > m.endsAt + MOVE_LATE_MS) {
      this.move = undefined
      for (const team of [0, 1]) if (m.result[team] === undefined) this.finishMove(m, team, false, now)
    }
    if (!this.move && this.plan.length && now >= this.plan[0].at) {
      const { move } = this.plan.shift()!
      this.move = { n: ++this.moves, move, startedAt: now, endsAt: now + MOVE_MS, did: new Set(), result: [undefined, undefined] }
      this.tell({ t: 'move', move: this.move })
    }
  }
}
