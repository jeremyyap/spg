import { about, between, degrees, mul, part, STILL, turn, unit, type Quat } from '../../shared/quat'
import { pageRight, pageSides } from '../sensors'
import { dot, size, type Motion, type Touch, type Vec } from './input'

// Everything that decides how the turning is read. Speed is never looked at.
const NEAR = 25 // degrees from how it was held. Resting there slowly becomes how it is held now
const REST_RATE = 8 // degrees per second
const REST_S = 0.9
const TRUST = 0.05 // How much each reading of gravity counts, against the turning itself
const TRUST_FAST = 0.008 // The same while it turns fast, because swinging feels like gravity too
const FAST = 120 // degrees per second
const FACING = 42 // degrees; the player can still read the screen
const CALM = 70 // degrees per second; slow enough to press something on purpose
const PATIENCE_MS = 800 // How long centring waits for a phone that is still being turned

const cross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]

/**
 * Follows a phone that is turned freely, any way and all the way round, like
 * something in the player's hands. `pose` says how it is turned from the way it was
 * held at the last `recentre`: x is the player's right, y is up along the screen,
 * and z comes out of the screen towards them.
 *
 * Gravity keeps two of the three directions right for good. Only turning around the
 * vertical can drift, which is why a game should call `recentre` whenever it
 * knows that the player looks straight at the screen, such as after a tap.
 */
export class PoseReader {
  pose: Quat = STILL
  /** The right-hand side of the screen as it is held, seen from the phone. */
  private right: Vec = [0, -1, 0]
  /** Where gravity's axis was when it was last centred. Its sign differs between phones, but not in between. */
  private up?: Vec
  private felt: Vec = [0, 0, 1]
  private rate = 0
  private last = -Infinity
  private waiting = true
  private askedAt?: number

  /** `sides` gives the right-hand side of the page, and of the words that say how to hold a phone sideways. */
  constructor(private readonly sides: () => { right: Vec; text: Vec } = () => ({ right: pageRight(), text: pageSides().text })) {}

  /** However the phone is held now is how the player looks at it. */
  recentre() {
    this.waiting = true
    this.askedAt = undefined
    this.pose = STILL
    this.rate = 0
  }

  /** The player can read the screen, and isn't in the middle of a turn. */
  get readable() {
    return between(turn(this.pose, [0, 0, 1]), [0, 0, 1]) < FACING && this.rate < CALM
  }

  motion({ t, gravity, turn: rates }: Motion) {
    const gap = (t - this.last) / 1000
    this.last = t
    const pull = size(gravity)
    if (!rates || pull < 1) return
    this.felt = gravity.map((v) => v / pull) as Vec
    // After a gap, such as a locked phone, it may be held in any way.
    if (this.waiting || gap > 1) {
      this.askedAt ??= t
      if (size(rates) > CALM && t - this.askedAt < PATIENCE_MS) return void (this.waiting = true)
      return this.centre()
    }

    this.rate = size(rates)
    this.pose = unit(mul(this.pose, about(this.seen(rates), this.rate * gap)))
    const now = turn(this.pose, this.seen(this.felt))
    const off = between(now, this.up!)
    this.pose = unit(mul(about(cross(now, this.up!), off * (this.rate > FAST ? TRUST_FAST : TRUST)), this.pose))

    if (this.rate < REST_RATE && degrees(this.pose) < NEAR) {
      this.pose = part(this.pose, STILL, Math.min(1, gap / REST_S))
      this.up = turn(this.pose, this.seen(this.felt))
    }
  }

  private centre() {
    this.waiting = false
    this.askedAt = undefined
    const { right, text } = this.sides()
    const [x, y] = this.felt
    // Someone who holds it upright anyway should still get their own left and right.
    this.right = Math.abs(y) > 0.5 && Math.abs(y) > 2 * Math.abs(x) && Math.abs(right[0]) === 1 ? right : text
    this.pose = STILL
    this.rate = 0
    this.up = this.seen(this.felt)
  }

  /** From the phone's own directions to the ones of the screen as it is held. */
  private seen(v: Vec): Vec {
    return [dot(v, this.right), dot(v, cross([0, 0, 1], this.right)), v[2]]
  }
}

const HALF_TURN = 0.75 // of the shorter side of the screen

/** The touch version of `PoseReader`: a finger rolls the thing over, like a ball. */
export class PoseDragReader {
  pose: Quat = STILL
  private finger?: Touch

  recentre() {
    this.pose = STILL
  }

  /** Forgets a finger that is still down. */
  clear() {
    this.finger = undefined
  }

  /** Returns whether it has turned. */
  touch(e: Touch): boolean {
    if (e.kind === 'down') {
      this.finger ??= e
      return false
    }
    const from = this.finger
    if (from?.id !== e.id) return false
    this.finger = e.kind === 'up' ? undefined : e
    const dx = e.x - from.x
    const dy = e.y - from.y
    if (!dx && !dy) return false
    this.pose = unit(mul(about([dy, dx, 0], (Math.hypot(dx, dy) / HALF_TURN) * 180), this.pose))
    return true
  }
}
