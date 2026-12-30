/** How something is turned: x, y, z, w, like in three.js. For code that runs without it, such as the phone's. */
export type Quat = [number, number, number, number]
type Vec = [number, number, number]

export const STILL: Quat = [0, 0, 0, 1]

/** First `b`, then `a`. */
export const mul = ([ax, ay, az, aw]: Quat, [bx, by, bz, bw]: Quat): Quat => [
  aw * bx + ax * bw + ay * bz - az * by,
  aw * by - ax * bz + ay * bw + az * bx,
  aw * bz + ax * by - ay * bx + az * bw,
  aw * bw - ax * bx - ay * by - az * bz,
]

export const unit = (q: Quat): Quat => {
  const n = Math.hypot(...q) || 1
  return q.map((v) => v / n) as Quat
}

/** A turn of `deg` degrees around an axis, which doesn't need to have length 1. */
export function about(axis: Vec, deg: number): Quat {
  const n = Math.hypot(...axis)
  if (!n) return STILL
  const a = (deg * Math.PI) / 360
  const s = Math.sin(a) / n
  return [axis[0] * s, axis[1] * s, axis[2] * s, Math.cos(a)]
}

/** Where a direction points after the turn. */
export function turn(q: Quat, [x, y, z]: Vec): Vec {
  const [a, b, c] = mul(mul(q, [x, y, z, 0]), [-q[0], -q[1], -q[2], q[3]])
  return [a, b, c]
}

/** How far it is turned in all, from 0 to 180 degrees. */
export const degrees = (q: Quat) => (2 * Math.acos(Math.min(1, Math.abs(q[3]))) * 180) / Math.PI

/** The angle between two directions, in degrees. */
export function between(a: Vec, b: Vec) {
  const cos = (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / (Math.hypot(...a) * Math.hypot(...b) || 1)
  return (Math.acos(Math.max(-1, Math.min(1, cos))) * 180) / Math.PI
}

/** Part of the way from `a` to `b`, the short way round. `t` goes from 0 to 1. */
export function part(a: Quat, b: Quat, t: number): Quat {
  let cos = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]
  const sign = cos < 0 ? -1 : 1
  cos = Math.min(1, cos * sign)
  const angle = Math.acos(cos)
  const sin = Math.sin(angle)
  const [k, l] = sin < 1e-4 ? [1 - t, t] : [Math.sin((1 - t) * angle) / sin, Math.sin(t * angle) / sin]
  return unit(a.map((v, i) => v * k + b[i] * l * sign) as Quat)
}
