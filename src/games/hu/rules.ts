import { PLAY_SECONDS } from '../../shared/format'
import { button, endsRun, isOpenEnd, isNineGates, LIMIT, MINIMUM, worth, type Worth } from './doubles'
import {
  type Animal, ANIMAL_PAIRS, ANIMALS, countTiles, EAST, isDragon, isSuited, isWind, KINDS, numberOf, RED, suitOf, type Tile, waits, WONDERS,
} from './tiles'

/** How long there is to read a hand, how long each tile stays up, and how long the answer does. */
export const READ_MS = 4500
export const TURN_MS = 1600
export const REVEAL_MS = 1500
export const HANDS = 6
/**
 * When the winning tile comes, for the hands of one game before they are shuffled.
 * Each adds up to 15 tiles, so every game is as long. Across the three, a tile
 * that is still to come wins about one time in three, so that waiting tells nothing.
 */
export const WIN_AT = [[1, 1, 2, 2, 4, 5], [1, 1, 2, 3, 4, 4], [1, 1, 2, 3, 3, 5]]

for (const w of WIN_AT)
  if (HANDS * (READ_MS + REVEAL_MS) + w.reduce((a, b) => a + b) * TURN_MS !== PLAY_SECONDS * 1000) throw new Error('The hands have to fill the minute')

/** Every right answer pays the same, so pressing on everything does no better than never pressing. */
export const HU_POINTS = 2
export const DOUBLES_POINTS = 1
export const KONG_POINTS = 2
/** For leaving a tile alone that is no use. */
export const WAIT_POINTS = 2

/** What a player presses: how many doubles the hand is worth, or Kong. */
export type Call = 1 | 2 | 3 | 4 | 5 | 'kong'
export const CALLS: Call[] = [1, 2, 3, 4, 5, 'kong']
export const isCall = (c: unknown): c is Call => CALLS.includes(c as Call)

// ---- Which hands come up ----

/**
 * The kinds of hands, how often they come up out of 100, and how many animals they
 * have. Any round can bring any of them, so that the round gives nothing away.
 * They are grouped by which button is right.
 */
export const CHANCES = {
  // 1
  'dragon': [7, 0], 'plain-1': [5, 1], 'no-tai': [8, 0], 'one-tile': [5, 1],
  // 2
  'triplets': [4, 0], 'half-flush': [4, 0], 'two-dragons': [3, 0], 'dragon-1': [3, 1], 'ping-hu-1': [5, 1], 'plain-2': [2, 2], 'one-tile-2': [2, 2],
  // 3
  'half-dragon': [4, 0], 'triplets-dragon': [3, 0], 'half-flush-1': [3, 1], 'triplets-1': [3, 1], 'ping-hu-2': [4, 2], 'dragon-2': [2, 2], 'plain-3': [1, 3], 'one-tile-3': [1, 3],
  // 4
  'ping-hu': [5, 0], 'full-flush': [4, 0], 'half-two-dragons': [3, 0], 'half-flush-2': [2, 2], 'half-triplets': [3, 0], 'triplets-2': [2, 2], 'half-dragon-1': [2, 1], 'ping-hu-3': [1, 3], 'dragon-3': [1, 3],
  // 5+
  'full-flush-big': [2, 0], 'half-triplets-dragon': [2, 0], 'full-flush-1': [2, 1], 'half-flush-3': [1, 3], 'triplets-3': [1, 3],
} as const satisfies Record<string, readonly [chance: number, animals: number]>
export type HandType = keyof typeof CHANCES | 'special'
/** How often the last hand is a special one. */
export const SPECIAL_CHANCE = 0.5
/** The special hands, all as likely as each other. */
export const SPECIALS = ['Nine Gates', 'Thirteen Wonders', 'Big Four Winds', 'Big Three Dragons', 'Small Four Winds', 'Small Three Dragons', 'Four Animals'] as const

/** At least this many hands of a game can't be counted for good before the tiles start. */
export const CHANGING = 3
/** How many Kongs a game aims for. */
const KONGS = 2

// ---- A dealt hand ----

export type Turn =
  | { animal: Animal }
  /** `worth` is there when the tile completes the hand, even if that is worth nothing. */
  | { tile: Tile; kong: boolean; worth?: Worth }

export interface Deal {
  type: HandType
  /** Thirteen tiles, sorted. */
  hand: Tile[]
  /** Already there at the start. */
  animals: Animal[]
  /** The last one wins. */
  turns: Turn[]
  worth: Worth
}

/** Whether calling Hu on this turn is right. */
export const isHu = (t: Turn) => 'tile' in t && !!t.worth && t.worth.doubles >= MINIMUM

type Random = () => number
const int = (n: number, r: Random) => Math.floor(r() * n)
const one = <T>(list: readonly T[], r: Random): T => list[int(list.length, r)]

export function shuffle<T>(list: readonly T[], r: Random): T[] {
  const out = [...list]
  for (let i = out.length - 1; i > 0; i--) {
    const j = int(i + 1, r)
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

// ---- Making hands ----

const run = (suit: number, r: Random): Tile[] => {
  const t = suit * 9 + int(7, r)
  return [t, t + 1, t + 2]
}
const three = (t: Tile): Tile[] => [t, t, t]
const two = (t: Tile): Tile[] => [t, t]
const inSuit = (suit: number, r: Random) => suit * 9 + int(9, r)
const suited = (r: Random) => int(27, r)
const dragon = (r: Random) => RED + int(3, r)
const honour = (r: Random) => EAST + int(7, r)
/** A group in one suit, more often a run than not. */
const group = (suit: number, r: Random, runs = 0.7) => (r() < runs ? run(suit, r) : three(inSuit(suit, r)))
const WINDS: Tile[] = [27, 28, 29, 30]
const DRAGONS: Tile[] = [31, 32, 33]
const times = <T>(n: number, make: () => T): T[] => Array.from({ length: n }, make)

interface Draft { full: Tile[]; win: Tile }

/** A complete hand of about the right kind, and the tile to take out of it. `fits` turns down the wrong ones. */
function draft(type: HandType, r: Random): Draft {
  const s = int(3, r)
  const any = (full: Tile[]): Draft => ({ full, win: one(full, r) })
  const mixed = () => group(int(3, r), r)
  switch (type) {
    case 'dragon':
    case 'dragon-1':
    case 'dragon-2':
    case 'dragon-3':
      return any([...three(dragon(r)), ...times(3, mixed).flat(), ...two(suited(r))])
    case 'plain-1':
    case 'plain-2':
    case 'plain-3':
      return any([...times(4, mixed).flat(), ...two(suited(r))])
    case 'two-dragons': {
      const [d, e] = shuffle([31, 32, 33], r)
      const full = [...three(d), ...three(e), ...times(2, mixed).flat(), ...two(suited(r))]
      return { full, win: r() < 0.3 ? d : one(full, r) }
    }
    case 'half-two-dragons': {
      const [d, e] = shuffle([31, 32, 33], r)
      const full = [...three(d), ...three(e), ...times(2, () => group(s, r)).flat(), ...two(inSuit(s, r))]
      return { full, win: r() < 0.4 ? d : one(full, r) }
    }
    case 'half-triplets-dragon': {
      const d = dragon(r)
      const full = [...three(d), ...times(3, () => three(inSuit(s, r))).flat(), ...two(inSuit(s, r))]
      return { full, win: r() < 0.4 ? d : one(full, r) }
    }
    case 'full-flush-big': {
      const runs = r() < 0.6 ? 1 : 0
      return any([...times(4, () => group(s, r, runs)).flat(), ...two(inSuit(s, r))])
    }
    case 'triplets':
    case 'triplets-1':
    case 'triplets-2':
    case 'triplets-3':
      return any([...times(4, () => three(suited(r))).flat(), ...two(suited(r))])
    case 'half-flush':
    case 'half-flush-1':
    case 'half-flush-2':
    case 'half-flush-3':
      return any([...times(4, () => group(s, r)).flat(), ...two(honour(r))])
    case 'half-dragon':
    case 'half-dragon-1': {
      const d = dragon(r)
      return { full: [...three(d), ...times(3, () => group(s, r)).flat(), ...two(r() < 0.8 ? inSuit(s, r) : honour(r))], win: r() < 0.5 ? d : inSuit(s, r) }
    }
    case 'triplets-dragon': {
      const d = dragon(r)
      const full = [...three(d), ...times(3, () => three(suited(r))).flat(), ...two(suited(r))]
      return { full, win: r() < 0.5 ? d : one(full, r) }
    }
    case 'ping-hu':
    case 'ping-hu-1':
    case 'ping-hu-2':
    case 'ping-hu-3':
    case 'one-tile':
    case 'one-tile-2':
    case 'one-tile-3':
      return any([...times(4, () => run(int(3, r), r)).flat(), ...two(suited(r))])
    case 'no-tai': {
      const d = dragon(r)
      return { full: [...three(d), ...times(3, mixed).flat(), ...two(suited(r))], win: d }
    }
    case 'full-flush':
    case 'full-flush-1':
      return any([...times(4, () => group(s, r)).flat(), ...two(inSuit(s, r))])
    case 'half-triplets':
      return any([...times(4, () => three(inSuit(s, r))).flat(), ...two(dragon(r))])
    case 'special':
      throw new Error('Special hands are made one by one')
  }
}

function special(name: (typeof SPECIALS)[number], r: Random): Draft {
  const s = int(3, r)
  switch (name) {
    case 'Nine Gates': {
      const win = inSuit(s, r)
      return { full: [...[0, 0, 0, 1, 2, 3, 4, 5, 6, 7, 8, 8, 8].map((n) => s * 9 + n), win], win }
    }
    case 'Thirteen Wonders': {
      // Half of them wait for any of the thirteen, and half for the only one missing.
      const double = one(WONDERS, r)
      return { full: [...WONDERS, double], win: r() < 0.5 ? double : one(WONDERS.filter((t) => t !== double), r) }
    }
    case 'Big Four Winds': {
      // Half of them have all four already. The others still need one, or end up as small four winds.
      const pair = r() < 0.5 ? dragon(r) : suited(r)
      return { full: [...WINDS.flatMap(three), ...two(pair)], win: r() < 0.5 ? pair : one(WINDS, r) }
    }
    case 'Big Three Dragons': {
      const rest = [...group(int(3, r), r), ...two(suited(r))]
      return { full: [...DRAGONS.flatMap(three), ...rest], win: r() < 0.5 ? one(rest, r) : one(DRAGONS, r) }
    }
    case 'Small Four Winds': {
      const [pair, ...sets] = shuffle(WINDS, r)
      const full = [...sets.flatMap(three), ...two(pair), ...group(s, r)]
      return { full, win: one(full, r) }
    }
    case 'Small Three Dragons': {
      const [pair, ...sets] = shuffle(DRAGONS, r)
      const full = [...sets.flatMap(three), ...two(pair), ...times(2, () => group(r() < 0.5 ? s : int(3, r), r)).flat()]
      return { full, win: one(full, r) }
    }
    case 'Four Animals':
      return draft(one(['dragon', 'two-dragons', 'half-flush', 'triplets', 'plain-1', 'one-tile'] as const, r), r)
  }
}

/** The answer that a type is there for. */
const ANSWER: Record<Exclude<HandType, 'special'>, number> = {
  'dragon': 1, 'plain-1': 1, 'no-tai': 1, 'one-tile': 1,
  'triplets': 2, 'half-flush': 2, 'two-dragons': 2, 'dragon-1': 2, 'ping-hu-1': 2, 'plain-2': 2, 'one-tile-2': 2,
  'half-dragon': 3, 'triplets-dragon': 3, 'half-flush-1': 3, 'triplets-1': 3, 'ping-hu-2': 3, 'dragon-2': 3, 'plain-3': 3, 'one-tile-3': 3,
  'ping-hu': 4, 'full-flush': 4, 'half-two-dragons': 4, 'half-flush-2': 4, 'half-triplets': 4, 'triplets-2': 4, 'half-dragon-1': 4, 'ping-hu-3': 4, 'dragon-3': 4,
  'full-flush-big': 5, 'half-triplets-dragon': 5, 'full-flush-1': 5, 'half-flush-3': 5, 'triplets-3': 5,
}

const isPingHu = (type: HandType) => type.startsWith('ping-hu')

/** Any way to win that players could argue about. */
function arguable(hand: Tile[], tile: Tile, w: Worth): boolean {
  if (!w.split) return false
  const { groups, pair } = w.split
  const threes = groups.filter((g) => !g.run)
  // A set of winds only counts for some seats, and this game has no seats.
  if (threes.some((g) => isWind(g.tile))) return true
  // Small three dragons, without enough animals to settle it.
  if (isDragon(pair) && threes.filter((g) => isDragon(g.tile)).length === 2) return true
  // Four hidden triplets waiting for their pair are worth the limit to some.
  if (threes.length === 4 && pair === tile) return true
  // Ping hu should be waiting at both ends of a run.
  if (w.parts.some(([name]) => name === 'Ping hu')) return isWind(pair) || pair === tile || !endsRun(groups, tile)
  // Six pairs look like seven pairs, which only some people play.
  return countTiles(hand).filter((n) => n >= 2).length >= 6
}

interface Candidate { hand: Tile[]; win: Tile; ways: Tile[]; worth: Worth }

function candidate({ full, win }: Draft, animals: Animal[]): Candidate | undefined {
  const at = full.indexOf(win)
  if (at < 0 || countTiles(full).some((n) => n > 4)) return undefined
  const hand = full.filter((_, i) => i !== at).sort((a, b) => a - b)
  const ways = waits(hand)
  const w = worth(hand, win, animals, ways)
  return w && { hand, win, ways, worth: w }
}

/** `changing` asks for a hand where not every winning tile is worth the same. */
function fits(type: HandType, c: Candidate, animals: Animal[], changing: boolean): boolean {
  const all = c.ways.map((t) => worth(c.hand, t, animals, c.ways)!)
  // Whichever tile wins, there must be no doubt that it is 5 or more.
  if (type === 'special') return all.every((w) => button(w) === LIMIT)
  if (all.some((w, i) => arguable(c.hand, c.ways[i], w)) || button(c.worth) !== ANSWER[type] || c.worth.special) return false
  if (type === 'no-tai') return c.ways.length === 2 && all.some((w) => !w.doubles)
  // Only that type is there to catch people out with a hand that's worth nothing.
  if (all.some((w) => w.doubles < MINIMUM)) return false
  if (type.startsWith('one-tile')) return c.ways.length === 1
  // All runs is another type.
  if (type.startsWith('plain')) return c.worth.split!.groups.some((g) => !g.run)
  if (isPingHu(type)) return all.every((w) => w.parts.some(([name]) => name === 'Ping hu'))
  return !changing || new Set(all.map(button)).size > 1
}

/** The other animal of its pair. */
export const partner = (a: Animal) => ANIMAL_PAIRS.find((p) => p.includes(a))!.find((b) => b !== a)!

export const isTriplet = (g: readonly Tile[], t: Tile) => g.length === 3 && g.every((x) => x === t)

/** Triplets that can take their fourth without changing what the hand waits for. */
export function kongs(hand: readonly Tile[], ways = waits(hand)): Tile[] {
  return countTiles(hand).flatMap((n, t) => {
    if (n !== 3 || ways.includes(t)) return []
    return waits(hand.filter((x) => x !== t)).join() === ways.join() ? [t] : []
  })
}

/** Tiles that do nothing for a hand: the near misses first, then any others. */
function others(hand: Tile[], ways: Tile[], r: Random): { near: Tile[]; easy: Tile[] } {
  const held = countTiles(hand)
  const dead = Array.from({ length: KINDS }, (_, t) => t).filter((t) => held[t] < 3 && !ways.includes(t))
  const close = (t: Tile) => ways.some((w) =>
    isSuited(w) && isSuited(t) ? numberOf(w) === numberOf(t) || (suitOf(w) === suitOf(t) && Math.abs(w - t) <= 2) : !isSuited(w) && !isSuited(t))
  return { near: shuffle(dead.filter(close), r), easy: shuffle(dead.filter((t) => !close(t)), r) }
}

/** Deals one hand whose winning tile comes as number `winAt`. */
export function deal(type: HandType, winAt: number, { changing = false, kong = false, name = undefined as (typeof SPECIALS)[number] | undefined }, random: Random = Math.random): Deal {
  const pick = name ?? one(SPECIALS, random)
  const count = () => (type !== 'special' ? CHANCES[type][1] : pick === 'Four Animals' ? 4 : WITH_ANIMALS.includes(pick) ? int(4, random) : 0)
  for (let tries = 0; tries < 200_000; tries++) {
    const animals = shuffle(ANIMALS, random).slice(0, count())
    const c = candidate(type === 'special' ? special(pick, random) : draft(type, random), animals)
    if (!c || !fits(type, c, animals, changing) || (type === 'special' && c.worth.special !== pick)) continue
    // The four are taken out of the hand, so the best way to count it has to leave them together.
    const spare = kongs(c.hand, c.ways).filter((t) => c.worth.groups.some((g) => isTriplet(g, t)))
    if (kong && !spare.length) continue
    // A pair may be there from the start, but an animal never arrives when its
    // partner is there, because in real mahjong that makes the others pay. Of the rest, about half do.
    const free = winAt - 1 - (kong ? 1 : 0) - (type === 'no-tai' ? 1 : 0)
    const late = animals.filter((a) => !animals.includes(partner(a)) && random() < 0.5).slice(0, free)
    const start = animals.filter((a) => !late.includes(a))
    const { near, easy } = others(c.hand, c.ways, random)
    const middle: Turn[] = late.map((animal) => ({ animal }))
    if (kong) middle.push({ tile: one(spare, random), kong: true })
    if (type === 'no-tai') {
      const trap = c.ways.find((t) => t !== c.win)!
      middle.push({ tile: trap, kong: false, worth: worth(c.hand, trap, animals, c.ways) })
    }
    while (middle.length < winAt - 1) {
      const from = near.length && (!easy.length || random() < 0.67) ? near : easy
      if (!from.length) break
      middle.push({ tile: from.pop()!, kong: false })
    }
    if (middle.length < winAt - 1) continue
    return { type, hand: c.hand, animals: start, turns: [...shuffle(middle, random), { tile: c.win, kong: false, worth: c.worth }], worth: c.worth }
  }
  throw new Error(`No ${type} hand found`)
}

/** The hand as it ends up: its groups, with all four of a Kong, and where the winning tile went. */
export function finished(d: Deal): { groups: Tile[][]; win: { group: number; at: number } } {
  const kong = d.turns.find((t) => 'tile' in t && t.kong)
  const last = d.turns[d.turns.length - 1]
  const tile = 'tile' in last ? last.tile : -1
  // A ping hu waits at both ends of a run, so if there is a choice, that is where the tile goes.
  const open = d.worth.groups.findIndex((g) => g.length === 3 && g[0] !== g[1] && isOpenEnd(g[0], tile))
  const group = open >= 0 ? open : d.worth.groups.findLastIndex((g) => g.includes(tile))
  const at = d.worth.groups[group].lastIndexOf(tile)
  return { groups: d.worth.groups.map((g) => (kong && 'tile' in kong && isTriplet(g, kong.tile) ? [...g, kong.tile] : g)), win: { group, at } }
}

/** Picks a type by its chances, leaving out the ones already taken. */
function pickType(taken: HandType[], r: Random): HandType {
  const open = (Object.keys(CHANCES) as (keyof typeof CHANCES)[]).filter((t) => !taken.includes(t))
  let at = r() * open.reduce((sum, t) => sum + CHANCES[t][0], 0)
  return open.find((t) => (at -= CHANCES[t][0]) < 0) ?? open[open.length - 1]
}

/** Whether the count changes by itself, because of an animal or a tile that isn't worth the same. */
const changes = (t: HandType) => t === 'no-tai' || t === 'half-triplets' || (t !== 'special' && CHANCES[t][1] > 0)
/** These can be dealt so that the count depends on the tile. */
const CAN_CHANGE: HandType[] = ['two-dragons', 'half-dragon', 'triplets-dragon', 'full-flush', 'half-two-dragons', 'full-flush-big', 'half-triplets-dragon']
/** These have few triplets to spare, or other traps already. */
const NO_KONG: HandType[] = ['ping-hu', 'ping-hu-1', 'ping-hu-2', 'ping-hu-3', 'one-tile', 'one-tile-2', 'one-tile-3', 'no-tai', 'full-flush', 'full-flush-1', 'full-flush-big']
/** These can be small as well as big, and small ones need animals to be worth 5 for sure. */
const WITH_ANIMALS: (typeof SPECIALS)[number][] = ['Big Four Winds', 'Big Three Dragons', 'Small Four Winds', 'Small Three Dragons']
/** The others never have three of a kind that can take a fourth. */
export const SPECIALS_WITH_KONG: (typeof SPECIALS)[number][] = [...WITH_ANIMALS, 'Four Animals']

/** The six hands of one game. */
export function dealGame(random: Random = Math.random): Deal[] {
  let types: HandType[]
  do {
    types = []
    while (types.length < HANDS) types.push(pickType(types, random))
    if (random() < SPECIAL_CHANCE) types[HANDS - 1] = 'special'
  } while (types.filter((t) => changes(t) || CAN_CHANGE.includes(t)).length < CHANGING)
  const name = one(SPECIALS, random)
  const needsTurn = (t: HandType, winAt: number) => winAt > 1 || t !== 'no-tai'
  let winAt = shuffle(one(WIN_AT, random), random)
  while (!types.every((t, i) => needsTurn(t, winAt[i]))) winAt = shuffle(winAt, random)

  let need = CHANGING - types.filter(changes).length
  const changing = types.map((t) => CAN_CHANGE.includes(t) && need-- > 0)
  const canKong = (t: HandType) => (t === 'special' ? SPECIALS_WITH_KONG.includes(name) : !NO_KONG.includes(t))
  const withKong = shuffle(types.map((_, i) => i).filter((i) => winAt[i] > 1 && canKong(types[i])), random).slice(0, KONGS)
  return types.map((t, i) => deal(t, winAt[i], { changing: changing[i], kong: withKong.includes(i), name: t === 'special' ? name : undefined }, random))
}

// ---- Points ----

export type Outcome = 'hu' | 'exact' | 'kong' | 'wait' | 'false-hu' | 'no-tai' | 'false-kong'

/**
 * What a call was worth on one turn, or no call. Waiting is right for a tile that is
 * neither a Hu nor a Kong. An animal asks nothing of anyone, so it pays nothing.
 */
export function judge(turn: Turn, call: Call): Outcome
export function judge(turn: Turn, call?: Call): Outcome | undefined
export function judge(turn: Turn, call?: Call): Outcome | undefined {
  if (!call) return 'tile' in turn && !turn.kong && !isHu(turn) ? 'wait' : undefined
  if (call === 'kong') return 'tile' in turn && turn.kong ? 'kong' : 'false-kong'
  if (isHu(turn)) return button((turn as { worth: Worth }).worth) === call ? 'exact' : 'hu'
  return 'tile' in turn && turn.worth ? 'no-tai' : 'false-hu'
}

export const isWrong = (o: Outcome) => o === 'false-hu' || o === 'no-tai' || o === 'false-kong'
export const POINTS: Record<Outcome, number> = {
  'hu': HU_POINTS, 'exact': HU_POINTS + DOUBLES_POINTS, 'kong': KONG_POINTS, 'wait': WAIT_POINTS, 'false-hu': 0, 'no-tai': 0, 'false-kong': 0,
}

/** What one player's calls came to on each turn of a hand. A wrong one costs nothing but its own tile. */
export function outcomes(d: Deal, calls: readonly (Call | undefined)[]): (Outcome | undefined)[] {
  return d.turns.map((turn, i) => judge(turn, calls[i]))
}

/** The total, and for a tie, who counted more doubles right. Nobody is paid for speed. */
export function result(deals: readonly Deal[], calls: readonly (readonly (Call | undefined)[])[]): { score: number; tieBreak: number } {
  const all = deals.flatMap((d, i) => outcomes(d, calls[i])).filter((o) => o !== undefined)
  return { score: all.reduce((sum, o) => sum + POINTS[o], 0), tieBreak: all.filter((o) => o === 'exact').length }
}

// ---- Bots ----

const BOT = { hu: 0.5, exact: 0.35, kong: 0.3, trapped: 0.25, falseHu: 0.04 }

/** What a bot presses on each turn of a hand. */
export function botCalls(d: Deal, random: Random = Math.random): (Call | undefined)[] {
  const guess = () => (1 + int(5, random)) as Call
  return d.turns.map((t) => {
    if (isHu(t)) return random() > BOT.hu ? undefined : random() < BOT.exact ? (button(d.worth) as Call) : guess()
    if ('animal' in t) return undefined
    if (t.kong) return random() < BOT.kong ? 'kong' : undefined
    return random() < (t.worth ? BOT.trapped : BOT.falseHu) ? guess() : undefined
  })
}

export { button, isNineGates, LIMIT }
