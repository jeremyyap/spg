import './hu.css'
import { type Animal, EAST, isSuited, isWind, numberOf, RED, suitOf, type Tile } from './tiles'
import { GLYPHS } from './glyphs'

/** Anything that can be on a tile. */
export type Face = Tile | Animal
export const FACE = { w: 240, h: 320 }
/** How much of the face a design may fill, always around the middle. */
const ROOM = { w: 204, h: 280 }

const RED_INK = '#c8202b'
const GREEN = '#14733f'
const BLUE = '#1d4c9e'
const INK = '#1c1a1f'

type Ctx = CanvasRenderingContext2D
const NUMERALS = '一二三四五六七八九'
const WINDS = '東南西北'

export function nameOf(f: Face): string {
  if (typeof f === 'string') return f
  if (isSuited(f)) return `${numberOf(f)} ${['dots', 'bamboo', 'characters'][suitOf(f)]}`
  return isWind(f) ? ['east', 'south', 'west', 'north'][f - EAST] : ['red dragon', 'green dragon', 'white dragon'][f - RED]
}

function glyph(g: Ctx, char: string, x: number, y: number, size: number, color: string) {
  g.save()
  g.translate(x - size / 2, y - size / 2)
  g.scale(size / 100, size / 100)
  g.fillStyle = color
  g.fill(new Path2D(GLYPHS[char]))
  g.restore()
}

/** What a drawing covers, found by looking at its pixels. */
function inkOf(paint: (g: Ctx) => void) {
  const c = document.createElement('canvas')
  c.width = FACE.w
  c.height = FACE.h
  const g = c.getContext('2d', { willReadFrequently: true })!
  paint(g)
  const { data } = g.getImageData(0, 0, c.width, c.height)
  let [left, top, right, bottom] = [c.width, c.height, 0, 0]
  for (let i = 3, n = 0; i < data.length; i += 4, n++) {
    if (data[i] < 128) continue
    const x = n % c.width
    const y = Math.floor(n / c.width)
    left = Math.min(left, x)
    right = Math.max(right, x + 1)
    top = Math.min(top, y)
    bottom = Math.max(bottom, y + 1)
  }
  return { x: (left + right) / 2, y: (top + bottom) / 2, w: right - left, h: bottom - top }
}

/** Draws something in the middle of the tile, as large as fits. It may end up taller by `stretch`, as characters on real tiles are. */
function fill(g: Ctx, paint: (g: Ctx) => void, stretch = 1) {
  const ink = inkOf(paint)
  const sx = Math.min(ROOM.w / ink.w, ROOM.h / ink.h)
  const sy = Math.min(sx * stretch, ROOM.h / ink.h)
  g.save()
  g.translate(FACE.w / 2, FACE.h / 2)
  g.scale(sx, sy)
  g.translate(-ink.x, -ink.y)
  paint(g)
  g.restore()
}

function disc(g: Ctx, x: number, y: number, r: number, color: string) {
  const ring = (radius: number, fill: string) => {
    g.beginPath()
    g.arc(x, y, radius, 0, Math.PI * 2)
    g.fillStyle = fill
    g.fill()
  }
  ring(r, color)
  ring(r * 0.72, '#fffdf4')
  ring(r * 0.5, color)
  ring(r * 0.17, '#fffdf4')
}

/** How large the dots are, and where they go from the middle, with their colours. */
const DOTS: [r: number, at: [x: number, y: number, color: string][]][] = [
  [98, [[0, 0, RED_INK]]],
  [66, [[0, -73, GREEN], [0, 73, BLUE]]],
  [49, [[-53, -91, BLUE], [0, 0, RED_INK], [53, 91, GREEN]]],
  [49, [[-53, -84, BLUE], [53, -84, GREEN], [-53, 84, GREEN], [53, 84, BLUE]]],
  [45, [[-57, -95, BLUE], [57, -95, GREEN], [0, 0, RED_INK], [-57, 95, GREEN], [57, 95, BLUE]]],
  [42, [[-54, -98, GREEN], [54, -98, GREEN], [-54, 10, RED_INK], [54, 10, RED_INK], [-54, 98, RED_INK], [54, 98, RED_INK]]],
  [34, [[-68, -106, GREEN], [0, -76, GREEN], [68, -46, GREEN], [-48, 34, RED_INK], [48, 34, RED_INK], [-48, 106, RED_INK], [48, 106, RED_INK]]],
  [33.5, [-106, -35.5, 35.5, 106].flatMap((y) => [[-50, y, BLUE], [50, y, BLUE]] as [number, number, string][])],
  [33, [[-98, GREEN], [0, RED_INK], [98, BLUE]].flatMap(([y, c]) => [-69, 0, 69].map((x) => [x, y, c] as [number, number, string]))],
]

function dots(g: Ctx, n: number) {
  const [r, at] = DOTS[n - 1]
  for (const [x, y, c] of at) disc(g, FACE.w / 2 + x, FACE.h / 2 + y, r, c)
}

function stick(g: Ctx, x: number, y: number, w: number, h: number, color: string, turn = 0) {
  g.save()
  g.translate(FACE.w / 2 + x, FACE.h / 2 + y)
  g.rotate(turn)
  for (const top of [-h / 2, 2]) {
    g.fillStyle = color
    g.beginPath()
    g.roundRect(-w / 2, top, w, h / 2 - 2, w * 0.34)
    g.fill()
    g.fillStyle = '#fffdf4'
    g.fillRect(-w * 0.1, top + w * 0.34, w * 0.2, h / 2 - 2 - w * 0.68)
  }
  g.restore()
}

/** Rows of sticks, each a list of places from the middle. A red one is written as [x]. */
const STICKS: (number | [number])[][][] = [
  [],
  [[0], [0]],
  [[0], [-54, 54]],
  [[-54, 54], [-54, 54]],
  [[-76, 76], [-76, 76]],
  [[-76, 0, 76], [-76, 0, 76]],
  [[[0]], [-76, 0, 76], [-76, 0, 76]],
  [],
  [[-76, [0], 76], [-76, [0], 76], [-76, [0], 76]],
]

function bamboo(g: Ctx, n: number) {
  if (n === 1) return fill(g, bird)
  if (n === 8) {
    // An M over a W.
    for (const side of [-1, 1]) {
      for (const row of [-1, 1]) {
        const color = row < 0 ? GREEN : BLUE
        stick(g, side * 88, row * 72, 28, 134, color)
        stick(g, side * 34.5, row * 72, 27, 130, color, side * row * -0.37)
      }
    }
    return
  }
  // The fifth stands between the other four.
  if (n === 5) stick(g, 0, 0, 40, 135, RED_INK)
  const rows = STICKS[n - 1]
  const h = rows.length === 2 ? 135 : 88
  rows.forEach((row, r) => {
    const y = (r - (rows.length - 1) / 2) * (h + 8)
    for (const s of row) stick(g, Array.isArray(s) ? s[0] : s, y, rows.length === 2 ? 40 : 33, h, Array.isArray(s) ? RED_INK : r % 2 ? BLUE : GREEN)
  })
}

const blob = (g: Ctx, color: string, x: number, y: number, rx: number, ry: number, turn = 0) => {
  g.fillStyle = color
  g.beginPath()
  g.ellipse(x, y, rx, ry, turn, 0, Math.PI * 2)
  g.fill()
}
function shape(g: Ctx, color: string, path: string) {
  g.fillStyle = color
  g.fill(new Path2D(path))
}
function line(g: Ctx, color: string, width: number, path: string) {
  g.strokeStyle = color
  g.lineWidth = width
  g.lineCap = g.lineJoin = 'round'
  g.stroke(new Path2D(path))
}

/** The one of bamboo is a bird, by tradition. */
function bird(g: Ctx) {
  shape(g, BLUE, 'M96 214 C70 250 60 280 44 300 C80 296 112 270 124 236Z')
  shape(g, RED_INK, 'M108 220 C92 260 88 284 80 304 C108 290 128 262 134 234Z')
  blob(g, GREEN, 124, 192, 40, 54, 0.5)
  shape(g, BLUE, 'M104 176 C88 206 96 236 126 242 C136 214 130 190 104 176Z')
  blob(g, GREEN, 156, 130, 27, 25)
  shape(g, RED_INK, 'M178 120 L208 132 L178 142Z')
  shape(g, RED_INK, 'M142 110 L136 80 L152 98 L160 74 L168 100Z')
  blob(g, '#fffdf4', 163, 126, 7, 7)
  blob(g, INK, 164, 126, 3.5, 3.5)
  line(g, RED_INK, 7, 'M132 240 L138 284 M154 232 L164 278 M124 290 L138 284 L152 292 M150 284 L164 278 L178 284')
}

const DRAW_ANIMAL: Record<Animal, (g: Ctx) => void> = {
  cat(g) {
    shape(g, '#e08a1e', 'M62 146 L58 70 L104 100 H136 L182 70 L178 146Z')
    blob(g, '#e08a1e', 120, 150, 66, 58)
    line(g, '#9c560b', 8, 'M120 98 V118 M98 102 L102 118 M142 102 L138 118')
    blob(g, INK, 94, 146, 9, 12)
    blob(g, INK, 146, 146, 9, 12)
    shape(g, RED_INK, 'M110 166 H130 L120 177Z')
    line(g, INK, 5, 'M120 177 Q112 192 100 186 M120 177 Q128 192 140 186 M76 170 L42 164 M76 180 L44 186 M164 170 L198 164 M164 180 L196 186')
  },
  mouse(g) {
    blob(g, '#7c8290', 70, 104, 36, 36)
    blob(g, '#7c8290', 170, 104, 36, 36)
    blob(g, '#efa9b4', 70, 104, 21, 21)
    blob(g, '#efa9b4', 170, 104, 21, 21)
    shape(g, '#7c8290', 'M62 138 C62 100 178 100 178 138 C178 176 146 210 120 210 C94 210 62 176 62 138Z')
    blob(g, INK, 98, 146, 8, 10)
    blob(g, INK, 142, 146, 8, 10)
    blob(g, RED_INK, 120, 196, 12, 10)
    line(g, INK, 4, 'M96 184 L54 176 M98 194 L58 202 M144 184 L186 176 M142 194 L182 202')
  },
  rooster(g) {
    shape(g, RED_INK, 'M84 96 C72 60 98 56 102 74 C104 46 134 46 134 74 C144 54 168 66 152 98Z')
    shape(g, '#b5531c', 'M84 214 C74 160 74 88 118 86 C164 86 168 160 160 214Z')
    shape(g, '#efae24', 'M156 118 L200 134 L156 148Z')
    shape(g, RED_INK, 'M150 150 C174 152 172 194 154 192 C140 190 142 160 150 150Z')
    blob(g, '#fffdf4', 134, 120, 12, 12)
    blob(g, INK, 137, 120, 6, 6)
    line(g, '#7a3410', 6, 'M92 176 Q102 188 112 176 M108 198 Q118 210 128 198')
  },
  centipede(g) {
    const at = [[58, 196], [84, 176], [112, 172], [138, 156], [154, 130], [146, 100]]
    at.forEach(([x, y], i) => {
      if (i === 5) return
      const [a, b] = i < 2 ? [8, 34] : i < 4 ? [16, 32] : [34, 10]
      line(g, '#7a2413', 6, `M${x - a} ${y - b} L${x + a} ${y + b}`)
    })
    at.forEach(([x, y], i) => blob(g, i % 2 ? '#c8402b' : '#a62d1c', x, y, 21, 21))
    line(g, '#7a2413', 5, 'M138 84 Q128 64 108 64 M152 82 Q160 60 182 62')
    blob(g, '#fffdf4', 139, 96, 6, 6)
    blob(g, '#fffdf4', 156, 98, 6, 6)
    blob(g, INK, 139, 96, 3, 3)
    blob(g, INK, 156, 98, 3, 3)
  },
}

function draw(g: Ctx, f: Face) {
  if (typeof f === 'string') fill(g, DRAW_ANIMAL[f])
  else if (isSuited(f)) {
    const n = numberOf(f)
    const suit = suitOf(f)
    if (suit === 0) dots(g, n)
    else if (suit === 1) bamboo(g, n)
    else characters(g, n)
  } else if (isWind(f)) fill(g, (c) => glyph(c, WINDS[f - EAST], 120, 160, 200, INK), 1.2)
  else if (f === RED) fill(g, (c) => glyph(c, '中', 120, 160, 200, RED_INK), 1.2)
  else if (f === RED + 1) fill(g, (c) => glyph(c, '發', 120, 160, 200, GREEN), 1.2)
  else {
    g.strokeStyle = BLUE
    g.lineWidth = 18
    g.strokeRect(27, 29, 186, 262)
    g.lineWidth = 6
    g.strokeRect(51, 53, 138, 214)
  }
}

/** The number over 萬. A low number leaves room for both to be larger. */
function characters(g: Ctx, n: number) {
  const top = (c: Ctx) => glyph(c, NUMERALS[n - 1], 120, 160, 134, INK)
  const below = (c: Ctx) => glyph(c, '萬', 120, 160, 152, RED_INK)
  const [a, b] = [inkOf(top), inkOf(below)]
  const gap = 9
  const size = Math.min(1.25, ROOM.h / (a.h + gap + b.h))
  g.save()
  g.translate(FACE.w / 2, FACE.h / 2)
  g.scale(size, size)
  g.translate(0, -(a.h + gap + b.h) / 2)
  for (const [paint, ink, y] of [[top, a, a.h / 2], [below, b, a.h + gap + b.h / 2]] as const) {
    g.save()
    g.translate(-ink.x, y - ink.y)
    paint(g)
    g.restore()
  }
  g.restore()
}

const made = new Map<Face, HTMLCanvasElement>()
/** The front of a tile. Everything that shows a tile uses this one drawing. */
export function face(f: Face): HTMLCanvasElement {
  let c = made.get(f)
  if (!c) {
    c = document.createElement('canvas')
    c.width = FACE.w
    c.height = FACE.h
    const g = c.getContext('2d')!
    g.fillStyle = '#fffdf4'
    g.fillRect(0, 0, FACE.w, FACE.h)
    draw(g, f)
    made.set(f, c)
  }
  return c
}

/** A tile for the page. */
export function tile(f: Face, className = ''): HTMLElement {
  const img = document.createElement('img')
  img.src = face(f).toDataURL()
  img.alt = nameOf(f)
  img.className = `hu-tile ${className}`.trim()
  img.draggable = false
  return img
}
