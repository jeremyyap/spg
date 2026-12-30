import { clamp, seeded, shuffle } from '../../shared/maths'
import { MIDDLE, SCENES } from './shots'

/** Where the camera is: around the friend, in radians, and how far from them, in metres. */
export interface View { yaw: number; pitch: number; distance: number }

/** The picture shows this much of the friend's world from side to side, however far the camera is. So the friend never changes size. */
export const WIDTH = 1.25
const LIMITS = { yaw: 0.8, up: 0.7, near: 1.2, far: 3.7, ground: 0.2 }

/** How far the phone turns for the whole range of focus, in degrees each way. */
export const FOCUS_RANGE = 25
/** How many degrees the sharp point moves when the landmark becomes e (2.7) times as big. */
const FOCUS_DRIFT = 14
/** How long a photo stays in view before the next shot. */
export const LOOK_MS = 1000
/** The first shot with photobombers, counting from 0. */
const BOMBED_FROM = 5
/** The same in the practice. */
const PRACTICE_BOMBED_FROM = 2
/** What a photobomber costs. A photo is never worth less than 0. */
export const BOMBED = 2

/** How long each photobomber is in the way, in ms. */
const BLOCKS = { mynah: 320, cyclist: 550, uncle: 750, otters: 850, tour: 1200 }
export type Bomber = keyof typeof BLOCKS
/** The clear time between two of them. The first one may come sooner. */
const GAP = [1000, 1500]
/** Then it's not the photobombers any more. */
const LONGEST_SHOT_MS = 90_000

/** Someone who is in front of the landmark from `at` to `at + ms`, counted from when the shot began. */
export interface Crossing { kind: Bomber; at: number; ms: number; left: boolean }

/** One shot, the same for everyone. */
export interface Shot {
  scene: number
  start: View
  /** The angle where the perfect shot is sharp. */
  sharp: number
  crossings: Crossing[]
}

/** The shots of one game, one after the other, for as long as anyone needs them. */
export class Roll {
  private readonly list: Shot[] = []
  private readonly random: () => number
  private order: number[] = []

  constructor(seed: number, private readonly practice = false) {
    this.random = seeded(seed)
  }

  shot(n: number): Shot {
    while (this.list.length <= n) this.list.push(this.make(this.list.length))
    return this.list[n]
  }

  private between(a: number, b: number) {
    return a + this.random() * (b - a)
  }

  private make(n: number): Shot {
    if (!this.order.length) {
      // Every scene once, and then again. Never the same one twice in a row.
      const last = this.list.at(-1)?.scene
      do this.order = shuffle(SCENES.map((_, i) => i), this.random)
      while (this.order[0] === last)
    }
    const scene = this.practice ? 0 : this.order.shift()!
    const { right } = SCENES[scene]
    const zoomed = pinch(right, this.random() < 0.5 ? this.between(0.66, 0.78) : this.between(1.3, 1.5))
    const side = this.random() < 0.5 ? -1 : 1
    const start = drag(zoomed, side * this.between(0.2, 0.34), this.between(-0.26, 0.14))
    // Always a real turn away from the last one, but never too far for a wrist.
    const before = this.list.at(-1)?.sharp ?? 0
    let sharp = 0
    do sharp = this.between(-15, 15)
    while (Math.abs(sharp - before) < 7 || Math.abs(sharpAt(sharp, start.distance, right.distance) - before) < 6)
    return { scene, start, sharp, crossings: n >= (this.practice ? PRACTICE_BOMBED_FROM : BOMBED_FROM) ? this.crossings(scene) : [] }
  }

  private crossings(scene: number) {
    const { at } = SCENES[scene]
    // Otters are too short for some landmarks, and a cyclist for others.
    const middle = at.y + at.size / 2
    const kinds: Bomber[] = middle < 0.95 ? ['mynah', 'cyclist', 'uncle', 'otters', 'tour'] : middle < 1.5 ? ['mynah', 'cyclist', 'uncle', 'tour'] : ['mynah', 'uncle', 'tour']
    const list: Crossing[] = []
    let t = this.between(500, 1700)
    while (t < LONGEST_SHOT_MS) {
      const kind = kinds[Math.floor(this.random() * kinds.length)]
      const ms = BLOCKS[kind]
      list.push({ kind, at: t, ms, left: this.random() < 0.5 })
      t += ms + this.between(GAP[0], GAP[1])
    }
    return list
  }
}

/** Who is in front of the landmark, this long after the shot began. */
export const bomberAt = (shot: Shot, ms: number) => shot.crossings.find((c) => ms >= c.at && ms <= c.at + c.ms)

/** A photo as the phone sends it, and the TV's live view. */
export interface Photo {
  view: View
  /** Degrees out of focus. */
  blur: number
  /** How long after the shot began. */
  ms: number
}

/** Nothing but numbers that a phone could have got to. */
export function readPhoto(v: unknown, blur: unknown, ms: unknown): Photo | undefined {
  if (!Array.isArray(v) || v.length !== 3 || ![...v, blur, ms].every((x) => typeof x === 'number' && Number.isFinite(x))) return undefined
  return { view: limit({ yaw: v[0], pitch: v[1], distance: v[2] }), blur: blur as number, ms: ms as number }
}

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

/** What is wrong with a shot: how far off in widths of a landmark, how many times too big, and degrees out of focus. */
export interface Error { off: number; size: number; focus: number }

/** The landmark on the picture, from the middle of the picture, in metres next to the friend. */
export function seen(scene: number, v: View) {
  const { at, right } = SCENES[scene]
  // Where it stands, a long way behind where it seems to be.
  const eye = eyeOf(right)
  const k = (eye[2] + FAR) / eye[2]
  const place = [eye[0] + (at.x - eye[0]) * k, eye[1] + (at.y + at.size / 2 - eye[1]) * k, eye[2] - eye[2] * k]
  const [x, y, z] = place.map((p, i) => p - eyeOf(v)[i])
  const [sy, cy, sp, cp] = [Math.sin(v.yaw), Math.cos(v.yaw), Math.sin(v.pitch), Math.cos(v.pitch)]
  const depth = -(x * sy * cp + y * sp + z * cy * cp)
  const across = x * cy - z * sy
  const up = -x * sy * sp + y * cp - z * cy * sp
  return { x: (across * v.distance) / depth, y: (up * v.distance) / depth, size: (at.size * k * v.distance) / depth }
}
/** How far away the landmarks are. Far enough that they grow and slide as in a real photo. */
export const FAR = 45

export function eyeOf(v: View): [number, number, number] {
  const flat = Math.cos(v.pitch) * v.distance
  return [Math.sin(v.yaw) * flat, MIDDLE + Math.sin(v.pitch) * v.distance, Math.cos(v.yaw) * flat]
}

export function errorOf(shot: Shot, { view, blur }: Photo): Error {
  const [want, is] = [seen(shot.scene, SCENES[shot.scene].right), seen(shot.scene, view)]
  return { off: Math.hypot(is.x - want.x, is.y - want.y) / OFF_BY, size: is.size / want.size, focus: blur }
}
/** Places are measured in this many metres next to the friend: about as wide as a landmark. */
const OFF_BY = 0.55

export interface Verdict { points: number; before: number; total: number; says: string; bomber?: Bomber }

/** What a photo is worth. `before` is without the photobomber. */
export function verdict(shot: Shot, photo: Photo): Verdict {
  const e = errorOf(shot, photo)
  const m = judge(e)
  const before = m.total >= 90 ? 3 : m.total >= 70 ? 2 : m.total >= 40 ? 1 : 0
  const worst = Math.min(m.place * 1.01, m.size, m.focus * 0.99)
  const says = before === 3 ? 'Perfect!' : worst === m.focus * 0.99 ? 'Blurry' : worst === m.size ? (e.size > 1 ? 'Too big' : 'Too small') : 'Off target'
  const bomber = bomberAt(shot, photo.ms)?.kind
  return { points: Math.max(0, before - (bomber ? BOMBED : 0)), before, total: m.total, says, bomber }
}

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
