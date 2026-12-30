import { smooth } from '../../shared/maths'
import { type Photo, sharpAt, type Shot, type View } from './rules'
import { SCENES } from './shots'

/** What a bot is going to do with one shot. It is a beginner, with about 15 points in a minute. */
export interface BotPlan {
  /** Where it ends up, and how far out of focus. */
  to: View
  blur: number
  /** How long it takes. */
  ms: number
  /** Whether it looks out for photobombers. */
  waits: boolean
}

/** Mostly close to 0, and seldom close to 1 or -1. */
const slip = (random: () => number) => ((random() + random() + random()) * 2) / 3 - 1

export function planBot({ scene }: Shot, random = Math.random): BotPlan {
  const { yaw, pitch, distance } = SCENES[scene].right
  return {
    to: { yaw: yaw + slip(random) * 0.09, pitch: pitch + slip(random) * 0.06, distance: distance * Math.exp(slip(random) * 0.32) },
    blur: slip(random) * 13,
    ms: 3800 + random() * 2600,
    waits: random() < 0.65,
  }
}

/** Its view this long after the shot began. It swipes and pinches first, and focuses after that. */
export function botPhoto(shot: Shot, plan: BotPlan, ms: number): Photo {
  const part = (from: number, to: number) => smooth(Math.max(0, Math.min(1, (ms / plan.ms - from) / (to - from))))
  const mix = (a: number, b: number, t: number) => a + (b - a) * t
  const [swipe, zoom, focus] = [part(0.1, 0.55), part(0.35, 0.75), part(0.55, 0.95)]
  const { start } = shot
  const view = { yaw: mix(start.yaw, plan.to.yaw, swipe), pitch: mix(start.pitch, plan.to.pitch, swipe), distance: mix(start.distance, plan.to.distance, zoom) }
  const before = -sharpAt(shot.sharp, view.distance, SCENES[shot.scene].right.distance)
  return { view, blur: mix(before, plan.blur, focus), ms }
}
