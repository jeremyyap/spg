/**
 * Tiles as numbers: 0 to 8 are the dots, 9 to 17 the bamboo and 18 to 26 the
 * characters, then the four winds (27 to 30) and the three dragons (31 to 33).
 */
export type Tile = number
export const KINDS = 34
export const EAST = 27
export const RED = 31

export const ANIMALS = ['cat', 'mouse', 'rooster', 'centipede'] as const
export type Animal = (typeof ANIMALS)[number]
/** In real mahjong, holding both of a pair makes the others pay up. */
export const ANIMAL_PAIRS: Animal[][] = [['cat', 'mouse'], ['rooster', 'centipede']]

export const isSuited = (t: Tile) => t < EAST
export const isWind = (t: Tile) => t >= EAST && t < RED
export const isDragon = (t: Tile) => t >= RED
export const suitOf = (t: Tile) => Math.floor(t / 9)
/** 1 to 9, for a suited tile. */
export const numberOf = (t: Tile) => (t % 9) + 1

/** Three in a row, starting at `tile`, or three the same. */
export interface Group { run: boolean; tile: Tile }
export interface Split { groups: Group[]; pair: Tile }

export const tilesOf = (g: Group): Tile[] => (g.run ? [g.tile, g.tile + 1, g.tile + 2] : [g.tile, g.tile, g.tile])

export function countTiles(tiles: readonly Tile[]): number[] {
  const n = Array<number>(KINDS).fill(0)
  for (const t of tiles) n[t]++
  return n
}

/** Every way to share tiles out into groups of three, with nothing left over. */
function groupings(n: number[], from = 0): Group[][] {
  let t = from
  while (t < KINDS && !n[t]) t++
  if (t === KINDS) return [[]]
  const out: Group[][] = []
  const take = (g: Group) => {
    const tiles = tilesOf(g)
    tiles.forEach((x) => n[x]--)
    for (const rest of groupings(n, t)) out.push([g, ...rest])
    tiles.forEach((x) => n[x]++)
  }
  if (n[t] >= 3) take({ run: false, tile: t })
  if (isSuited(t) && numberOf(t) <= 7 && n[t + 1] && n[t + 2]) take({ run: true, tile: t })
  return out
}

/** Every way to read tiles as groups of three and one pair. */
export function splits(tiles: readonly Tile[]): Split[] {
  const n = countTiles(tiles)
  const out: Split[] = []
  for (let pair = 0; pair < KINDS; pair++) {
    if (n[pair] < 2) continue
    n[pair] -= 2
    for (const groups of groupings(n)) out.push({ groups, pair })
    n[pair] += 2
  }
  return out
}

/** One of each end and honour: the tiles of Thirteen Wonders. */
export const WONDERS: Tile[] = [0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33]

export const isWonders = (tiles: readonly Tile[]) =>
  tiles.length === 14 && tiles.every((t) => WONDERS.includes(t)) && new Set(tiles).size === 13

/** The tiles that complete a hand, whatever it is then worth. */
export function waits(hand: readonly Tile[]): Tile[] {
  const n = countTiles(hand)
  return n.flatMap((held, t) => {
    if (held === 4) return []
    const full = [...hand, t]
    return isWonders(full) || splits(full).length ? [t] : []
  })
}
