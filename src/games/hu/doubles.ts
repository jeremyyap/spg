import { type Animal, EAST, type Group, isDragon, isSuited, isWind, isWonders, numberOf, splits, suitOf, type Split, type Tile, tilesOf, waits } from './tiles'

/** The last button. Anything worth more counts as this. */
export const LIMIT = 5
/** Below this it isn't a Hu. */
export const MINIMUM = 1

export interface Worth {
  /** Before the limit. 0 means the hand is complete but can't Hu. */
  doubles: number
  /** What they come from. */
  parts: [name: string, doubles: number][]
  /** The name of a hand that is worth the limit. */
  special?: string
  /** How the 14 tiles fall into groups, with the pair at the end. */
  groups: Tile[][]
  /** Not there for Thirteen Wonders. */
  split?: Split
}

/** Which button is right. */
export const button = (w: Worth) => Math.min(LIMIT, w.doubles)

/** 1112345678999 in one suit, which any tile of that suit completes. */
export function isNineGates(hand: readonly Tile[]): boolean {
  const s = suitOf(hand[0])
  return hand.every((t) => isSuited(t) && suitOf(t) === s) && [...hand].sort((a, b) => a - b).map(numberOf).join('') === '1112345678999'
}

/** What a hand is worth once `tile` completes it, or nothing if it doesn't. */
export function worth(hand: readonly Tile[], tile: Tile, animals: readonly Animal[] = [], ways = waits(hand)): Worth | undefined {
  if (!ways.includes(tile)) return undefined
  const all = [...hand, tile].sort((a, b) => a - b)
  if (isWonders(all)) return { doubles: LIMIT, parts: [], special: 'Thirteen Wonders', groups: [all] }
  const options = splits(all).map((s) => score(hand, all, s, animals, ways.length))
  return options.sort((a, b) => b.doubles - a.doubles)[0]
}

function score(hand: readonly Tile[], all: Tile[], split: Split, animals: readonly Animal[], ways: number): Worth {
  const { groups, pair } = split
  const threes = groups.filter((g) => !g.run)
  const count = (is: (t: Tile) => boolean) => threes.filter((g) => is(g.tile)).length
  const shown = [...groups].sort((a, b) => a.tile - b.tile).map(tilesOf).concat([[pair, pair]])
  const limit = (special: string): Worth => ({ doubles: LIMIT, parts: [], special, groups: shown, split })

  if (isNineGates(hand)) return limit('Nine Gates')
  if (count(isWind) === 4) return limit('Big Four Winds')
  if (count(isDragon) === 3) return limit('Big Three Dragons')
  if (animals.length === 4) return limit('Four Animals')

  const parts: Worth['parts'] = []
  const suits = new Set(all.filter(isSuited).map(suitOf))
  if (suits.size === 1) parts.push(all.some((t) => t >= EAST) ? ['Half flush', 2] : ['Full flush', 4])
  if (threes.length === 4) parts.push(['All triplets', 2])
  // Waiting for only one tile, it isn't a ping hu.
  if (!threes.length && !isDragon(pair) && ways >= 2) parts.push(['Ping hu', animals.length ? 1 : 4])
  const dragons = count(isDragon)
  if (dragons) parts.push([dragons > 1 ? `${dragons} dragon sets` : 'Dragon set', dragons])
  if (animals.length) parts.push([animals.length > 1 ? `${animals.length} animals` : 'Animal', animals.length])
  const doubles = parts.reduce((sum, [, d]) => sum + d, 0)
  // People don't agree on what these are worth by themselves, so they only get their name when the rest is enough for the limit.
  const small = dragons === 2 && isDragon(pair) ? 'Small Three Dragons' : count(isWind) === 3 && isWind(pair) ? 'Small Four Winds' : undefined
  return { doubles, parts, ...(small && doubles >= LIMIT && { special: small }), groups: shown, split }
}

/** Whether a run that starts at `first` could also have been finished at its other end instead of with `tile`. */
export const isOpenEnd = (first: Tile, tile: Tile) => (tile === first && numberOf(tile) !== 7) || (tile === first + 2 && numberOf(tile) !== 3)

/** Whether `tile` finishes a run that was open at both ends, like 4 5 waiting for 3 or 6. */
export function endsRun(groups: readonly Group[], tile: Tile): boolean {
  return groups.some((g) => g.run && isOpenEnd(g.tile, tile))
}
