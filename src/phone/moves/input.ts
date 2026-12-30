/** One reading of the phone's sensors, in m/s². */
export interface Motion {
  t: number
  /** Movement without gravity. */
  move: Vec
  /** Gravity. Its sign differs between phones, so only its axis is used. */
  gravity: Vec
  /** How fast it turns around its x, y and z, in degrees per second. Not every phone can tell. */
  turn?: Vec
}
export type Vec = [number, number, number]

/** One finger event. Positions are in fractions of the shorter screen side. */
export interface Touch {
  t: number
  kind: 'down' | 'move' | 'up'
  id: number
  x: number
  y: number
}

export const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export const size = (a: Vec) => Math.hypot(...a)
/** From radians to degrees. */
export const DEG = 180 / Math.PI
