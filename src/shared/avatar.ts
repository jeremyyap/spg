/**
 * An avatar is a list of strokes, drawn on a square of white paper. The phone owns
 * it and sends it to the TV stroke by stroke, so it has to stay small.
 *
 * A stroke is text: a paint, a brush, and three characters for each point.
 */
export type Stroke = string
export interface Point { x: number; y: number }
/** Keeps the first `from` strokes and puts these after them. */
export interface AvatarChange { from: number; strokes: Stroke[] }

/** The paper is this many units wide and high. */
export const PAPER = 512
/** New paints go at the end, because old drawings know them by number. */
export const PAINTS = [
  { name: 'Black', color: '#1c1a1f' },
  { name: 'White', color: '#ffffff' },
  { name: 'Red', color: '#d7232b' },
  { name: 'Orange', color: '#f07c1f' },
  { name: 'Yellow', color: '#ffc91f' },
  { name: 'Green', color: '#3f9b46' },
  { name: 'Light blue', color: '#56b9e8' },
  { name: 'Blue', color: '#2c5fd1' },
  { name: 'Purple', color: '#7447bd' },
  { name: 'Pink', color: '#f08db4' },
  { name: 'Light skin', color: '#f8d3ae' },
  { name: 'Tan skin', color: '#d79a66' },
  { name: 'Brown', color: '#8a5230' },
  { name: 'Dark brown', color: '#4c2c1a' },
]
export const BRUSHES = [
  { name: 'Thin', width: 10 },
  { name: 'Medium', width: 28 },
  { name: 'Thick', width: 76 },
]
/** A longer line becomes two strokes, so that each one fits in a message. */
export const MAX_POINTS = 400
export const MAX_STROKES = 1000
/** The relay turns down messages over 2048 characters. */
const MAX_CHUNK = 1800

const DIGITS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_'
const VALID = new RegExp(`^[${DIGITS.slice(0, PAINTS.length)}][0-${BRUSHES.length - 1}](?:[\\w-]{3}){1,${MAX_POINTS}}$`)

const clamp = (n: number) => Math.max(0, Math.min(PAPER - 1, Math.round(n)))

export function encode(paint: number, brush: number, points: readonly Point[]): Stroke {
  return DIGITS[paint] + brush + points.map((p) => {
    const n = clamp(p.x) * PAPER + clamp(p.y)
    return DIGITS[n >> 12] + DIGITS[(n >> 6) & 63] + DIGITS[n & 63]
  }).join('')
}

export function decode(s: Stroke) {
  const points: Point[] = []
  for (let i = 2; i + 2 < s.length; i += 3) {
    const n = (DIGITS.indexOf(s[i]) << 12) | (DIGITS.indexOf(s[i + 1]) << 6) | DIGITS.indexOf(s[i + 2])
    points.push({ x: n >> 9, y: n & 511 })
  }
  return { paint: DIGITS.indexOf(s[0]), brush: Number(s[1]), points }
}

export const isStroke = (s: unknown): s is Stroke => typeof s === 'string' && VALID.test(s)

/** What to send so that `before` becomes `after`, in pieces that the relay lets through. */
export function changes(before: readonly Stroke[], after: readonly Stroke[]): AvatarChange[] {
  let from = 0
  while (from < before.length && from < after.length && before[from] === after[from]) from++
  const list: AvatarChange[] = [{ from, strokes: [] }]
  let size = 0
  after.slice(from).forEach((s, i) => {
    if (size && size + s.length > MAX_CHUNK) {
      list.push({ from: from + i, strokes: [] })
      size = 0
    }
    list[list.length - 1].strokes.push(s)
    size += s.length + 3
  })
  return list
}

/** The other end of `changes`. Anything that isn't a drawing leaves it as it was. */
export function change(strokes: Stroke[], { from, strokes: more }: AvatarChange): Stroke[] {
  if (!Number.isInteger(from) || from < 0 || from > strokes.length || !Array.isArray(more) || !more.every(isStroke)) return strokes
  return [...strokes.slice(0, from), ...more].slice(0, MAX_STROKES)
}

export function drawStroke(g: CanvasRenderingContext2D, stroke: Stroke) {
  const { paint, brush, points } = decode(stroke)
  g.strokeStyle = PAINTS[paint].color
  g.lineWidth = BRUSHES[brush].width
  g.lineCap = g.lineJoin = 'round'
  g.beginPath()
  g.moveTo(points[0].x, points[0].y)
  // Curves from the middle of one step to the middle of the next hide the corners.
  for (let i = 1; i < points.length - 1; i++) {
    const [a, b] = [points[i], points[i + 1]]
    g.quadraticCurveTo(a.x, a.y, (a.x + b.x) / 2, (a.y + b.y) / 2)
  }
  const last = points[points.length - 1]
  // Browsers leave out a line without any length, and a tap should make a dot.
  if (points.every((p) => p.x === last.x && p.y === last.y)) g.lineTo(last.x + 0.1, last.y)
  g.lineTo(last.x, last.y)
  g.stroke()
}

export function avatarCanvas(size = PAPER) {
  const c = document.createElement('canvas')
  c.width = c.height = size
  return c
}

export function drawPaper(g: CanvasRenderingContext2D, strokes: readonly Stroke[]) {
  g.fillStyle = '#ffffff'
  g.fillRect(0, 0, PAPER, PAPER)
  strokes.forEach((s) => drawStroke(g, s))
}

export interface Look { avatar: readonly Stroke[]; color: string; ink: string; bot?: boolean }

/** The whole avatar. Until there is a drawing, it's a plain face in the player's colour, or a robot's. */
export function drawAvatar(canvas: HTMLCanvasElement, { avatar: strokes, color, ink, bot }: Look) {
  const g = canvas.getContext('2d')!
  g.setTransform(canvas.width / PAPER, 0, 0, canvas.height / PAPER, 0, 0)
  drawPaper(g, strokes)
  if (strokes.length) return
  g.fillStyle = color
  if (bot) return drawRobot(g, ink)
  g.beginPath()
  g.arc(256, 256, 186, 0, Math.PI * 2)
  g.fill()
  g.fillStyle = g.strokeStyle = ink
  for (const x of [192, 320]) {
    g.beginPath()
    g.ellipse(x, 222, 17, 25, 0, 0, Math.PI * 2)
    g.fill()
  }
  g.lineWidth = 17
  g.lineCap = 'round'
  g.beginPath()
  g.arc(256, 272, 78, Math.PI * 0.16, Math.PI * 0.84)
  g.stroke()
}

function drawRobot(g: CanvasRenderingContext2D, ink: string) {
  g.fillRect(244, 60, 24, 70)
  g.beginPath()
  g.arc(256, 62, 32, 0, Math.PI * 2)
  g.fill()
  g.fillRect(42, 230, 428, 90)
  g.fillRect(86, 122, 340, 310)
  g.fillStyle = ink
  g.fillRect(156, 206, 56, 56)
  g.fillRect(300, 206, 56, 56)
  g.fillRect(166, 336, 180, 26)
}
