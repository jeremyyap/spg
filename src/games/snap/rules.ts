import { clamp } from '../../shared/maths'

/** Where the camera is: around the friend, in radians, and how far from them, in metres. */
export interface View { yaw: number; pitch: number; distance: number }

/** The picture shows this much of the friend's world from side to side, however far the camera is. So the friend never changes size. */
export const WIDTH = 1.25
/** The middle of the picture, in metres above the ground. */
export const MIDDLE = 1.2

const LIMITS = { yaw: 0.8, up: 0.7, near: 1.2, far: 3.7, ground: 0.2 }

/** How far the phone turns for the whole range of focus, in degrees each way. */
export const FOCUS_RANGE = 25
/** How many degrees the sharp point moves when the landmark becomes e (2.7) times as big. */
const FOCUS_DRIFT = 14

/** Turns a drag into a move of the camera, so that something far away stays under the finger. `dx` and `dy` are parts of the picture's width. */
export function drag(v: View, dx: number, dy: number): View {
  return limit({
    ...v,
    yaw: v.yaw + Math.atan((dx * WIDTH) / v.distance),
    pitch: v.pitch - Math.atan((dy * WIDTH) / v.distance),
  })
}

/** Something far away grows as much as the camera steps back, because the friend stays the same size. */
export const pinch = (v: View, ratio: number): View => limit({ ...v, distance: v.distance * ratio })

function limit(v: View): View {
  const distance = Math.max(LIMITS.near, Math.min(LIMITS.far, v.distance))
  const lowest = -Math.asin(Math.min(1, (MIDDLE - LIMITS.ground) / distance))
  return {
    distance,
    yaw: Math.max(-LIMITS.yaw, Math.min(LIMITS.yaw, v.yaw)),
    pitch: Math.max(lowest, Math.min(LIMITS.up, v.pitch)),
  }
}

/** The angle at which the picture is sharp. `right` is the distance of the perfect shot, where it is `sharp`. */
export const sharpAt = (sharp: number, distance: number, right: number) => sharp + FOCUS_DRIFT * Math.log(distance / right)

/** What is wrong with a shot: how far off in widths of the frame, how many times too big, and degrees out of focus. */
export interface Error { off: number; size: number; focus: number }

/** From all right to all wrong. */
const PLACE = [0.04, 0.4]
const SIZE = [0.05, 0.4]
const FOCUS = [1.5, 10]

const part = (wrong: number, [fine, worst]: number[]) => 1 - clamp((wrong - fine) / (worst - fine))

/** Whether the frames count as matching. */
export const framed = (e: Error) => e.off <= PLACE[0] && Math.abs(Math.log(e.size)) <= SIZE[0]

/** Each part from 0 to 100, and all of them together. */
export function judge(e: Error) {
  const place = part(e.off, PLACE)
  const size = part(Math.abs(Math.log(e.size)), SIZE)
  const focus = part(Math.abs(e.focus), FOCUS)
  const pct = (x: number) => Math.round(x * 100)
  return { place: pct(place), size: pct(size), focus: pct(focus), total: pct(place * 0.4 + size * 0.3 + focus * 0.3) }
}
