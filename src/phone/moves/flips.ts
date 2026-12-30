import { pageSides } from '../sensors'
import { dot, size, type Motion, type Touch, type Vec } from './input'

/** Which way the phone turns over, seen by the player who holds it flat. */
export type Flip = 'away' | 'towards' | 'left' | 'right'
/** Or it goes straight up. */
export type FlipOrLift = Flip | 'lift'

export interface MoveListener {
  /** The phone has clearly left its resting place. The times are the same as for `move`. */
  start(firstSign: number, clear: number): void
  /** It went back without turning over. */
  cancel(): void
  /**
   * Two times say when a move began: the first sign of it, and when it was plain
   * to see. Hands that wait often tip a little early, so the first can be wrong.
   */
  move(move: FlipOrLift, firstSign: number, clear: number): void
  /** The words should turn round, because `over` has changed. */
  turnWords?(): void
}

// Everything that decides what counts as a move. Speed is never looked at.
const NEAR_REST = 10 // degrees; the move is timed from when the phone leaves this
const STARTED = 35
const TURNED = 120 // Far enough to be sure, before the hands finish the turn
const LIFT_HEIGHT = 0.1 // metres
const LIFT_SEEN = 0.03 // metres; by here nobody can miss it
const LIFT_TILT = 25 // degrees; tilting more than this is a flip
const CALM = 35 // degrees per second
const CALM_MS = 220
const TRUST_MS = 120_000 // How long following the phone's turns stays exact enough
const LANDED_MS = 1500 // By now a flip that was under way is over
const FLAT = 0.6 // how much of "up" goes through the screen, from 0 to 1

const times = (a: Vec, k: number): Vec => [a[0] * k, a[1] * k, a[2] * k]
const plus = (a: Vec, b: Vec): Vec => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
const cross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const unit = (a: Vec): Vec => times(a, 1 / (size(a) || 1))
const angle = (a: Vec, b: Vec) => (Math.acos(Math.max(-1, Math.min(1, dot(a, b)))) * 180) / Math.PI

/** Turns `v` around `axis` by `a` radians. */
function turned(v: Vec, axis: Vec, a: number): Vec {
  const c = Math.cos(a)
  return plus(plus(times(v, c), times(cross(axis, v), Math.sin(a))), times(axis, dot(axis, v) * (1 - c)))
}

/**
 * Tells flips and lifts apart from the phone's sensors. It follows where the
 * player's "up" and "right" are, seen from the phone, because both change
 * places every time the phone turns over.
 */
export class FlipReader {
  private up: Vec = [0, 0, 1]
  private right: Vec = [0, -1, 0]
  /** The phone's long side, which always points from hand to hand. */
  private long: Vec = [0, 1, 0]
  /** True until the first move, while the player can still read the screen. */
  private fresh = true
  /** The words are shown upside down on the page. */
  over = false
  private askedAt = 0
  private lifts = true
  /** It has just read moves, so it knows left from right, and only has to follow the phone. */
  private proven = false
  private movedAt = 0
  private placed = false
  /** 1 or -1: some phones report gravity upside down. */
  private sign = 0
  private faceUp = 0
  private armed = false
  private last = 0

  private rest?: Vec
  private calmSince = 0
  private flatSince = 0
  private leftRest = 0
  private started = false
  /** A move may have begun, so a tip no longer says how the phone is held. */
  private tipping = false
  private aroundRight = 0
  private aroundForward = 0

  private speed = 0
  private height = 0
  private pushed = 0
  private liftFrom = 0
  private liftClear = 0
  private clearAt = 0

  /**
   * `screenRight` gives the right-hand side of the page, seen from the phone, which
   * is only the first guess. `text` is the same for the words that say how to hold it.
   */
  constructor(private readonly on: MoveListener, private readonly screenRight = pageSides) {}

  /**
   * The player may look at the screen and change grip again, so follow that until the
   * next move. Someone who still holds the phone from the last round gets the words
   * their way round. After that the words stay, so that people can go by them.
   */
  calibrate() {
    this.over = false
    this.over = this.wordsAreOver()
    this.askedAt = this.last
    this.fresh = true
    this.rest = undefined
    this.disarm()
  }

  /** The player's moves keep coming out exactly the wrong way round. */
  swapSides() {
    this.right = times(this.right, -1)
  }

  /** Without `lifts`, raising the phone does nothing, so hands may still be getting into place. */
  arm(lifts = true) {
    this.armed = true
    this.lifts = lifts
    this.speed = this.height = 0
  }

  disarm() {
    this.armed = this.started = this.tipping = false
  }

  motion({ t, move, gravity, turn }: Motion) {
    // After a gap, such as a locked phone, it may be held in any way.
    if (t - this.last > 1000 || t - this.movedAt > TRUST_MS) this.proven = false
    const dt = Math.max(0, Math.min(0.25, (t - this.last) / 1000))
    this.last = t
    const pull = size(gravity)
    if (!turn || pull < 1) return
    const rate = size(turn)

    const felt = this.feelUp(gravity, pull)
    const spin = unit(turn)
    const a = (-rate * dt * Math.PI) / 180
    this.up = turned(this.up, spin, a)
    this.right = turned(this.right, spin, a)
    const trust = rate > 90 ? 0.01 : 0.1
    this.up = unit(plus(times(this.up, 1 - trust), times(felt, trust)))
    this.square()

    this.findRest(t, rate)
    if (!this.rest) return
    const tilt = angle(this.up, this.rest)
    const tipping = this.armed && tilt >= NEAR_REST
    if (this.fresh && tipping && !this.tipping) this.settleSides()
    this.tipping = tipping
    this.aroundRight += dot(turn, this.right) * dt
    this.aroundForward += dot(turn, cross(this.up, this.right)) * dt
    if (tilt < NEAR_REST) {
      this.leftRest = t
      this.aroundRight = this.aroundForward = 0
    }
    if (!this.armed) return

    if (!this.started && tilt > STARTED) {
      this.started = true
      this.clearAt = t
      this.on.start(this.leftRest, t)
    } else if (this.started && tilt < NEAR_REST) {
      this.started = false
      this.on.cancel()
    }
    if (tilt > TURNED) this.finish(this.direction(), this.leftRest, this.clearAt)
    else if (this.lifts) this.watchLift(t, dt, tilt, dot(move, gravity) / pull)
  }

  private direction(): Flip {
    if (Math.abs(this.aroundRight) > Math.abs(this.aroundForward)) return this.aroundRight > 0 ? 'towards' : 'away'
    return this.aroundForward > 0 ? 'right' : 'left'
  }

  private finish(move: FlipOrLift, from: number, clear: number) {
    this.disarm()
    this.fresh = false
    this.proven = true
    this.movedAt = this.last
    if (move !== 'lift') this.rest = undefined
    this.calmSince = this.flatSince = this.last
    this.on.move(move, from, clear)
  }

  /**
   * Which way is up. The sign is settled before the first move, while the player
   * reads the screen, and then kept: later the phone may well lie face down.
   */
  private feelUp(gravity: Vec, pull: number): Vec {
    if (!this.proven && !this.armed && this.fresh) this.faceUp = this.faceUp * 0.99 + gravity[2] / pull
    const sign = this.faceUp < 0 ? -1 : 1
    const felt = times(gravity, sign / pull)
    if (!this.placed || sign !== this.sign) {
      this.up = felt
      const { right, long } = this.screenRight()
      this.right = right
      this.long = long
      this.square()
      this.placed = true
      this.sign = sign
    }
    return felt
  }

  /**
   * The first move is starting. Players are told to hold the phone so that its words
   * face them, so the words say which side is right. If the screen is face down
   * nobody can read them, and following the phone has to do.
   */
  private settleSides() {
    this.right = this.up[2] > 0 ? this.words() : times(this.long, dot(this.right, this.long) < 0 ? -1 : 1)
    this.square()
  }

  private wordsAreOver() {
    return this.proven && this.up[2] > FLAT && dot(this.right, this.words()) < -0.8
  }

  /** The right-hand side of the words, seen from the phone. */
  private words(): Vec {
    return times(this.screenRight().text, this.over ? -1 : 1)
  }

  private square() {
    this.right = unit(plus(this.right, times(this.up, -dot(this.right, this.up))))
  }

  /** The phone rests when it is roughly flat and the hands are still. */
  private findRest(t: number, rate: number) {
    const flat = Math.abs(this.up[2]) > FLAT
    if (!flat) this.flatSince = t
    if (!flat || rate > CALM) this.calmSince = t
    const settled = t - this.calmSince > CALM_MS || (!this.rest && t - this.flatSince > 700)
    if (!settled) return
    this.rest = this.up
    // The words came up in the middle of a flip, and now they are upside down.
    if (this.fresh && !this.over && t - this.askedAt < LANDED_MS && this.wordsAreOver()) {
      this.over = true
      this.on.turnWords?.()
    }
    // The long side goes from hand to hand, which removes any drift. Between moves the
    // phone may also be upright, to tap a button, so only when it is close.
    if (Math.abs(dot(this.right, this.long)) > 0.8) {
      this.right = times(this.long, dot(this.right, this.long) < 0 ? -1 : 1)
      this.square()
    }
  }

  private watchLift(t: number, dt: number, tilt: number, pushUp: number) {
    if (Math.abs(pushUp) > 0.25) {
      this.speed += pushUp * dt
      this.pushed = t
    }
    // Small errors add up, so upward speed fades. Downward speed is kept until the
    // hands stop, or the braking at the end of the way down would look like a lift.
    if (this.speed > 0) this.speed *= Math.exp(-dt / 0.9)
    else if (t - this.pushed > 700) this.speed = 0
    if (this.speed < 0.03 || tilt > LIFT_TILT) {
      this.height = 0
      this.liftFrom = this.liftClear = t
      return
    }
    if (this.height < LIFT_SEEN) this.liftClear = t
    this.height += this.speed * dt
    if (this.height > LIFT_HEIGHT && this.speed > 0.1) this.finish('lift', this.liftFrom, this.liftClear)
  }
}

const SWIPE = 0.16
const TAP = 0.05
const TAP_MS = 450

/** The touch version of `FlipReader`: swipe the way the phone would turn, and tap to lift. */
export class FlipSwipeReader {
  private armed = false
  private finger?: Touch
  constructor(private readonly on: Pick<MoveListener, 'move'>) {}

  arm() {
    this.armed = true
  }

  disarm() {
    this.armed = false
    this.finger = undefined
  }

  touch(e: Touch) {
    if (e.kind === 'down') {
      if (!this.finger) this.finger = e
      return
    }
    const from = this.finger
    if (!from || e.id !== from.id) return
    const dx = e.x - from.x
    const dy = e.y - from.y
    if (Math.hypot(dx, dy) > SWIPE) this.finish(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy < 0 ? 'away' : 'towards', from.t, e.t)
    else if (e.kind === 'up') {
      this.finger = undefined
      if (Math.hypot(dx, dy) < TAP && e.t - from.t < TAP_MS) this.finish('lift', from.t, from.t)
    }
  }

  private finish(move: FlipOrLift, at: number, clear: number) {
    // Without a finger, the rest of this swipe does nothing.
    this.finger = undefined
    if (!this.armed) return
    this.armed = false
    this.on.move(move, at, clear)
  }
}
