import { el } from '../../shared/dom'
import type { Move } from './rules'

export const WORDS: Record<Move, string> = {
  away: 'Forward', towards: 'Back', left: 'Left', right: 'Right', lift: 'Lift!',
}

const INK = '#1c1a1f'

// ---- Arrows that go round the meat. It is 100 wide, and its middle is at 0 0. ----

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
    const w = (5 + 13 * (gone / all)) / 2
    const [nx, ny] = [(-(b[1] - a[1]) / long) * w, ((b[0] - a[0]) / long) * w]
    return [[x + nx, y + ny], [x - nx, y - ny]]
  })
  const edge = [...sides.map((s) => s[0]), ...sides.map((s) => s[1]).reverse()].map((p) => p.map((n) => n.toFixed(1)).join(' '))
  const [x, y] = points.at(-1)!
  const shape = `<path d="M${edge.join('L')}Z"/><path d="M-26 -1H26L0 31Z" transform="translate(${x} ${y})"/>`
  return paint(shape)
}

/** Cream with a dark rim, which stands out from raw meat, cooked meat and coals alike. */
const paint = (shape: string) =>
  `<g fill="${INK}" stroke="${INK}" stroke-width="9" stroke-linejoin="round">${shape}</g><g fill="#fff8e9">${shape}</g>`

const up = (x: number) => `<path d="M${x - 8} 20V-30h16V20Z"/><path d="M${x - 24} -28h48L${x} -60Z"/>`

const PICTURES: Record<Move, string> = {
  // Up in front of the meat, over the top and down behind it.
  away: arrow(way([-24, 64], [26, -60], -92)),
  // Up from behind it, over the top and down in front.
  towards: arrow(way([-24, -36], [26, 22], -86)),
  left: arrow(way([60, 6], [-60, -22], -84)),
  right: arrow(way([-60, 6], [60, -22], -84)),
  // One for each hand. No flip has two.
  lift: paint(up(-72) + up(72)),
}

/** The way to move, to go over the meat. */
export function arrows(move: Move): SVGSVGElement {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  svg.setAttribute('viewBox', '-50 -50 100 100')
  svg.setAttribute('aria-hidden', 'true')
  svg.innerHTML = PICTURES[move]
  return svg
}

/** The word for it, to go under the grill. */
export const cue = (move: Move) => el('div', { class: `cue ${move}` }, el('b', {}, WORDS[move]))
