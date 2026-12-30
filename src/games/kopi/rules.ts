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

/** What there is to remember about an order, besides kopi, teh or Milo. Each one is another square. */
type Shape = Extra[]
const PAIRS: Shape[] = [['milk', 'sugar'], ['milk', 'ice'], ['milk', 'strength'], ['sugar', 'ice'], ['sugar', 'strength'], ['strength', 'ice']]
const TRIPLES: Shape[] = [['milk', 'sugar', 'ice'], ['milk', 'sugar', 'strength'], ['milk', 'strength', 'ice'], ['sugar', 'strength', 'ice']]
const ALL: Shape = ['milk', 'sugar', 'strength', 'ice']

/**
 * How long each order is, the same for everyone. It gets harder slowly: sugar and then
 * strength start on their own, and four squares only come once people know every word.
 */
export function shapes(random = Math.random): Shape[] {
  const some = (list: Shape[], n: number) => shuffle(list, random).slice(0, n)
  const list: Shape[] = [
    // Orders 1 to 5 have one or two squares.
    [], ...shuffle<Shape>([['milk'], ['ice'], ['milk'], ['ice']], random),
    // 6 to 10 have two or three.
    ['sugar'], ...shuffle<Shape>([['sugar'], ['ice'], ['milk', 'sugar'], ['milk', 'ice']], random),
    // 11 to 16 have three, after the first strong or weak one.
    ['strength'], ...shuffle(PAIRS.slice(1), random),
    // 17 to 24 have three or four.
    ...shuffle([...some(PAIRS, 5), ...some(TRIPLES, 3)], random),
  ]
  // After that, one in ten has five.
  while (list.length < ORDERS) list.push(...shuffle([...some(PAIRS, 4), ...TRIPLES, ...some(TRIPLES, 1), ALL], random))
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
      // A dinosaur always has ice, which is one more thing to remember.
      const wrong = isDinosaur(d) && d.ice === 'no'
      code = isClear(d) && !wrong ? encode(d) : -1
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
