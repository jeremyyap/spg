import './kopi.css'
import { el } from '../../shared/dom'
import { svg } from '../../shared/svg'
import { decode, nameOf, partsOf, wordFor, wordsOf, type Code, type Row, type Word } from './drinks'

const cup = (color: string) =>
  `<path d="M14 20h56l-8 58H22z" fill="${color}"/><path d="M68 32c22-3 22 28-2 28" fill="none" stroke-width="6"/>`
const can = (label: string, more = '') =>
  `<rect x="22" y="12" width="56" height="76" rx="7" fill="#e4ebf0"/><rect x="22" y="33" width="56" height="34" fill="${label}"/>${more}`
const no = '<path d="M10 90 90 10" stroke="#d7232b" stroke-width="11"/>'
const cubes = (n: number, more = '') =>
  Array.from({ length: n }, (_, i) => `<rect x="${50 - n * 15 + i * 30 + 1}" y="36" width="28" height="28" rx="3" fill="#fff"/>`).join('') + more
/** The brew, with water on top of it. Its surface is at `y`. */
const mix = (y: number) => {
  const slant = (y - 10) * 0.14
  return `<path d="M14 10h72L74 92H26z" fill="#bfe3f5"/><path d="M${14 + slant} ${y}H${86 - slant}L74 92H26z" fill="#4a2412" stroke="none"/><path d="M14 10h72L74 92H26z" fill="none"/>`
}

/** One button for every choice, in rows of three. Another tap takes off anything that a plain drink doesn't have. */
export const BUTTONS: { row: Row; value: string; art: string }[] = [
  { row: 'base', value: 'kopi', art: cup('#5a3018') },
  { row: 'base', value: 'teh', art: cup('#c9702c') },
  { row: 'base', value: 'milo', art: `${cup('#1f8a4c')}<path d="M14 20h56l-2 14H16z" fill="#8a5a44"/>` },
  { row: 'milk', value: 'none', art: can('#b9b9b9', no) },
  { row: 'milk', value: 'evaporated', art: can('#d7232b') },
  { row: 'milk', value: 'condensed', art: can('#2c5fd1') },
  { row: 'sugar', value: 'none', art: cubes(1, no) },
  { row: 'sugar', value: 'less', art: cubes(1) },
  { row: 'sugar', value: 'more', art: cubes(3) },
  { row: 'strength', value: 'thin', art: mix(72) },
  { row: 'strength', value: 'thick', art: mix(17) },
  { row: 'ice', value: 'yes', art: '<rect x="12" y="38" width="42" height="42" rx="7" fill="#a9dcf5"/><rect x="46" y="18" width="42" height="42" rx="7" fill="#d9f2fd"/>' },
]

/** What a button says: the word in the order. Nobody says anything for condensed milk. */
export const labelFor = (row: Row, value: string) => wordFor(row, value) ?? '-'

/** What "O" turns into with Milo: a heap of powder. */
export const DINOSAUR = {
  label: 'dinosaur',
  art: `<path d="M4 84C14 78 22 60 33 42 40 30 45 18 52 18S66 32 71 44C79 62 86 78 96 84z" fill="#8a4f2a"/>
    <g fill="#c98a55" stroke="none"><circle cx="50" cy="34" r="4"/><circle cx="41" cy="52" r="4"/><circle cx="60" cy="50" r="4"/><circle cx="30" cy="70" r="4"/><circle cx="50" cy="68" r="4"/><circle cx="71" cy="71" r="4"/></g>`,
}

/** What a word means, as its button's picture. */
export function meaning({ row, value, text = labelFor(row, value) }: Omit<Word, 'text'> & { text?: string }): HTMLElement {
  const { art } = text === DINOSAUR.label ? DINOSAUR : BUTTONS.find((x) => x.row === row && x.value === value)!
  return el('li', {}, svg(art), el('b', {}, text))
}

/** `behind` and `top` are what goes behind the face and over it. */
interface Look { skin: string; shirt: string; behind?: string; top?: string; extra?: string }
const glasses = '<g fill="none"><circle cx="37" cy="51" r="9"/><circle cx="63" cy="51" r="9"/><path d="M46 51h8"/></g>'
const short = (color: string) => `<path d="M14 48C10 6 90 6 86 48 80 30 62 26 50 27 38 26 20 30 14 48z" fill="${color}"/>`
/** The people who come for a drink. */
const LOOKS: Look[] = [
  { skin: '#f3c79c', shirt: '#ffffff', top: '<path d="M13 52c-2-10 0-18 6-24M87 52c2-10 0-18-6-24" fill="none" stroke="#9b9b9b" stroke-width="8"/>', extra: glasses },
  { skin: '#c98a5a', shirt: '#d7457f', behind: '<path d="M8 96C-4 -4 104 -4 92 96z" fill="#2a1c18"/>', top: '<path d="M14 47C10 4 90 4 86 47 78 34 62 32 44 22 38 34 26 40 14 47z" fill="#2a1c18"/>' },
  { skin: '#f0bd8d', shirt: '#7447bd', top: `<circle cx="50" cy="9" r="11" fill="#c9c4c4"/>${short('#c9c4c4')}` },
  { skin: '#8a5636', shirt: '#f0b429', top: short('#1f1614'), extra: '<path d="M34 65q16-10 32 0-16 5-32 0z" fill="#1f1614" stroke="none"/>' },
  { skin: '#dca577', shirt: '#2f8f7c', behind: '<path d="M8 96C-6 0 106 0 92 96z" fill="#2f8f7c"/>', top: '<path d="M14 50C10 2 90 2 86 50 78 24 22 24 14 50z" fill="#2f8f7c"/>' },
  { skin: '#f5cfa8', shirt: '#2c5fd1', top: '<path d="M12 42C14 4 86 4 88 42z" fill="#d7232b"/><path d="M50 42h50" stroke-width="8"/>' },
]

const head = (n: number) => {
  const { skin, behind = '', top = '', extra = '' } = LOOKS[n % LOOKS.length]
  return `${behind}<ellipse cx="50" cy="52" rx="36" ry="40" fill="${skin}"/>${top}
    <g fill="#1c1a1f" stroke="none"><circle cx="37" cy="51" r="4"/><circle cx="63" cy="51" r="4"/></g>${extra}<path d="M37 73q13 10 26 0" fill="none"/>`
}

/** How many different people there are. */
export const CUSTOMERS = LOOKS.length

/** Whoever is ordering. The same number is the same person on the phone and on the TV. */
export const customer = (n: number) => svg(head(n), '-4 -6 108 106')

/** The same person down to the table, for the TV. The face is in the middle, 72 wide and with its centre 66 from the top. */
export const BUST = { w: 180, h: 200, face: 66 }
export function bust(n: number): SVGElement {
  const { skin, shirt } = LOOKS[n % LOOKS.length]
  return svg(`<path d="M-34 190C-34 118 0 108 30 104H70C100 108 134 118 134 190z" fill="${shirt}"/><path d="M34 80v26q16 16 32 0V80z" fill="${skin}"/>${head(n)}`, `-40 -14 ${BUST.w} ${BUST.h}`)
}

/** An order in the customer's words. The first line is always the drink and its milk. */
export function bubble(code: Code): HTMLElement {
  const [first, ...rest] = partsOf(decode(code))
  return el('p', { class: 'ko-bubble' }, first, ...(rest.length ? [el('br'), rest.join(' ')] : []))
}

/** A drink's name, which never breaks in the middle of a word such as "Kopi-O" or "siew dai". */
export const named = (code: Code): Node[] =>
  partsOf(decode(code)).flatMap((p, i) => [...(i ? [document.createTextNode(' ')] : []), el('span', { class: 'ko-word' }, p)])

/** The words of an order that aren't in `known` yet. */
export const newWords = (code: Code, known: ReadonlySet<string>) => wordsOf(decode(code)).filter((w) => !known.has(w.text))

export function tick(right: boolean): HTMLElement {
  const m = el('span', { class: `ko-tick ${right ? 'right' : 'wrong'}`, role: 'img', 'aria-label': right ? 'Right' : 'Wrong' })
  m.append(svg(`<path d="${right ? 'M24 53 43 71 77 31' : 'M30 30 70 70M70 30 30 70'}" fill="none" stroke="#fff" stroke-width="15"/>`))
  return m
}

/** One drink in a list of results: what it was, and what it should have been. */
export function madeRow(made: Code, wanted: Code): HTMLElement {
  const right = made === wanted
  return el('div', { class: 'ko-made' }, tick(right),
    el('p', {}, el('b', {}, ...named(wanted)), ...(right ? [] : [el('span', {}, `You made ${nameOf(decode(made))}`)])))
}
