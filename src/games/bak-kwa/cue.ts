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

type Point = [number, number]

/** An arrow's way: straight up from the tail, over the top, and straight down to the head. */
function way(tail: Point, head: Point, top: number): Point[] {
  const [x0, x1] = [tail[0], head[0]]
  const turn = top + Math.abs(x1 - x0) / 2
  const bend = Array.from({ length: 25 }, (_, i): Point => {
    const a = Math.PI * (1 - i / 24)
    return [(x0 + x1) / 2 + (Math.cos(a) * (x1 - x0)) / 2, turn - Math.sin(a) * (turn - top)]
  })
  return [tail, ...bend, head]
}

/** An arrow with a thin tail and a big head, so that a glance shows which end is which. */
function arrow(points: Point[]) {
  const far = points.map((p, i) => (i ? Math.hypot(p[0] - points[i - 1][0], p[1] - points[i - 1][1]) : 0))
  const all = far.reduce((a, b) => a + b, 0)
  let gone = 0
  const sides = points.map(([x, y], i) => {
    gone += far[i]
    const [a, b] = [points[Math.max(0, i - 1)], points[Math.min(points.length - 1, i + 1)]]
    const long = Math.hypot(b[0] - a[0], b[1] - a[1])
    const w = (4 + 12 * (gone / all)) / 2
    const [nx, ny] = [(-(b[1] - a[1]) / long) * w, ((b[0] - a[0]) / long) * w]
    return [[x + nx, y + ny], [x - nx, y - ny]]
  })
  const edge = [...sides.map((s) => s[0]), ...sides.map((s) => s[1]).reverse()].map((p) => p.map((n) => n.toFixed(1)).join(' '))
  const [x, y] = points.at(-1)!
  const shape = `<path d="M${edge.join('L')}Z"/><path d="M-25 -1H25L0 30Z" transform="translate(${x} ${y})"/>`
  // A rim in the colour of the card sets it apart from the phone.
  return `<g fill="var(--paper)" stroke="var(--paper)" stroke-width="8">${shape}</g><g fill="currentColor">${shape}</g>`
}

/** Only the part inside `box`, to draw the front half of an arrow over the phone. */
const part = (name: string, box: string, body: string) =>
  `<clipPath id="${name}"><path d="${box}"/></clipPath><g clip-path="url(#${name})">${body}</g>`

const FORWARD = arrow(way([54, 108], [108, 26], 9))
const BACK = arrow(way([54, 58], [106, 72], 5))
const up = (x: number) => `<g fill="currentColor"><path d="M${x - 7} 58V28h14V58Z"/><path d="M${x - 21} 30h42L${x} 4Z"/></g>`

const PICTURES: Record<Move, string> = {
  // Up in front of the phone, over the top and down behind it.
  away: FORWARD + phone() + part('cue-front', 'M0 0H80V120H0Z', FORWARD),
  // Up from behind it, over the top and down in front.
  towards: BACK + phone() + part('cue-near', 'M80 -10H170V130H0V64H80Z', BACK),
  left: phone() + arrow(way([124, 62], [38, 36], 5)),
  right: phone() + arrow(way([36, 62], [122, 36], 5)),
  // One for each hand. No flip has two.
  lift: phone(12) + up(24) + up(136),
}

/** What to do with this side: a picture of the move, and a word. */
export function cue(move: Move): HTMLElement {
  const card = el('div', { class: `cue ${move}` })
  card.innerHTML = `<svg viewBox="0 0 160 110" aria-hidden="true">${PICTURES[move]}</svg>`
  card.append(el('b', {}, WORDS[move]))
  return card
}
