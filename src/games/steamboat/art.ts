import { svg } from '../lo-hei/art'
import type { FoodId } from './foods'
import type { Move } from './moves'

const RED = '#d7232b'
const specks = (at: number[][], color: string, r = 2.6) => at.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}" stroke="none"/>`).join('')

/** Flat pictures of the food, on a 100 by 100 grid. */
const ART: Record<FoodId, string> = {
  prawn: `<path d="M22 74C2 44 24 12 58 14c20 1 32 14 34 30-12-6-24-6-32 0-8 6-8 14-14 22-6 7-14 10-24 8z" fill="#f47c4c"/>
    <path d="M22 74c-8 2-14 8-15 16 8 0 13-2 17-6 2 5 6 8 12 9 2-8-2-16-14-19z" fill="#dd5326"/>
    <path d="M24 50l20 6M30 30l18 14M50 16l6 22M72 18l-4 18" fill="none" stroke="#ffd9c4" stroke-width="5"/><circle cx="82" cy="33" r="3.4" fill="#1c1a1f" stroke="none"/>`,
  fishball: `<circle cx="50" cy="52" r="38" fill="#fffaf0"/><path d="M24 66c10 18 36 22 52 4" fill="none" stroke="#d8ccb2" stroke-width="5"/><ellipse cx="37" cy="36" rx="9" ry="6" fill="#fff" stroke="none"/>`,
  tofu: `<path d="M12 38L48 20l40 14-36 20z" fill="#fffbe9"/><path d="M12 38l40 16v32L12 68z" fill="#fbeec6"/><path d="M52 54l36-20v32L52 86z" fill="#eddba6"/>`,
  mushroom: `<path d="M38 50h24l-4 36c-1 7-15 7-16 0z" fill="#f3e6cd"/><path d="M8 54C8 22 28 10 50 10s42 12 42 44c-20 8-64 8-84 0z" fill="#8a5a37"/>
    <path d="M36 22l28 24M64 22L36 46" fill="none" stroke="#f3e6cd" stroke-width="7"/>`,
  corn: `<rect x="8" y="24" width="84" height="52" rx="18" fill="#f8c62e"/><path d="M25 25v50M42 24v52M59 24v52M76 25v50M9 41h82M9 58h82" fill="none" stroke="#c98a10"/>`,
  cabbage: `<path d="M44 92C10 78 4 50 20 34 20 14 38 6 50 10c14-6 32 4 30 24 16 18 8 46-24 58z" fill="#a4cf60"/><path d="M50 90V34M50 72L30 54M50 72l20-18M50 52L38 38M50 52l12-14" fill="none" stroke="#f4fadf" stroke-width="6"/>`,
  crabstick: `<g transform="rotate(-24 50 50)"><rect x="6" y="32" width="88" height="36" rx="12" fill="#fff"/><path d="M18 32h64c7 0 12 5 12 12v5H6v-5c0-7 5-12 12-12z" fill="#e8402f"/><path d="M12 59h76" fill="none" stroke="#e3d8d2"/></g>`,
  dumpling: `<path d="M6 66C8 34 30 18 50 18s42 16 44 48c-20 16-68 16-88 0z" fill="#fbeccb"/><path d="M24 34l8 16M38 24l4 18M54 22l-1 19M69 27l-6 17M81 38l-9 14" fill="none" stroke="#b9945a" stroke-width="4"/>`,
  beef: `<path d="M10 40c4-20 24-14 34-22s34-6 40 10-2 22 4 34-12 26-28 20-20 10-34 2-20-26-16-44z" fill="#b8423c"/><path d="M22 44c12-12 22 0 32-10s14-4 20-8M24 66c14-14 26 2 38-10 6-6 12-4 18-4" fill="none" stroke="#f7d3c6" stroke-width="6"/>`,
  egg: `<ellipse cx="50" cy="52" rx="42" ry="35" fill="#fffdf6"/><circle cx="50" cy="53" r="19" fill="#f6a723"/><ellipse cx="43" cy="46" rx="5" ry="3.4" fill="#ffdc86" stroke="none"/>`,
  noodles: `<ellipse cx="50" cy="54" rx="42" ry="34" fill="#f2cf6b"/><path d="M14 50c10-22 42-26 58-10M18 66c4-24 46-32 60-8M30 78c-8-22 34-36 42-14M44 84c-12-14 14-28 22-12M26 36c18 6 20 34 40 44" fill="none" stroke="#b8862a"/>`,
  lotus: `<circle cx="50" cy="52" r="41" fill="#f3dcc0"/>${[0, 60, 120, 180, 240, 300].map((a) => `<ellipse cx="50" cy="27" rx="7.5" ry="10" transform="rotate(${a} 50 52)" fill="#a87a5a"/>`).join('')}<circle cx="50" cy="52" r="5" fill="#a87a5a"/>`,
  luncheon: `<path d="M10 38c0-8 5-13 13-13h54c8 0 13 5 13 13v30c0 8-5 13-13 13H23c-8 0-13-5-13-13z" fill="#d9777a"/><rect x="10" y="20" width="80" height="48" rx="14" fill="#f5a3a0"/>${specks([[26, 34], [44, 44], [62, 32], [76, 50], [32, 56], [56, 58]], '#fbd3cd', 3.4)}`,
  taupok: `<path d="M14 36c8-8 20-15 36-19 14 2 28 7 37 15l-37 21z" fill="#e9ae52"/><path d="M14 36l36 17c2 10 2 22 0 34-14-3-27-9-36-17-3-12-3-23 0-34z" fill="#cf8a34"/><path d="M87 32L50 53c2 10 2 22 0 34 15-4 28-10 37-19 3-12 3-24 0-36z" fill="#b87326"/><path d="M36 32l14-6M54 38l14-6" fill="none" stroke="#f8d596" stroke-width="5"/>${specks([[24, 52], [36, 66], [28, 68], [64, 64], [76, 50]], '#8f551a', 3)}`,
  meatball: `<circle cx="50" cy="52" r="38" fill="#9a5b35"/><path d="M24 66c10 18 36 22 52 4" fill="none" stroke="#6d3c1f" stroke-width="5"/>${specks([[34, 40], [52, 30], [66, 46], [46, 54], [30, 58], [60, 66]], '#c98a5c')}`,
  cuttlefish: `<circle cx="50" cy="52" r="38" fill="#f6efe2"/><path d="M24 66c10 18 36 22 52 4" fill="none" stroke="#cbbca3" stroke-width="5"/>${specks([[34, 36], [54, 28], [68, 44], [48, 48], [28, 54], [58, 62], [40, 66], [74, 58]], '#4a3a55', 3.6)}`,
}
export const picture = (id: FoodId) => svg(ART[id])

const phone = (x: number, y: number, turn = 0) =>
  `<g transform="rotate(${turn} ${x} ${y})"><rect x="${x - 27}" y="${y - 46}" width="54" height="92" rx="10" fill="#1c1a1f"/><rect x="${x - 21}" y="${y - 38}" width="42" height="76" rx="4" fill="#fff" stroke="none"/></g>`
const head = (x: number, y: number, turn: number) => `<path d="M-13-13L0 0L-13 13" transform="translate(${x} ${y}) rotate(${turn})"/>`
/** Red with a white edge, so that it shows on anything. */
const arrow = (line: string, ...heads: string[]) =>
  [['#fff', 19], [RED, 9]].map(([c, w]) => `<g fill="none" stroke="${c}" stroke-width="${w}"><path d="${line}"/>${heads.join('')}</g>`).join('')
const dot = (x: number, y: number, r = 14) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#1c1a1f" stroke="#fff" stroke-width="4"/>`

const SIGNS: Record<Move, { move: string; touch?: string }> = {
  turn: { move: arrow('M26 80H136', head(136, 80, 0)) + dot(30, 80) },
  soup: { move: phone(98, 70, -50) + arrow('M66 18A66 66 0 0 0 28 66', head(28, 66, 98)) + '<path d="M50 112v34" stroke="#e39a2c" stroke-width="12" fill="none"/>', touch: dot(80, 80, 20) + `<circle cx="80" cy="80" r="42" fill="none" stroke="${RED}" stroke-width="9"/>` },
  stir: { move: arrow('M52 30A58 58 0 1 0 106 28', head(106, 28, 200)) + dot(80, 22) },
  boil: { move: dot(80, 96, 22) + `<g fill="none" stroke="${RED}" stroke-width="9"><path d="M80 52V26M44 66L26 46M116 66l18-20"/></g>` },
  photo: { move: `<path d="M22 50h26l10-18h44l10 18h26v78H22z" fill="#1c1a1f"/><circle cx="80" cy="86" r="28" fill="#fff"/><circle cx="80" cy="86" r="17" fill="#2c5fd1"/>` },
  yamseng: { move: phone(66, 92) + arrow('M124 132V28', head(124, 28, -90)), touch: arrow('M80 130V34', head(80, 34, -90)) + dot(80, 126) },
}
/** A sign for a move, for a phone that feels motion or one that doesn't. */
export const sign = (move: Move, canMove = true) => svg((!canMove && SIGNS[move].touch) || SIGNS[move].move, '0 0 160 160')
/** What to do, in words. */
export const how = (move: Move, canMove: boolean, said: string) =>
  canMove ? said : { soup: 'Press and hold', yamseng: 'Swipe up', photo: 'Hands off the screen' }[move as string] ?? said
