import type { Misprint } from './rules'
import { CROSS, DOT, LEFT, RIGHT, X } from './strokes'

const RED = '#cf1f24'
const GOLD = '#ffd668'
const NS = 'http://www.w3.org/2000/svg'
/** The middle of the right half, which turns around it in one of the misprints. */
const HALF = { x: 69, y: 49.7 }

/** The pieces of 福, and whether each is turned round. */
const pieces = (misprint?: Misprint): { d: string; turned?: boolean }[] => {
  const turned = misprint === 'half'
  return [
    { d: LEFT },
    ...(misprint === 'dotless' ? [] : [{ d: DOT }]),
    { d: RIGHT, turned },
    { d: misprint === 'crossed' ? X : CROSS, turned },
  ]
}

/** A correct 福, hanging upside down, to compare with. */
export function example(): SVGSVGElement {
  const svg = document.createElementNS(NS, 'svg')
  svg.setAttribute('viewBox', '0 0 100 100')
  svg.setAttribute('role', 'img')
  svg.setAttribute('aria-label', 'Fu, upside down')
  for (const { d } of pieces()) {
    const path = document.createElementNS(NS, 'path')
    path.setAttribute('d', d)
    path.setAttribute('transform', 'rotate(180 50 50)')
    svg.append(path)
  }
  return svg
}

/** How much of the paper's width the character takes. Any more, and its corners would touch the edge. */
const SIZE = 0.5

/** The front of a paper, which hangs on one corner, with the character already upside down. */
export function paintFront(c: CanvasRenderingContext2D, n: number, misprint?: Misprint) {
  sheet(c, n, RED)
  c.strokeStyle = GOLD
  const border = (inset: number, width: number) => {
    c.lineWidth = n * width
    const r = n / 2 - n * inset
    c.beginPath()
    c.moveTo(n / 2, n / 2 - r)
    c.lineTo(n / 2 + r, n / 2)
    c.lineTo(n / 2, n / 2 + r)
    c.lineTo(n / 2 - r, n / 2)
    c.closePath()
    c.stroke()
  }
  border(0.045, 0.014)
  border(0.075, 0.005)
  c.translate(n / 2, n / 2)
  c.rotate(Math.PI)
  if (misprint === 'mirrored') c.scale(-1, 1)
  c.scale((n * SIZE) / 100, (n * SIZE) / 100)
  c.translate(-50, -50)
  c.fillStyle = GOLD
  for (const { d, turned } of pieces(misprint)) {
    c.save()
    if (turned) {
      c.translate(HALF.x, HALF.y)
      c.rotate(Math.PI)
      c.translate(-HALF.x, -HALF.y)
    }
    c.fill(new Path2D(d))
    c.restore()
  }
}

/** The blank side, with tape at the corners. */
export function paintBack(c: CanvasRenderingContext2D, n: number) {
  sheet(c, n, '#dd5a4f')
  c.fillStyle = '#fff3d8b0'
  for (let i = 0; i < 4; i++) {
    c.save()
    c.translate(n / 2, n / 2)
    c.rotate((i * Math.PI) / 2)
    c.fillRect(-n * 0.085, -n * 0.375, n * 0.17, n * 0.075)
    c.restore()
  }
}

function sheet(c: CanvasRenderingContext2D, n: number, color: string) {
  c.fillStyle = color
  c.fillRect(0, 0, n, n)
  // Paper is never quite even.
  for (let i = 0; i < 900; i++) {
    c.fillStyle = i % 2 ? '#ffffff0a' : '#5000000d'
    c.fillRect(Math.random() * n, Math.random() * n, 2 + Math.random() * 14, 1.5)
  }
}
