import './art.css'
import { ingredient, type Action, type IngredientId } from './ingredients'

const INK = '#1c1a1f'
const leaf = (d: string, fill = '#4fa53d') => `<path d="${d}" fill="${fill}"/>`

/** Flat pictures of each ingredient before it is prepared, on a 100 by 100 grid. */
export const ART: Record<IngredientId, string> = {
  carrot: `<g transform="rotate(38 50 50)">${leaf('M44 26C30 16 32 4 38 3c4 5 6 9 8 14 0-7 2-13 5-15 4 4 4 9 3 15 3-5 7-8 12-8 1 7-3 14-11 17z')}
    <path d="M36 30c0-7 28-7 28 0 0 22-7 50-14 64-7-14-14-42-14-64z" fill="#f0701c"/><path d="M38 44h9M53 56h8M42 68h7" fill="none"/></g>`,
  radish: `<g transform="rotate(38 50 50)">${leaf('M42 24C28 18 26 6 32 3c6 3 9 8 11 13 0-7 3-12 7-14 4 3 6 8 5 14 3-5 8-8 13-7 0 8-5 14-13 15z')}
    <path d="M32 30c0-9 36-9 36 0 1 20 1 40-5 54-3 6-6 9-13 12-7-3-10-6-13-12-6-14-6-34-5-54z" fill="#fffdf4"/><path d="M33 30c0-8 34-8 34 0 0 6-34 6-34 0z" fill="#c5e0a0" stroke="none"/><path d="M35 50h8M56 62h8M39 74h7" fill="none"/></g>`,
  greenRadish: `<g transform="rotate(38 50 50)">${leaf('M42 24C28 18 26 6 32 3c6 3 9 8 11 13 0-7 3-12 7-14 4 3 6 8 5 14 3-5 8-8 13-7 0 8-5 14-13 15z', '#2f7d34')}
    <path d="M32 30c0-9 36-9 36 0 1 20 1 40-5 54-3 6-6 9-13 12-7-3-10-6-13-12-6-14-6-34-5-54z" fill="#9fce7c"/><path d="M36 74c3 9 6 15 14 19 8-4 11-10 14-19z" fill="#fffdf4" stroke="none"/><path d="M32 30c0-9 36-9 36 0 1 20 1 40-5 54-3 6-6 9-13 12-7-3-10-6-13-12-6-14-6-34-5-54z" fill="none"/><path d="M35 44h8M56 56h8" fill="none"/></g>`,
  cucumber: `<g transform="rotate(45 50 50)"><rect x="33" y="4" width="34" height="92" rx="17" fill="#5fae3c"/>
    <path d="M44 14v60M56 24v62" stroke="#a9d877" stroke-width="4" stroke-dasharray="14 9" fill="none"/></g>`,
  peanuts: `<path d="M20 40c-6-16 10-28 23-20 8 5 10 11 19 13 17 3 26 18 18 32-8 13-25 14-35 3-6-7-8-10-14-13-6-4-9-9-11-15z" fill="#d9a35f"/>
    <path d="M30 34l8 8M42 30l6 8M52 52l9 9M64 46l7 9M50 64l6 6" fill="none"/>`,
  plum: `<path d="M40 5h20v16c0 7 12 10 12 24v42c0 5-3 8-8 8H36c-5 0-8-3-8-8V45c0-14 12-17 12-24z" fill="#b5411f"/><rect x="38" y="4" width="24" height="12" rx="2" fill="#fff8e9"/>
    <rect x="28" y="50" width="44" height="28" fill="#fff8e9"/><circle cx="50" cy="64" r="9" fill="#c23a6b"/><path d="M50 55c1-4 4-6 8-6" fill="none"/>`,
  oil: `<path d="M42 5h16v18c0 6 16 10 16 26v38c0 5-3 8-8 8H34c-5 0-8-3-8-8V49c0-16 16-20 16-26z" fill="#fff8e9"/><path d="M27 50h46v37c0 4-3 7-7 7H34c-4 0-7-3-7-7z" fill="#f5c92c" stroke="none"/>
    <path d="M42 5h16v18c0 6 16 10 16 26v38c0 5-3 8-8 8H34c-5 0-8-3-8-8V49c0-16 16-20 16-26z" fill="none"/><rect x="40" y="4" width="20" height="11" rx="2" fill="#d7232b"/><path d="M37 60v18" stroke="#fff3b8" stroke-width="5"/>`,
  fish: `<path d="M8 62C14 34 40 22 70 26c14 2 22 10 22 20 0 16-22 32-52 32C22 78 6 74 8 62z" fill="#ff7f5c"/>
    <path d="M22 70c-3-12 4-26 14-34M40 74c-4-14 4-32 16-44M59 72c-3-12 4-28 16-40" stroke="#ffd2bf" stroke-width="5" fill="none"/>`,
  lime: `<circle cx="50" cy="52" r="40" fill="#5f9e2f"/><circle cx="50" cy="52" r="32" fill="#eef6c4" stroke="none"/>
    ${[0, 60, 120, 180, 240, 300].map((a) => `<path d="M50 47L38 27c7-5 17-5 24 0z" transform="rotate(${a} 50 52)" fill="#b4d84a" stroke="none"/>`).join('')}`,
  crackers: `<path d="M18 16l8 5 8-5 8 5 8-5 8 5 8-5 8 5 8-5v72l-8-5-8 5-8-5-8 5-8-5-8 5-8-5-8 5z" fill="#d7232b"/>
    ${[[34, 40], [54, 36], [44, 54], [64, 54], [36, 68], [56, 70]].map(([x, y]) => `<rect x="${x - 8}" y="${y - 6}" width="16" height="12" rx="4" fill="#f6c04d" transform="rotate(${x * 7} ${x} ${y})"/>`).join('')}`,
  pomelo: `<path d="M50 8c12 0 14 10 24 20 12 12 18 22 16 36-3 18-20 30-40 30S13 82 10 64c-2-14 4-24 16-36C36 18 38 8 50 8z" fill="#cddc5b"/>${leaf('M50 12c4-10 16-12 24-8-4 9-14 13-24 8z')}
    <path d="M30 56h.1M42 72h.1M60 60h.1M70 74h.1M50 40h.1" stroke-width="5" fill="none"/>`,
  // Whole, because the lime is the one that is cut in half.
  grapefruit: `<circle cx="50" cy="52" r="41" fill="#f79b3c"/><path d="M64 20c22 14 26 42 10 60-10 10-24 13-36 9 28-6 42-36 26-69z" fill="#ee6b4d" stroke="none"/><circle cx="50" cy="52" r="41" fill="none"/>
    <path d="M28 44h.1M38 62h.1M26 64h.1M46 80h.1M52 42h.1M60 62h.1M38 30h.1" stroke-width="4" fill="none"/><path d="M50 17l5-7 3 6 8-1-5 6 4 6-8-1-6 5-3-6-8 0 5-5-3-6z" fill="#4fa53d"/>`,
  coriander: `<path d="M50 96C50 74 48 60 50 44M50 70C40 62 32 56 26 50M50 66c10-6 18-12 24-18" fill="none" stroke="#2f7a33" stroke-width="5"/>
    ${[[50, 27], [24, 44], [77, 42]].map(([x, y]) => {
      const lobes = [[0, 0], [0, -11], [-11, -2], [11, -2], [-6, 9], [6, 9]].map(([a, b]) => `<circle cx="${x + a}" cy="${y + b}" r="9"/>`).join('')
      return `<g fill="#3f9a42">${lobes}<g stroke="none">${lobes}</g></g>`
    }).join('')}`,
  spice: `<path d="M16 12h68l-6 78c0 3-3 5-6 5H28c-3 0-6-2-6-5z" fill="#d7232b"/><path d="M16 12h68l-2 16H18z" fill="#fff8e9"/>
    <path d="M50 36l5 11 12-2-7 10 7 10-12-2-5 11-5-11-12 2 7-10-7-10 12 2z" fill="#8a4b22"/><circle cx="50" cy="55" r="4" fill="#e0b173"/>`,
  pepper: `<path d="M32 34h36l6 52c0 5-3 8-8 8H34c-5 0-8-3-8-8z" fill="#fffdf4"/><path d="M29 60h42l3 26c0 5-3 8-8 8H34c-5 0-8-3-8-8z" fill="#4a423c"/>
    <path d="M32 34c0-36 36-36 36 0z" fill="#a9b4b8"/><path d="M43 20h.1M50 16h.1M57 20h.1M47 26h.1M54 26h.1" stroke-width="4" fill="none"/>`,
  ginger: `<path d="M8 58h84c-2 22-18 34-42 34S10 80 8 58z" fill="#fff8e9"/>
    ${['M14 56c4-22 20-30 34-26', 'M24 56c2-20 22-34 44-28', 'M86 56c-2-22-22-34-44-26', 'M76 56c0-16-18-28-36-20', 'M36 56c4-14 18-18 30-12', 'M64 56c-4-12-14-14-22-10'].map((d, i) => `<path d="${d}" fill="none" stroke-width="12"/><path d="${d}" fill="none" stroke="${i % 2 ? '#f0627c' : '#e23a5a'}" stroke-width="7"/>`).join('')}
    <path d="M8 58h84" fill="none"/>`,
  sesame: `<path d="M8 50h84c0 26-18 42-42 42S8 76 8 50z" fill="#2e6fae"/><path d="M12 50C20 30 36 22 50 22s30 8 38 28z" fill="#ffeec0"/>
    <path d="M30 42l4-3M44 34l5 1M60 32l3 4M70 42l5 1M50 44l4-3M38 46h.1M62 45h.1" fill="none" stroke="#b98f3e" stroke-width="4"/>`,
}

export const svg = (body: string, box = '0 0 100 100') => {
  const holder = document.createElement('div')
  holder.innerHTML = `<svg viewBox="${box}" aria-hidden="true" stroke="${INK}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">${body}</svg>`
  return holder.firstElementChild as SVGElement
}

export const picture = (id: IngredientId) => svg(ART[id])

// ---- How to do each action ----
// Three signs only: a dot for a fingertip, a phone, and red arrows for the way
// they go. Drawn on a 160 by 160 grid.

const RED = '#d7232b'
const SAUCE = '#b5411f'
const head = (x: number, y: number, turn: number) => `<path d="M-11-11L0 0L-11 11" transform="translate(${x} ${y}) rotate(${turn})"/>`
/** A red line with a white edge, so that it shows on any ingredient. */
const arrow = (line: string, ...heads: string[]) =>
  [['#fff', 17], [RED, 8]].map(([color, width]) => `<g fill="none" stroke="${color}" stroke-width="${width}"><path d="${line}"/>${heads.join('')}</g>`).join('')
const ACROSS = arrow('M42 142H118', head(118, 142, 0), head(42, 142, 180))
const UP_DOWN = arrow('M138 42V118', head(138, 118, 90), head(138, 42, -90))

const dot = (x: number, y: number, name = 'dot') =>
  `<g class="${name}"><circle cx="${x}" cy="${y}" r="20" fill="${INK}" fill-opacity=".22" stroke="none"/><circle cx="${x}" cy="${y}" r="12.5" fill="${INK}" stroke="#fff" stroke-width="4"/></g>`
/** A phone standing up, with its middle at x, y. */
const phone = (x: number, y: number) =>
  `<g class="phone"><rect x="${x - 29}" y="${y - 49}" width="58" height="98" rx="11" fill="${INK}"/><rect x="${x - 23}" y="${y - 41}" width="46" height="82" rx="4" fill="#fff" stroke="none"/></g>`

/** Two fingertips on a slant, the way a thumb and finger land. */
const pinch = (apart: boolean) => {
  const [line, end, turn] = apart ? ['M26 0H58', 58, 0] : ['M62 0H28', 28, 180]
  const half = arrow(line, head(+end, 0, +turn)) + dot(0, 0)
  return `<g transform="translate(80 80) rotate(-45)">${half}<g transform="rotate(180)">${half}</g></g>`
}

/** What the moves look like with motion, where the phone itself is the tool. */
const MOVES: Partial<Record<Action, string>> = {
  grate: phone(80, 70) + ACROSS,
  pound: phone(72, 80) + UP_DOWN,
  // The phone tips to the left, which is easiest in a right hand. Either side counts.
  pour: `<g class="stream"><path d="M58 104V146" fill="none" stroke-width="15"/><path d="M58 104V148" fill="none" stroke="${SAUCE}" stroke-width="9"/></g><path d="M36 140H80Q78 158 58 158T36 140z" fill="#fff8e9"/>` +
    phone(98, 66) + arrow('M74 9A62 62 0 0 0 36 52', head(36, 52, 98)),
}
const TOUCHES: Record<Action, string> = {
  grate: arrow('M36 80H124', head(124, 80, 0), head(36, 80, 180)) + dot(80, 80),
  pound: arrow('M80 36V124', head(80, 124, 90), head(80, 36, -90)) + dot(80, 80),
  pour: dot(80, 80) + `<circle class="filling" cx="80" cy="80" r="30" fill="none" stroke="${RED}" stroke-width="8" pathLength="100" stroke-dasharray="100" transform="rotate(-90 80 80)"/>`,
  slice: arrow('M24 80H136', head(136, 80, 0)) + dot(24, 80),
  squeeze: pinch(false),
  open: pinch(true),
  peel: arrow('M52 27A60 60 0 1 0 104 25', head(104, 25, 198)) + dot(80, 20),
  chop: `<circle class="ripple" cx="80" cy="80" r="34" fill="none" stroke="${RED}" stroke-width="7"/>` + dot(80, 80),
}

/** A small moving picture of an action. */
export function guide(action: Action, canMove: boolean): HTMLElement {
  const move = canMove ? MOVES[action] : undefined
  const root = document.createElement('div')
  root.className = `guide ${move ? 'moves' : 'touches'} ${action}`
  root.append(svg(move ?? TOUCHES[action], '-10 -10 180 180'))
  return root
}

/** An ingredient, large, with the guide to its action in a corner and whatever else goes around it. */
export function lesson(id: IngredientId, corner: HTMLElement, food: SVGElement = picture(id), ...more: HTMLElement[]): HTMLElement {
  const root = document.createElement('div')
  root.className = 'lesson'
  root.setAttribute('role', 'img')
  root.setAttribute('aria-label', ingredient(id).name)
  root.append(food, corner, ...more)
  return root
}

/** The same signs on their own, for the tutorial. */
export const tapDot = () => svg(dot(80, 80), '0 0 160 160')
export const shakingPhone = () => svg(phone(72, 80) + UP_DOWN, '0 0 160 160')

export const WORDS: Record<Action, string> = {
  grate: 'Grate', pound: 'Pound', pour: 'Pour', slice: 'Slice',
  squeeze: 'Squeeze', open: 'Pull open', peel: 'Peel', chop: 'Chop',
}
