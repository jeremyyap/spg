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
const NOTHING: Shape = []
const SINGLES: Shape[] = [['milk'], ['sugar'], ['strength'], ['ice']]
const PAIRS: Shape[] = [['milk', 'sugar'], ['milk', 'ice'], ['milk', 'strength'], ['sugar', 'ice'], ['sugar', 'strength'], ['strength', 'ice']]
const TRIPLES: Shape[] = [['milk', 'sugar', 'ice'], ['milk', 'sugar', 'strength'], ['milk', 'strength', 'ice'], ['sugar', 'strength', 'ice']]

const pick = <T>(list: readonly T[], random: () => number) => list[Math.floor(random() * list.length)]

/** The odds of one, two, three and four squares, in tenths. Easy orders keep coming, so that it pays to take more of them. */
const ODDS = { early: [2, 4, 2, 2], late: [2, 3, 3, 2] }
/** Strength comes in at order 11. */
const LATE_FROM = 10

/** How long each order is, the same for everyone. After a short warm-up, each one is drawn on its own, so nobody can tell what comes next. */
export function shapes(random = Math.random): Shape[] {
  // Orders 1 to 5 have one or two squares.
  const list: Shape[] = [NOTHING, ...shuffle<Shape>([['milk'], ['ice'], ['milk'], ['ice']], random)]
  const all = [[NOTHING], SINGLES, PAIRS, TRIPLES]
  const mild = all.map((of) => of.filter((s) => !s.includes('strength')))
  while (list.length < ORDERS) {
    const late = list.length >= LATE_FROM
    const extras = pick((late ? ODDS.late : ODDS.early).flatMap((n, i) => Array<number>(n).fill(i)), random)
    list.push(pick((late ? all : mild)[extras], random))
  }
  return list
}

/** Whether people agree on what it means. Some say that "kopi kosong" has milk, and some that it hasn't. A dinosaur is never kosong. */
export const isClear = (d: Drink) => d.sugar !== 'none' || (d.milk !== 'condensed' && !isDinosaur(d))

/** Every drink that an order of this shape can ask for. */
function drinksFor(shape: Shape): Code[] {
  let drinks: Drink[] = ROWS.base.map((base) => ({ ...PLAIN, base }))
  // The first one in each row is what an order doesn't mention.
  for (const row of shape) drinks = drinks.flatMap((d) => ROWS[row].slice(1).map((v): Drink => ({ ...d, [row]: v })))
  // A dinosaur always has ice, which is one more thing to remember.
  return drinks.filter((d) => isClear(d) && !(isDinosaur(d) && d.ice === 'no')).map(encode)
}

/**
 * One player's customers. Everyone's orders have the same shapes, so they are equally hard,
 * but the drinks are drawn for each player, so that it doesn't help to look at somebody
 * else's. The same drink can come twice on a tray.
 */
export const orderList = (list: readonly Shape[], random = Math.random): Code[] =>
  list.map((shape) => pick(drinksFor(shape), random))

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
