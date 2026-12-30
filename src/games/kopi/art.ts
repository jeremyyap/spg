import './kopi.css'
import { el } from '../../shared/dom'
import { svg } from '../../shared/svg'
import { decode, nameOf, PLAIN, wordsOf, type Code, type Row, type Word } from './drinks'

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

/** One button for every choice, in rows of three. */
export const BUTTONS: { row: Row; value: string; label: string; art: string }[] = [
  { row: 'base', value: 'kopi', label: 'Coffee', art: cup('#5a3018') },
  { row: 'base', value: 'teh', label: 'Tea', art: cup('#c9702c') },
  { row: 'ice', value: 'yes', label: 'Ice', art: '<rect x="12" y="38" width="42" height="42" rx="7" fill="#a9dcf5"/><rect x="46" y="18" width="42" height="42" rx="7" fill="#d9f2fd"/>' },
  { row: 'milk', value: 'none', label: 'No milk', art: can('#b9b9b9', no) },
  { row: 'milk', value: 'evaporated', label: 'Evaporated', art: can('#d7232b') },
  { row: 'milk', value: 'condensed', label: 'Condensed', art: can('#2c5fd1') },
  { row: 'sugar', value: 'none', label: 'No sugar', art: cubes(1, no) },
  { row: 'sugar', value: 'less', label: 'Less sweet', art: cubes(1) },
  { row: 'sugar', value: 'more', label: 'Sweeter', art: cubes(3) },
  { row: 'strength', value: 'thin', label: 'Thinner', art: mix(72) },
  { row: 'strength', value: 'normal', label: 'Normal', art: mix(46) },
  { row: 'strength', value: 'thick', label: 'Thicker', art: mix(17) },
]

/** What a word means: its button's picture and label. */
export function meaning({ row, value, text }: Word): HTMLElement {
  const b = BUTTONS.find((x) => x.row === row && x.value === value)!
  return el('li', {}, el('b', {}, text), svg(b.art), el('span', {}, b.label))
}

/** `behind` and `top` are what goes behind the face and over it. */
interface Look { skin: string; behind?: string; top?: string; extra?: string }
const glasses = '<g fill="none"><circle cx="37" cy="51" r="9"/><circle cx="63" cy="51" r="9"/><path d="M46 51h8"/></g>'
const short = (color: string) => `<path d="M14 48C10 6 90 6 86 48 80 30 62 26 50 27 38 26 20 30 14 48z" fill="${color}"/>`
const long = (color: string) => `<path d="M12 88C2 4 98 4 88 88 78 84 82 48 76 38 58 36 40 34 28 24 26 44 22 84 12 88z" fill="${color}"/>`
/** The people who come for a drink. */
const LOOKS: Look[] = [
  { skin: '#f3c79c', top: '<path d="M13 52c-2-10 0-18 6-24M87 52c2-10 0-18-6-24" fill="none" stroke="#9b9b9b" stroke-width="8"/>', extra: glasses },
  { skin: '#c98a5a', top: long('#2a1c18') },
  { skin: '#f0bd8d', top: `<circle cx="50" cy="9" r="11" fill="#c9c4c4"/>${short('#c9c4c4')}` },
  { skin: '#8a5636', top: short('#1f1614'), extra: '<path d="M34 65q16-10 32 0-16 5-32 0z" fill="#1f1614" stroke="none"/>' },
  { skin: '#dca577', behind: '<path d="M8 96C-6 0 106 0 92 96z" fill="#2f8f7c"/>' },
  { skin: '#f5cfa8', top: '<path d="M12 42C14 4 86 4 88 42z" fill="#d7232b"/><path d="M50 42h50" stroke-width="8"/>' },
]

/** Whoever is ordering. The same number is the same person on the phone and on the TV. */
export function customer(n: number): SVGElement {
  const { skin, behind = '', top = '', extra = '' } = LOOKS[n % LOOKS.length]
  return svg(`${behind}<ellipse cx="50" cy="52" rx="36" ry="40" fill="${skin}"/>${top}
    <g fill="#1c1a1f" stroke="none"><circle cx="37" cy="51" r="4"/><circle cx="63" cy="51" r="4"/></g>${extra}<path d="M37 73q13 10 26 0" fill="none"/>`, '-4 -6 108 106')
}

/** An order in the customer's words. The first line is always kopi or teh, and its milk. */
export function bubble(code: Code): HTMLElement {
  const [first, ...rest] = nameOf(decode(code)).split(' ')
  return el('p', { class: 'ko-bubble' }, first, ...(rest.length ? [el('br'), rest.join(' ')] : []))
}

/** A drink's name, which never breaks in the middle of a word such as "Kopi-O" or "siew dai". */
export function named(code: Code): Node[] {
  const { base, milk, ...rest } = decode(code)
  const parts = [nameOf({ ...PLAIN, base, milk }), ...wordsOf({ base, milk, ...rest }).filter((w) => w.row !== 'base' && w.row !== 'milk').map((w) => w.text)]
  return parts.flatMap((p, i) => [...(i ? [document.createTextNode(' ')] : []), el('span', { class: 'ko-word' }, p)])
}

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
