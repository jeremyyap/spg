import { el } from '../../shared/dom'
import type { Move } from './rules'

export const WORDS: Record<Move, string> = {
  away: 'Forward', towards: 'Back', left: 'Left', right: 'Right', lift: 'Lift!',
}

// ---- Pictures: the player's phone, lying flat in two hands, seen from behind it ----

const INK = '#1c1a1f'
const HAND = `<path d="M4 20c0-9 8-13 16-13h14c9 0 9 12 0 12H24c12 0 20 0 20 7s-6 7-10 7c6 0 8 3 8 6s-3 6-9 6c4 1 5 3 5 6 0 4-4 6-9 6H18C8 57 4 50 4 42z" fill="#ffe2c4" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>`

const phone = (y = 0) => `<g transform="translate(0 ${y})">
  <path d="M42 54H118L132 88H28Z" fill="${INK}" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/>
  <path d="M48 58H112L122 84H38Z" fill="var(--c)"/>
  <g transform="translate(6 51) scale(.66)">${HAND}</g>
  <g transform="translate(154 51) scale(-.66 .66)">${HAND}</g></g>`

/** It points down, unless `turn` says otherwise. */
const head = (x: number, y: number, size: number, turn = 0) =>
  `<path d="M-19 0L0 24L19 0Z" transform="translate(${x} ${y}) rotate(${turn}) scale(${size})"/>`
const line = (d: string) => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="13"/>`
/** A line around an arrow in the colour of the card, to set it apart from the phone. */
const rim = (d: string, tip = '') =>
  `<g stroke="var(--paper)"><path d="${d}" fill="none" stroke-width="21"/><g fill="var(--paper)" stroke-width="8">${tip}</g></g>`
const arrow = (d: string, tip: string) => rim(d, tip) + line(d) + `<g fill="currentColor">${tip}</g>`

const PICTURES: Record<Move, string> = {
  // Up in front of the phone, over the top and down behind it.
  away: arrow('M62 60V34C62 4 100 4 100 28', head(100, 26, 1)) + phone() + rim('M62 106V34') + line('M62 106V30'),
  // Up from behind it, over the top and down in front.
  towards: line('M62 66V34') + phone() + rim('M100 34V82', head(100, 80, 1.12)) + line('M62 34C62 4 100 4 100 34V82')
    + `<g fill="currentColor">${head(100, 80, 1.12)}</g>`,
  left: phone() + arrow('M120 62C120 -4 42 -4 42 40', head(42, 38, 1.1)),
  right: phone() + arrow('M40 62C40 -4 118 -4 118 40', head(118, 38, 1.1)),
  // One for each hand. No flip has two.
  lift: phone(12) + [24, 136].map((x) => line(`M${x} 57V28`) + `<g fill="currentColor">${head(x, 30, 1.05, 180)}</g>`).join(''),
}

/** What to do with this side: a picture of the move, and a word. */
export function cue(move: Move): HTMLElement {
  const card = el('div', { class: `cue ${move}` })
  card.innerHTML = `<svg viewBox="0 0 160 110" aria-hidden="true">${PICTURES[move]}</svg>`
  card.append(el('b', {}, WORDS[move]))
  return card
}
