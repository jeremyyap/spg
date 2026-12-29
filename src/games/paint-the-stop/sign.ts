import './stop.css'
import { el } from '../../shared/dom'
import { LINE_COLORS, type Line } from './lines'
import { lineOf } from './stations'

/** Half the gap between two stripes, in hundredths of the sign's width. */
const GAP = 0.7

/** Stripes in the order they were painted. */
export function stripes(lines: readonly Line[]): string {
  const n = lines.length
  const parts = lines.flatMap((l, i) => {
    const from = (100 * i) / n + (i ? GAP : 0)
    const to = (100 * (i + 1)) / n - (i < n - 1 ? GAP : 0)
    const stripe = `${LINE_COLORS[l].color} ${from}% ${to}%`
    return i < n - 1 ? [stripe, `#fff8e9 ${to}% ${to + 2 * GAP}%`] : [stripe]
  })
  return `linear-gradient(100deg, ${parts.join(', ')})`
}

export function paintSign(sign: HTMLElement, lines: readonly Line[]) {
  sign.classList.toggle('painted', !!lines.length)
  sign.style.background = lines.length ? stripes(lines) : ''
}

/** The oval with a stop's name, painted or still blank. */
export function sign(name: string, lines: readonly Line[] = []): HTMLElement {
  const s = el('div', { class: 'stop', style: `--n:${Math.max(1, name.length)}` }, el('span', {}, name))
  paintSign(s, lines)
  return s
}

/** The stop's codes in their own colours, which is also how the right answer is shown. */
export const codes = (list: readonly string[]) =>
  el('div', { class: 'codes' }, ...list.map((c) => {
    const { color, ink } = LINE_COLORS[lineOf(c)]
    return el('i', { style: `background:${color};color:${ink}` }, c)
  }))

export const worth = (points: number) => el('b', points ? {} : { class: 'nothing' }, points ? `+${points}` : '0')

/** A green O for exactly right, or a red X. The pale outline keeps it clear of whatever is behind it. */
export function mark(right: boolean): HTMLElement {
  const m = el('span', { class: 'mark', role: 'img', 'aria-label': right ? 'Right' : 'Wrong' })
  const shape = right ? '<circle cx="20" cy="20" r="13.5"/>' : '<path d="M8 8 32 32M32 8 8 32"/>'
  m.innerHTML = `<svg viewBox="0 0 40 40" fill="none"><g stroke="#fff8e9" stroke-width="11">${shape}</g><g stroke="${right ? '#0b8f3c' : '#d7232b'}" stroke-width="6.5">${shape}</g></svg>`
  return m
}
