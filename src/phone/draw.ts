import { avatarCanvas, BRUSHES, drawPaper, drawStroke, encode, isStroke, MAX_POINTS, MAX_STROKES, PAINTS, PAPER, type Point, type Stroke } from '../shared/avatar'
import { el } from '../shared/dom'

const KEY = 'avatar'
/** Points closer together than this only make the drawing bigger. */
const STEP = 5

/** The drawing stays on this phone for the next time. */
export const savedAvatar = (): Stroke[] => (localStorage.getItem(KEY) ?? '').split(' ').filter(isStroke)

/** Paper, paints and brushes. It saves every stroke, and calls `onChange` with the whole drawing. */
export class Easel {
  readonly root: HTMLElement
  private readonly canvas = avatarCanvas()
  /** The finished strokes, so that a line in progress doesn't redraw them all. */
  private readonly done = avatarCanvas()
  /** The drawing before each change, for Undo. */
  private readonly history: Stroke[][] = []
  private paint = 0
  private brush = 1
  private finger?: number
  private points: Point[] = []
  private readonly undoButton: HTMLElement
  private readonly clearButton: HTMLElement

  constructor(private strokes: Stroke[], private readonly onChange: (strokes: Stroke[]) => void) {
    // Undo goes on working for a drawing from last time.
    strokes.forEach((_, i) => this.history.push(strokes.slice(0, i)))
    this.canvas.setAttribute('aria-label', 'Your drawing')
    this.canvas.addEventListener('pointerdown', (e) => this.down(e))
    this.canvas.addEventListener('pointermove', (e) => this.move(e))
    for (const type of ['pointerup', 'pointercancel'] as const) this.canvas.addEventListener(type, (e) => this.up(e))

    const paints = choice(PAINTS.map((p) => ({ name: p.name, look: el('i', { style: `background:${p.color}` }) })), this.paint, (i) => (this.paint = i))
    const brushes = choice(BRUSHES.map((b) => ({ name: b.name, look: el('i', { style: `--w:${b.width / 76}` }) })), this.brush, (i) => (this.brush = i))
    this.undoButton = press(el('button', { class: 'word' }, 'Undo'), () => {
      const before = this.history.pop()
      if (before) this.set(before)
    })
    this.clearButton = press(el('button', { class: 'word' }, 'Clear'), () => {
      if (!this.strokes.length) return
      this.history.push(this.strokes)
      this.set([])
    })
    this.root = el('div', { class: 'easel' },
      el('div', { class: 'paper' }, this.canvas, el('p', {}, 'Draw yourself here')),
      el('div', { class: 'tools' },
        el('div', { class: 'paints' }, ...paints),
        el('div', { class: 'brushes' }, ...brushes, this.undoButton, this.clearButton)))
    this.show()
  }

  private set(strokes: Stroke[]) {
    this.strokes = strokes
    localStorage.setItem(KEY, strokes.join(' '))
    this.show()
    this.onChange(strokes)
  }

  private show() {
    drawPaper(this.done.getContext('2d')!, this.strokes)
    this.showLine()
    this.undoButton.toggleAttribute('disabled', !this.history.length)
    this.clearButton.toggleAttribute('disabled', !this.strokes.length)
  }

  private showLine() {
    const g = this.canvas.getContext('2d')!
    g.drawImage(this.done, 0, 0)
    if (this.points.length) drawStroke(g, encode(this.paint, this.brush, this.points))
    this.root.classList.toggle('empty', !this.strokes.length && !this.points.length)
  }

  private at(e: PointerEvent): Point {
    const r = this.canvas.getBoundingClientRect()
    return { x: ((e.clientX - r.left) / r.width) * PAPER, y: ((e.clientY - r.top) / r.height) * PAPER }
  }

  private down(e: PointerEvent) {
    // The side of a hand on the screen shouldn't draw.
    if (this.finger !== undefined || this.strokes.length >= MAX_STROKES) return
    this.finger = e.pointerId
    this.canvas.setPointerCapture(e.pointerId)
    this.points = [this.at(e)]
    this.showLine()
  }

  private move(e: PointerEvent) {
    if (e.pointerId !== this.finger) return
    const all = e.getCoalescedEvents?.() ?? []
    for (const one of all.length ? all : [e]) {
      const p = this.at(one)
      const last = this.points[this.points.length - 1]
      if (Math.hypot(p.x - last.x, p.y - last.y) < STEP) continue
      this.points.push(p)
      if (this.points.length === MAX_POINTS) {
        this.finish()
        this.points = [p]
      }
    }
    this.showLine()
  }

  private up(e: PointerEvent) {
    if (e.pointerId !== this.finger) return
    this.finger = undefined
    this.finish()
  }

  private finish() {
    const stroke = encode(this.paint, this.brush, this.points)
    this.points = []
    this.history.push(this.strokes)
    this.set([...this.strokes, stroke])
  }
}

/** Acts on the touch itself, so that fast taps on Undo all count. See zoom.ts. */
function press(b: HTMLElement, act: () => void) {
  b.addEventListener('pointerdown', act)
  // A keyboard has no pointer.
  b.addEventListener('click', (e) => e.detail || act())
  return b
}

function choice(options: { name: string; look: HTMLElement }[], first: number, pick: (i: number) => void) {
  const buttons = options.map(({ name, look }, i) =>
    press(el('button', { 'aria-label': name, 'aria-pressed': String(i === first) }, look), () => {
      buttons.forEach((b, n) => b.setAttribute('aria-pressed', String(n === i)))
      pick(i)
    }))
  return buttons
}
