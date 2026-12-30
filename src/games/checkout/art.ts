import { svg } from '../../shared/svg'
import type { Extra, Product } from './products'
import { BUNCH, leafOutline, VEGETABLES } from './vegetables'

type C = CanvasRenderingContext2D
const FONT = "'Archivo Variable', sans-serif"

/** Words in the middle of a space, one per line, as big as they fit. */
function words(c: C, text: string, x: number, y: number, w: number, h: number) {
  const lines = text.split(' ')
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  let size = h / lines.length
  c.font = `900 ${size}px ${FONT}`
  size *= Math.min(1, w / Math.max(...lines.map((l) => c.measureText(l).width)))
  c.font = `900 ${size}px ${FONT}`
  lines.forEach((l, i) => c.fillText(l, x, y + (i - (lines.length - 1) / 2) * size * 0.95))
}

/** The front and the back of a packet. `w` and `h` are in the picture's own pixels. */
export function paintFront(c: C, w: number, h: number, p: Product) {
  c.fillStyle = p.color
  c.fillRect(0, 0, w, h)
  c.fillStyle = p.second
  c.beginPath()
  c.ellipse(w / 2, h * 1.02, w * 0.62, h * 0.34, 0, 0, 7)
  c.fill()
  c.fillRect(0, 0, w, h * 0.07)
  c.fillStyle = p.ink
  words(c, p.name, w / 2, h * 0.38, w * 0.86, h * 0.46)
}

/** The other sides: a stripe, or a table of what is in it, which isn't a barcode. */
export function paintSide(c: C, w: number, h: number, p: Product, table: boolean) {
  c.fillStyle = p.color
  c.fillRect(0, 0, w, h)
  c.fillStyle = p.second
  c.fillRect(0, 0, w, h * 0.07)
  c.fillRect(0, h * 0.86, w, h * 0.14)
  if (!table) return
  const [x, y, tw, th] = [w * 0.2, h * 0.2, w * 0.6, h * 0.54]
  c.fillStyle = '#ffffff'
  c.fillRect(x, y, tw, th)
  c.fillStyle = '#1c1a1f'
  for (let i = 0; i < 7; i++) {
    const ly = y + th * (0.1 + i * 0.125)
    c.fillRect(x + tw * 0.08, ly, tw * (i ? 0.3 + ((i * 7) % 4) * 0.06 : 0.7), th * (i ? 0.035 : 0.065))
    if (i) c.fillRect(x + tw * 0.76, ly, tw * 0.16, th * 0.035)
  }
}

/** A label that goes all the way round a can: its name twice, and the table once. */
export function paintWrap(c: C, w: number, h: number, p: Product) {
  c.fillStyle = p.color
  c.fillRect(0, 0, w, h)
  c.fillStyle = p.second
  c.fillRect(0, 0, w, h * 0.09)
  c.fillRect(0, h * 0.84, w, h * 0.16)
  c.fillStyle = p.ink
  for (const x of [0.25, 0.75]) words(c, p.name, w * x, h * 0.46, w * 0.3, h * 0.5)
}

/** A barcode 3 wide and 2 high. On a discount sticker it is smaller. */
export function paintCode(c: C, w: number, h: number, sticker: boolean) {
  c.fillStyle = sticker ? '#ffd91a' : '#ffffff'
  c.fillRect(0, 0, w, h)
  c.fillStyle = '#1c1a1f'
  const top = sticker ? 0.46 : 0.12
  if (sticker) {
    c.fillStyle = '#d7232b'
    words(c, '50%\u00a0OFF', w / 2, h * 0.25, w * 0.84, h * 0.36)
    c.fillStyle = '#1c1a1f'
  }
  let x = 0.1
  for (let i = 0; x < 0.89; i++) {
    const bar = 0.011 * (1 + ((i * i * 5 + i * 3) % 3))
    c.fillRect(w * x, h * top, w * bar, h * (sticker ? 0.42 : 0.6))
    x += bar + 0.012 * (1 + ((i * 7 + 2) % 2))
  }
  if (sticker) return
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.font = `700 ${h * 0.15}px ${FONT}`
  c.fillText('8 880042 881965', w / 2, h * 0.86, w * 0.8)
}

/** A vegetable for the buttons on the phone, from the same drawing as the one on the TV. */
export function vegPicture(i: number) {
  const v = VEGETABLES[i]
  const leaf = `M${leafOutline(v, 4).map(([x, y]) => `${(x * v.long * 78).toFixed(1)} ${(-y * v.long * 78).toFixed(1)}`).join('L')}Z`
  const parts = BUNCH.map(({ lean, tall }, k) => {
    const up = v.bare * 78
    const flower = v.flowers && k % 2 ? [[-4, -4], [4, -5], [0, -10]].map(([x, y]) => `<circle cx="${x}" cy="${y - up - v.long * 74}" r="4" fill="${v.flowers}" stroke-width="1.5"/>`).join('') : ''
    return `<g transform="translate(50 92) rotate(${lean}) scale(${tall})">
      <path d="M0 0V${-up - 6}" stroke-width="${v.thick * 78 + 4}"/><path d="M0 0V${-up - 6}" stroke="${v.stem}" stroke-width="${v.thick * 78}"/>
      <g transform="translate(0 ${-up})"><path d="${leaf}" fill="${v.leaf}" stroke-width="2.2"/><path d="M0 0V${-v.long * 60}" stroke="${v.vein}" stroke-width="${2 + v.thick * 16}"/></g>${flower}</g>`
  })
  return svg(parts.join(''))
}

const RED = 'stroke="#d7232b" stroke-width="8" fill="none"'
const PHONE = (x: number, y: number) => `<rect x="${x}" y="${y}" width="68" height="36" rx="6" fill="#1c1a1f"/><rect x="${x + 7}" y="${y + 5}" width="54" height="26" rx="2" fill="#fff8e9"/>`

/** How to do an extra move: a phone on its side, red arrows, and dots for fingertips. */
const SIGNS: Record<Extra, string> = {
  shake: `${PHONE(16, 32)}<path d="M10 14H90M22 3L10 14L22 25M78 3L90 14L78 25M10 86H90M22 75L10 86L22 97M78 75L90 86L78 97" ${RED}/>`,
  smooth: `<rect x="3" y="24" width="94" height="52" rx="8" fill="#1c1a1f"/><rect x="11" y="31" width="78" height="38" rx="2" fill="#fff8e9"/>
    <path d="M44 50H20M28 42L20 50L28 58M56 50H80M72 42L80 50L72 58" ${RED}/><circle cx="44" cy="50" r="6" fill="#1c1a1f"/><circle cx="56" cy="50" r="6" fill="#1c1a1f"/>`,
  raise: `${PHONE(16, 60)}<path d="M50 52V8M32 25L50 7L68 25" ${RED}/>`,
}
export const sign = (extra: Extra) => svg(SIGNS[extra])
