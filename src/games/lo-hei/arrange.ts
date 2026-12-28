import { ingredient, type IngredientId } from './ingredients'

/**
 * Lays ingredients out as a picture. Pictures are drawn from above on a plate
 * that reaches from -100 to 100, with y pointing down like on a screen.
 */
export type Point = [x: number, y: number]
/** One piece: where it goes, and which way it points if that matters. */
export type Spot = [x: number, y: number, angle?: number]
type Flow = (x: number, y: number) => number

export interface Shape {
  outline: Point[]
  /** Which way the pieces inside point. Without it, they lie anyhow. */
  flow?: Flow
}

export interface Layer {
  of: IngredientId
  /** Fills these shapes. */
  in?: Shape[]
  /** Leaves these ones clear. */
  not?: Shape[]
  /** Or puts single pieces here. */
  at?: Spot[]
  /** How far apart the pieces are. */
  gap?: number
  /** How high above the plate they lie. */
  up?: number
  size?: number
  /** How far pieces stray from the flow. */
  stray?: number
  /** Overlaps the pieces in rows, like fish scales. */
  scales?: boolean
  /** Uses only these of the ingredient's colours. */
  colors?: number[]
}

export interface Placed {
  ball: boolean
  color: number
  size: [number, number, number]
  position: [number, number, number]
  turn: [number, number, number]
}

const UNIT = 1 / 51
const EDGE = 92

export const spline = (pts: Point[], closed: boolean, steps = 8): Point[] => {
  const n = pts.length
  const at = (i: number) => (closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))])
  const out: Point[] = []
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)]
    for (let k = 0; k < steps; k++) {
      const t = k / steps
      const mid = (j: 0 | 1) =>
        0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3)
      out.push([mid(0), mid(1)])
    }
  }
  if (!closed) out.push(pts[n - 1])
  return out
}

// ---- Shapes ----

/** A smooth shape through these points. */
export const blob = (pts: Point[], flow?: Flow): Shape => ({ outline: spline(pts, true), flow })

export const oval = (cx: number, cy: number, rx: number, ry = rx, tilt = 0, flow?: Flow): Shape => ({
  outline: Array.from({ length: 32 }, (_, i) => {
    const a = (i / 32) * Math.PI * 2
    const x = Math.cos(a) * rx
    const y = Math.sin(a) * ry
    return [cx + x * Math.cos(tilt) - y * Math.sin(tilt), cy + x * Math.sin(tilt) + y * Math.cos(tilt)]
  }),
  flow,
})

/** A ribbon along a curve, given its half width at each point. Pieces follow the curve. */
export const ribbon = (pts: [x: number, y: number, half: number][]): Shape => {
  const steps = 8
  const mid = spline(pts.map(([x, y]) => [x, y]), false, steps)
  const last = mid.length - 1
  const angles = mid.map((_, i) => {
    const [a, b] = [mid[Math.max(0, i - 1)], mid[Math.min(last, i + 1)]]
    return Math.atan2(b[1] - a[1], b[0] - a[0])
  })
  const side = (s: number) =>
    mid.map(([x, y], i): Point => {
      const k = Math.min(pts.length - 2, Math.floor(i / steps))
      const half = pts[k][2] + (pts[k + 1][2] - pts[k][2]) * (i / steps - k)
      return [x - Math.sin(angles[i]) * half * s, y + Math.cos(angles[i]) * half * s]
    })
  const flow: Flow = (x, y) => {
    let best = 0
    let near = Infinity
    mid.forEach(([u, v], i) => {
      const d = (u - x) ** 2 + (v - y) ** 2
      if (d < near) [near, best] = [d, i]
    })
    return angles[best]
  }
  return { outline: [...side(1), ...side(-1).reverse()], flow }
}

/** The same thing on the left and the right. */
export const both = <T>(make: (side: 1 | -1) => T): T[] => [make(1), make(-1)]
export const mirror = (pts: Point[], side: number) => pts.map(([x, y]): Point => [x * side, y])
export const outward = (cx = 0, cy = 0): Flow => (x, y) => Math.atan2(y - cy, x - cx)
export const around = (cx = 0, cy = 0): Flow => (x, y) => Math.atan2(y - cy, x - cx) + Math.PI / 2
export const waves: Flow = (x, y) => Math.sin(x / 10 + y / 14) * 0.55

/** Evenly spaced spots along a smooth line. */
export const line = (pts: Point[], gap: number): Spot[] => {
  const curve = spline(pts, false, 12)
  const out: Spot[] = []
  let left = 0
  for (let i = 1; i < curve.length; i++) {
    const [a, b] = [curve[i - 1], curve[i]]
    const long = Math.hypot(b[0] - a[0], b[1] - a[1])
    for (; left <= long; left += gap) {
      const t = left / long
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, Math.atan2(b[1] - a[1], b[0] - a[0])])
    }
    left -= long
  }
  return out
}

export const holds = ({ outline }: Shape, x: number, y: number) => {
  let inside = false
  for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
    const [ax, ay] = outline[i]
    const [bx, by] = outline[j]
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside
  }
  return inside
}

// ---- Laying it out ----

/** Turns a picture into pieces. The same picture always comes out the same. */
export function arrange(layers: Layer[]): Placed[] {
  let seed = 11
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const rand = (a: number, b: number) => a + random() * (b - a)
  const out: Placed[] = []

  for (const layer of layers) {
    const look = ingredient(layer.of).pieces
    const { gap = 6, up = 0, size = 1, stray = 0.25, scales = false } = layer
    const colors = layer.colors?.map((i) => look.colors[i]) ?? look.colors
    const put = (x: number, y: number, angle: number, neat: boolean) => {
      const r = Math.hypot(x, y)
      if (r > EDGE) return
      // The plate rises towards its edge.
      const plate = 0.13 + Math.max(0, r * UNIT - 1.25) * 0.13
      const vary = neat ? 1 : rand(0.88, 1.12)
      out.push({
        ball: look.shape === 'ball',
        color: colors[Math.floor(random() * colors.length)],
        size: look.size.map((s) => s * size * vary) as Placed['size'],
        position: [x * UNIT, plate + up + (scales ? 0.05 : neat ? 0 : rand(0, 0.09)), y * UNIT],
        turn: neat ? [0, -angle, 0] : [scales ? 0 : rand(-0.12, 0.12), -angle, scales ? 0.3 : rand(-0.12, 0.12)],
      })
    }

    for (const [x, y, angle = 0] of layer.at ?? []) put(x, y, angle, true)
    for (const shape of layer.in ?? []) {
      const xs = shape.outline.map((p) => p[0])
      const ys = shape.outline.map((p) => p[1])
      let row = 0
      for (let gy = Math.min(...ys); gy <= Math.max(...ys); gy += scales ? gap * 0.8 : gap, row++) {
        for (let gx = Math.min(...xs) - (row % 2) * gap * 0.5; gx <= Math.max(...xs); gx += gap) {
          const x = gx + (scales ? 0 : rand(-0.4, 0.4) * gap)
          const y = gy + (scales ? 0 : rand(-0.4, 0.4) * gap)
          if (!holds(shape, x, y) || layer.not?.some((s) => holds(s, x, y))) continue
          put(x, y, shape.flow ? shape.flow(x, y) + rand(-stray, stray) : rand(0, Math.PI * 2), false)
        }
      }
    }
  }
  return out
}
