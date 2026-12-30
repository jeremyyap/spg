import { shuffle } from '../../shared/maths'
import { type Code, decode, encode, type Drink, type Extra, isDinosaur, PLAIN, ROW_NAMES, ROWS, wordsOf } from './drinks'

/** The most orders that anyone can take at once. */
export const MOST = 6
/** What each right drink after the first one on a tray adds. */
export const EXTRA = 1

/** How much there is to remember in an order: its words, and the ice of a dinosaur, which nobody mentions. */
export const squares = (code: Code) => {
  const d = decode(code)
  return wordsOf(d).length + (isDinosaur(d) ? 1 : 0)
}

/** Points for the right drinks of one tray: one for every square, and a little more for every extra drink. Wrong ones cost nothing. */
export const pointsFor = (right: readonly Code[]) =>
  right.reduce((sum, code) => sum + squares(code), 0) + EXTRA * Math.max(0, right.length - 1)

/** More than anyone can get through. */
const ORDERS = 120

/** Which rows an order says something about, besides kopi, teh or Milo. */
type Shape = Extra[]
const LATER: Shape[] = [
  ['milk', 'strength'], ['sugar', 'strength'], ['strength', 'ice'],
  ['milk', 'sugar', 'ice'], ['milk', 'sugar', 'strength'], ['milk', 'strength', 'ice'], ['sugar', 'strength', 'ice'],
]
const LONG: Shape[] = [
  ['milk', 'sugar', 'ice'], ['milk', 'sugar', 'strength'], ['milk', 'strength', 'ice'], ['sugar', 'strength', 'ice'],
  ['milk', 'sugar', 'strength', 'ice'],
]

/** How long each order is, the same for everyone. Milk and ice come first, then sugar, then strength, and then longer orders. */
export function shapes(random = Math.random): Shape[] {
  const list: Shape[] = [
    [], ...shuffle<Shape>([['milk'], ['ice'], ['milk', 'ice']], random),
    ['sugar'], ...shuffle<Shape>([['milk', 'sugar'], ['sugar', 'ice'], ['milk', 'sugar'], ['milk', 'ice']], random),
    ['strength'],
    ...shuffle(LATER, random), ...shuffle(LATER, random),
  ]
  while (list.length < ORDERS) list.push(...shuffle(LONG, random))
  return list.slice(0, ORDERS)
}

const pick = <T>(list: readonly T[], random: () => number) => list[Math.floor(random() * list.length)]

/** Whether people agree on what it means. Some say that "kopi kosong" has milk, and some that it hasn't. A dinosaur is never kosong. */
export const isClear = (d: Drink) => d.sugar !== 'none' || (d.milk !== 'condensed' && !isDinosaur(d))

/**
 * One player's customers. Everyone's orders have the same shapes, with other drinks, so
 * that nobody can copy. No drink comes twice on the same tray, however it is filled.
 */
export function orderList(list: readonly Shape[], random = Math.random): Code[] {
  const orders: Code[] = []
  for (const shape of list) {
    const lately = orders.slice(-(MOST - 1))
    let code
    do {
      const d: Drink = { ...PLAIN, base: pick(ROWS.base, random) }
      // The first one in each row is what an order doesn't mention.
      for (const row of shape) Object.assign(d, { [row]: pick(ROWS[row].slice(1), random) })
      // Its ice is a surprise, so it can't be in the order.
      const spoilt = isDinosaur(d) && shape.includes('ice')
      if (isDinosaur(d)) d.ice = 'yes'
      code = isClear(d) && !spoilt ? encode(d) : -1
    } while (code < 0 || lately.includes(code))
    orders.push(code)
  }
  return orders
}

/** How many things are different between two drinks. */
export function differences(a: Code, b: Code): number {
  const [x, y] = [decode(a), decode(b)]
  return ROW_NAMES.filter((r) => x[r] !== y[r]).length
}

export interface Served {
  made: Code[]
  /** For each drink, the order it was for. A drink that is exactly right has the same code. */
  wanted: Code[]
  right: number
  points: number
}

/** Looks at a tray. The drinks can be in any order, and a wrong one is compared to the order that it is closest to. */
export function judge(made: readonly Code[], orders: readonly Code[]): Served {
  const left = [...orders]
  const wanted: Code[] = new Array(made.length)
  const take = (i: number, order: Code) => {
    wanted[i] = order
    left.splice(left.indexOf(order), 1)
  }
  made.forEach((m, i) => left.includes(m) && take(i, m))
  const right = orders.length - left.length
  while (made.some((_, i) => wanted[i] === undefined)) {
    let best = { i: -1, order: -1, off: Infinity }
    made.forEach((m, i) => {
      if (wanted[i] !== undefined) return
      for (const order of left) {
        const off = differences(m, order)
        if (off < best.off) best = { i, order, off }
      }
    })
    take(best.i, best.order)
  }
  return { made: [...made], wanted, right, points: pointsFor(made.filter((m, i) => m === wanted[i])) }
}

// ---- Bots ----

/** How many orders a bot takes at a time. */
export const botTraySize = (random = Math.random) => pick([1, 2, 2, 2, 3, 3], random)

/** How long the TV shows the ticks and crosses. Bots wait for them, but phones don't. */
export const REVEAL_MS = 1600

/** How long a bot reads an order, and how long it takes over a drink, in ms. */
export const botReads = (random = Math.random) => 1700 + random() * 1100
export const botMakes = (words: number, random = Math.random) => 600 + words * (400 + random() * 300)

/** What a bot makes when it was asked for this. The more it has to remember, the more often it is wrong. */
export function botDrink(order: Code, held: number, random = Math.random): Code {
  if (random() > 0.06 + 0.09 * (held - 1)) return order
  const d = decode(order)
  const row = pick(ROW_NAMES, random)
  return encode({ ...d, [row]: pick((ROWS[row] as readonly string[]).filter((v) => v !== d[row]), random) })
}
