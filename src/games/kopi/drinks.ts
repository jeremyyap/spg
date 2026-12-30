/** What can be in a cup. The first one of each row is what a plain drink has. */
export const ROWS = {
  base: ['kopi', 'teh', 'milo'],
  milk: ['condensed', 'none', 'evaporated'],
  sugar: ['normal', 'none', 'less', 'more'],
  strength: ['normal', 'thin', 'thick'],
  ice: ['no', 'yes'],
} as const

export type Row = keyof typeof ROWS
export type Drink = { [R in Row]: (typeof ROWS)[R][number] }

export const PLAIN: Drink = { base: 'kopi', milk: 'condensed', sugar: 'normal', strength: 'normal', ice: 'no' }
export const ROW_NAMES = Object.keys(ROWS) as Row[]
/** The rows that can add a word to an order. */
export type Extra = Exclude<Row, 'base'>

/** A drink as one number, because the relay turns down long messages. */
export type Code = number
export const CODES = ROW_NAMES.reduce((n, r) => n * ROWS[r].length, 1)

export const encode = (d: Drink): Code =>
  ROW_NAMES.reduce((n, r) => n * ROWS[r].length + (ROWS[r] as readonly string[]).indexOf(d[r]), 0)

export function decode(code: Code): Drink {
  const d: Record<string, string> = {}
  for (const r of [...ROW_NAMES].reverse()) {
    d[r] = ROWS[r][code % ROWS[r].length]
    code = Math.floor(code / ROWS[r].length)
  }
  return d as Drink
}

export const isCode = (x: unknown): x is Code => Number.isInteger(x) && (x as number) >= 0 && (x as number) < CODES

/** What people call each choice. A plain kopi needs only the first word. */
const WORDS: { [R in Row]: Partial<Record<Drink[R], string>> } = {
  base: { kopi: 'Kopi', teh: 'Teh', milo: 'Milo' },
  milk: { none: 'O', evaporated: 'C' },
  sugar: { none: 'kosong', less: 'siew dai', more: 'ga dai' },
  strength: { thin: 'poh', thick: 'gau' },
  ice: { yes: 'peng' },
}

export interface Word { row: Row; value: string; text: string }

export const wordFor = (row: Row, value: string): string | undefined => (WORDS[row] as Record<string, string | undefined>)[value]

/**
 * Nobody orders Milo without milk, so with Milo that choice is a dinosaur: Milo with a
 * heap of powder on top. It always comes with ice, and an order doesn't say so.
 */
export const isDinosaur = (d: Pick<Drink, 'base' | 'milk'>) => d.base === 'milo' && d.milk === 'none'

/** The words of an order, in the order they are said. Each one is one tap, and a dinosaur needs one more for its ice. */
export const wordsOf = (d: Drink): Word[] =>
  ROW_NAMES.flatMap((row): Word[] => {
    if (isDinosaur(d) && row === 'milk') return [{ row, value: d.milk, text: 'dinosaur' }]
    // Only somebody who forgot the ice can make one without.
    if (isDinosaur(d) && row === 'ice') return d.ice === 'yes' ? [] : [{ row, value: d.ice, text: 'without ice' }]
    const text = wordFor(row, d[row])
    return text ? [{ row, value: d[row], text }] : []
  })

/** The parts of a name that stay together, such as "Kopi-O", "siew dai" and "peng". */
export function partsOf(d: Drink): string[] {
  const words = wordsOf(d)
  const milk = words.find((w) => w.row === 'milk')
  const first = words[0].text + (milk ? `${isDinosaur(d) ? ' ' : '-'}${milk.text}` : '')
  return [first, ...words.filter((w) => w.row !== 'base' && w.row !== 'milk').map((w) => w.text)]
}

/** Such as "Kopi-O kosong peng". */
export const nameOf = (d: Drink) => partsOf(d).join(' ')
