import { el } from '../../shared/dom'
import type { Move } from './rules'

export const WORDS: Record<Move, string> = {
  away: 'Away', towards: 'Towards you', left: 'Left', right: 'Right', lift: 'Lift!',
}

const svg = (box: string, body: string) => {
  const holder = document.createElement('div')
  holder.innerHTML = `<svg viewBox="${box}" aria-hidden="true" stroke="#1c1a1f" stroke-width="4" stroke-linejoin="round" stroke-linecap="round">${body}</svg>`
  return holder.firstElementChild as SVGElement
}

/** A phone from above, long side across, with a hand on each end. */
const phone = () => svg('0 0 160 80', '<rect x="6" y="4" width="148" height="72" rx="12" fill="#1c1a1f"/><rect x="20" y="11" width="120" height="58" fill="var(--c)" stroke="none"/>')
const hand = (side: 'l' | 'r') => {
  const h = svg('0 0 50 70', '<path d="M4 20c0-9 8-13 16-13h14c9 0 9 12 0 12H24c12 0 20 0 20 7s-6 7-10 7c6 0 8 3 8 6s-3 6-9 6c4 1 5 3 5 6 0 4-4 6-9 6H18C8 57 4 50 4 42z" fill="#ffe2c4"/>')
  h.classList.add('grip', side)
  return h
}

const ARROWS: Record<Move, string> = {
  away: 'M50 92V22M22 48L50 16l28 32',
  towards: 'M50 8v70M22 52l28 32 28-32',
  left: 'M92 50H22M48 22L16 50l32 28',
  right: 'M8 50h70M52 22l32 28-32 28',
  lift: 'M50 92V22M22 48L50 16l28 32',
}

/** What to do with this side: an arrow, a phone that shows the move, and a word. */
export function cue(move: Move): HTMLElement {
  const arrow = svg('0 0 100 100', `<path d="${ARROWS[move]}" fill="none" stroke="currentColor" stroke-width="17" stroke-linejoin="miter" stroke-linecap="butt"/>`)
  arrow.classList.add('arrow')
  return el('div', { class: `cue ${move}` },
    arrow,
    el('div', { class: 'demo' }, el('div', { class: 'slab' }, phone()), hand('l'), hand('r')),
    el('b', {}, WORDS[move]))
}
