import { rand, shuffle } from '../../shared/maths'
import { about, between, mul, turn, unit, type Quat } from '../../shared/quat'
import { PRODUCTS } from './products'
import { VEGETABLES } from './vegetables'

export type Item =
  /** `far` is whether its barcode needs half a turn, or only a quarter. A sticker needs the other one. */
  | { kind: 'scan'; product: number; far: boolean; sticker: boolean }
  | { kind: 'veg'; veg: number; choices: number[] }

export const SCAN_POINTS = 1
export const STICKER_POINTS = 2
export const VEG_POINTS = 1
/** The first vegetable, and the first item that may have a discount sticker, counting from 1. */
export const FIRST_VEG = 6
export const FIRST_STICKER = 11
/** More than anyone can get through. */
const ITEMS = 150

/** How far off a barcode may point, in degrees, and for how long it has to. */
export const CONE = 18
export const DWELL_MS = 250

/** What everyone gets, in the same order. */
export function itemList(random = Math.random): Item[] {
  let shelf: number[] = []
  const product = () => {
    if (!shelf.length) shelf = shuffle(PRODUCTS.map((_, i) => i), random)
    return shelf.pop()!
  }
  let basket: number[] = []
  const veg = (): Item => {
    if (!basket.length) basket = shuffle(VEGETABLES.map((_, i) => i), random)
    const it = basket.pop()!
    const others = shuffle(VEGETABLES.map((_, i) => i).filter((i) => i !== it), random).slice(0, 3)
    return { kind: 'veg', veg: it, choices: shuffle([it, ...others], random) }
  }
  const scan = (far = random() < 0.4, sticker = false): Item => ({ kind: 'scan', product: product(), far, sticker })

  const list: Item[] = [scan(false), ...shuffle([true, true, false, false], random).map((far) => scan(far))]
  list.push(veg(), scan(), scan(), veg(), scan())
  // Every six have the same mix, and never two vegetables in a row.
  while (list.length < ITEMS) {
    const [a, b, c, d] = shuffle([true, true, false, false], random)
    list.push(scan(undefined, a), veg(), scan(undefined, b), scan(undefined, c), veg(), scan(undefined, d))
  }
  return list
}

type Vec = [number, number, number]
/** The sides of an item. The first one is the front, where the phone has its screen. */
export const SIDES: readonly Vec[] = [[0, 0, 1], [0, 0, -1], [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0]]
/** The scanner is on the far side of the item, across from the player. */
const SCANNER: Vec = [0, 0, -1]

/** How far a side is from pointing at the scanner, in degrees. */
export const aimOff = (q: Quat, side: number) => between(turn(q, SIDES[side]), SCANNER)

/** Which sides the barcodes go on. It depends on how the phone is turned already, so that it is equally far for everyone. */
export function placeCodes(item: Extract<Item, { kind: 'scan' }>, q: Quat, random = Math.random): { code: number; sticker?: number } {
  const sides = SIDES.map((_, side) => ({ side, off: aimOff(q, side) })).sort((a, b) => b.off - a.off)
  const half = sides[0].side
  const near = sides.slice(1).filter((s) => Math.abs(s.off - 90) < 38)
  const quarter = near[Math.floor(random() * near.length)].side
  const code = item.far ? half : quarter
  return item.sticker ? { code, sticker: item.far ? quarter : half } : { code }
}

/** One scan: it beeps once a barcode has pointed at the scanner for long enough. */
export class Scan {
  private since?: { side: number; at: number }

  constructor(readonly codes: { code: number; sticker?: number }) {}

  /** The side that has just been scanned. */
  look(q: Quat, now: number): 'code' | 'sticker' | undefined {
    const { code, sticker } = this.codes
    const side = [sticker, code].find((s) => s !== undefined && aimOff(q, s) <= CONE)
    if (side === undefined) this.since = undefined
    else if (this.since?.side !== side) this.since = { side, at: now }
    else if (now - this.since.at >= DWELL_MS) return side === sticker ? 'sticker' : 'code'
    return undefined
  }

  /** How bright the scanner's light is, from 0 to 1. It only gets all the way once a barcode is in line. */
  glow(q: Quat) {
    const { code, sticker } = this.codes
    const off = Math.min(aimOff(q, code), sticker === undefined ? 180 : aimOff(q, sticker))
    return off <= CONE ? 1 : Math.max(0, 0.75 * (1 - (off - CONE) / 80))
  }
}

// ---- Bots. A beginner, with around 14 points in a minute ----

export interface BotPlan { from: Quat; to: Quat; start: number; end: number; pick?: number }

export function planBot(item: Item, codes: { code: number; sticker?: number } | undefined, q: Quat, now: number): BotPlan {
  if (item.kind === 'veg' || !codes) {
    const start = now + rand(1600, 3400)
    const pick = item.kind === 'veg' ? (Math.random() < 0.7 ? item.veg : item.choices[Math.floor(rand(0, 4))]) : undefined
    // It has to read the screen, like anyone else.
    return { from: q, to: [0, 0, 0, 1], start: now + 300, end: start, pick }
  }
  const side = codes.sticker !== undefined && Math.random() < 0.5 ? codes.sticker : codes.code
  const at = turn(q, SIDES[side])
  const off = between(at, SCANNER)
  // Across, or for something right in front, over the top.
  const axis: Vec = off > 179.9 ? [1, 0, 0] : [at[1] * SCANNER[2], -at[0] * SCANNER[2], 0]
  const wobble = about([Math.random() - 0.5, Math.random() - 0.5, 0], rand(0, CONE * 0.7))
  const start = now + rand(1700, 3900)
  return { from: q, to: unit(mul(wobble, mul(about(axis, off), q))), start, end: start + rand(700, 1100) + off * 4 }
}
