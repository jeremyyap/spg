import type { Motion, Touch, Vec } from '../lo-hei/gestures'
import { wrap } from './rules'

export interface PaperListener {
  /** The phone is edge-on to its player. `dir` is where the screen went, in degrees anticlockwise from the player's right. */
  tip(dir: number): void
  /** And back again. */
  back(): void
}

// Everything that decides what counts as tipping. Speed is never looked at.
const TIPPED = 60 // degrees from how it was held
const RETURNED = 30
const FREEZE = 40 // From here on, tipping would spoil how far the phone seems turned
const LEVEL = 22 // Below this, gravity says how far it is turned
const STEADY = 25 // degrees per second, for a grip that slowly changes
const SETTLE_S = 0.6
const LEFT_THERE_S = 2 // Held like this for so long, it is just how they hold it now

const DEG = 180 / Math.PI
const clamp = (x: number) => Math.max(0, Math.min(1, x))

/**
 * Follows a phone that is held like a sheet of paper. Turning it like a steering
 * wheel leaves its screen facing the player, and tipping it doesn't, which is how
 * the two are told apart.
 */
export class PaperReader {
  /** Degrees clockwise, from anywhere. It stands still while the phone is tipped. */
  angle = 0
  tipped = false
  private raw = 0
  private last = -Infinity
  private started = false
  /** Where the player is, seen from the phone. Straight out of the screen when it faces them. */
  private player: Vec = [0, 0, 1]
  private still = 0
  /** Some phones report gravity upside down. A screen that someone reads faces up, not down. */
  private faceUp = 0
  private past: { t: number; angle: number }[] = []

  constructor(private readonly on: PaperListener) {}

  /** Whatever way the phone is held now is how the player looks at it. */
  calibrate() {
    this.player = [0, 0, 1]
    this.tipped = false
    this.still = 0
  }

  /** How far it was turned at `t`, for a tap that shakes the phone. */
  at(t: number) {
    return (this.past.findLast((p) => p.t <= t) ?? this.past[0])?.angle ?? this.angle
  }

  motion({ t, gravity: [gx, gy, gz], turn }: Motion) {
    const gap = (t - this.last) / 1000
    this.last = t
    // After a gap, such as a locked phone, it may be held in any way.
    if (gap > 1) {
      if (this.tipped) this.on.back()
      this.calibrate()
      this.started = false
    }
    const dt = clamp(gap)
    const pull = Math.hypot(gx, gy, gz)
    if (pull < 1) return

    let tilt = 0
    if (turn) {
      this.raw -= turn[2] * dt
      this.follow(turn, dt)
      tilt = this.tilt()
      this.watchTip(tilt, turn, dt)
    }

    // Gravity says how far it is turned, as long as the phone isn't lying flat.
    if (tilt < FREEZE) {
      const upright = clamp((Math.hypot(gx, gy) / pull - 0.15) / 0.3)
      const felt = Math.atan2(-gx, gy) * DEG
      // A phone that begins to tip changes this too, so for that moment only its turning counts.
      const facing = clamp((LEVEL - tilt) / 12)
      const trust = !this.started ? 1 : upright * facing * (turn ? 0.12 : 0.4)
      this.raw += wrap(felt - this.raw) * trust
      this.started = true
      this.faceUp = this.faceUp * 0.98 + gz / pull
      this.angle = wrap(this.raw)
    }
    this.past.push({ t, angle: this.angle })
    if (this.past.length > 40) this.past.shift()
  }

  private tilt() {
    return Math.acos(Math.max(-1, Math.min(1, this.player[2]))) * DEG
  }

  /** The player stays where they are, so seen from the phone they move the other way. */
  private follow([x, y, z]: Vec, dt: number) {
    const k = dt / DEG
    // In small steps, because a quick tip turns a lot between two readings.
    const steps = Math.max(1, Math.ceil((Math.hypot(x, y, z) * dt) / 4))
    for (let i = 0; i < steps; i++) {
      const [px, py, pz] = this.player
      const s = k / steps
      this.set([px - (y * pz - z * py) * s, py - (z * px - x * pz) * s, pz - (x * py - y * px) * s])
    }
  }

  private set(v: Vec) {
    const n = Math.hypot(...v) || 1
    this.player = [v[0] / n, v[1] / n, v[2] / n]
  }

  private watchTip(tilt: number, turn: Vec, dt: number) {
    const calm = Math.hypot(turn[0], turn[1]) < STEADY
    this.still = calm ? this.still + dt : 0
    if (calm && !this.tipped && tilt < FREEZE) {
      const k = Math.min(1, dt / SETTLE_S)
      this.set([this.player[0] * (1 - k), this.player[1] * (1 - k), this.player[2] + k])
    }
    if (!this.tipped && tilt > TIPPED) {
      this.tipped = true
      this.on.tip(this.direction())
    } else if (tilt > FREEZE && this.still > LEFT_THERE_S) {
      this.finish()
      this.calibrate()
    } else if (tilt < RETURNED) this.finish()
  }

  private finish() {
    if (!this.tipped) return
    this.tipped = false
    this.on.back()
  }

  /** The screen has moved away from the player, so the other way from where they seem to be now. */
  private direction() {
    const [x, y] = this.player
    // A phone turned clockwise by `angle` has to be turned back to get to the player's own right.
    return wrap(Math.atan2(-y, -x) * DEG - this.trueAngle())
  }

  /** The same as `angle`, from upright. */
  trueAngle() {
    return this.angle + (this.faceUp < 0 ? 180 : 0)
  }
}

const TAP = 0.07 // Of the screen's short side
const TAP_MS = 350
const SWIPE = 0.13
const SWIPE_MS = 200

/**
 * Tells a quick tap from a swipe. Fingers that only rest on the screen, because
 * they are holding the phone, do neither, but they may still swipe from there.
 */
export class FingerReader {
  private readonly fingers = new Map<number, Touch[]>()

  /** A swipe goes right by `dx` and down by `dy`, as seen on the page. */
  constructor(private readonly on: { tap(downAt: number): void; swipe(dx: number, dy: number): void }) {}

  touch(e: Touch) {
    if (e.kind === 'down') return void this.fingers.set(e.id, [e])
    const path = this.fingers.get(e.id)
    if (!path) return
    path.push(e)
    const from = path.findLast((p) => e.t - p.t >= SWIPE_MS) ?? path[0]
    const dx = e.x - from.x
    const dy = e.y - from.y
    if (Math.hypot(dx, dy) > SWIPE) {
      this.fingers.delete(e.id)
      return this.on.swipe(dx, dy)
    }
    if (e.kind !== 'up') return
    this.fingers.delete(e.id)
    const far = Math.max(...path.map((p) => Math.hypot(p.x - path[0].x, p.y - path[0].y)))
    if (e.t - path[0].t < TAP_MS && far < TAP) this.on.tap(path[0].t)
  }

  clear() {
    this.fingers.clear()
  }
}
