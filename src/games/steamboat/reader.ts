import { gestureFor, type Gesture, type Motion, type Touch } from '../lo-hei/gestures'
import type { Move } from './moves'

const SWIPE = 0.25
const TAPS = 8
/** Everyone needs a moment to put their finger down before the photo. */
export const SETTLE_MS = 900
/** Freezing takes until here, just before time runs out. */
export const FREEZE_MS = 2700
/** More movement than this spoils the photo, in m/s². A hand always shakes a little. */
const WOBBLE = 3.2
/** How fast the phone has to go up or down to be raised, in m/s. */
const RAISE = 1.1

/** One swipe, sideways or up. */
class Swipe implements Gesture {
  progress = 0
  private readonly from = new Map<number, Touch>()
  constructor(private readonly up: boolean) {}
  touch(e: Touch) {
    if (e.kind === 'down') this.from.set(e.id, e)
    const f = this.from.get(e.id)
    if (!f) return
    const [x, y] = [Math.abs(e.x - f.x), f.y - e.y]
    if (this.up ? y > SWIPE && y > x : x > SWIPE && x > Math.abs(y)) this.progress = 1
    if (e.kind === 'up') this.from.delete(e.id)
  }
}

class Taps implements Gesture {
  progress = 0
  touch(e: Touch) {
    if (e.kind === 'down') this.progress = Math.min(1, this.progress + 1 / TAPS + 1e-6)
  }
}

/** Not moving and not touching. Moving starts nothing over: the photo is spoilt. */
class Freeze implements Gesture {
  progress = 0
  spoilt = false
  private start?: number
  motion({ t, move }: Motion) {
    if (this.settled(t) && Math.hypot(...move) > WOBBLE) this.spoilt = true
  }
  touch(e: Touch) {
    if (e.kind !== 'up' && this.settled(e.t)) this.spoilt = true
  }
  private settled(t: number) {
    return this.start !== undefined && t - this.start > SETTLE_MS
  }
  tick(t: number) {
    this.start ??= t
    if (!this.spoilt) this.progress = Math.min(1, (t - this.start) / FREEZE_MS)
  }
}

/** A push up or down. Which of the two can't be told on every phone, but nobody toasts downwards. */
class Raise implements Gesture {
  progress = 0
  private speed = 0
  private last?: number
  motion({ t, move, gravity }: Motion) {
    const g = Math.hypot(...gravity)
    const dt = this.last === undefined ? 0 : Math.min(0.05, Math.max(0, (t - this.last) / 1000))
    this.last = t
    if (g < 1) return
    const along = (move[0] * gravity[0] + move[1] * gravity[1] + move[2] * gravity[2]) / g
    // It leaks away, so that small errors don't add up to a toast.
    this.speed = this.speed * Math.exp(-dt / 0.35) + along * dt
    this.progress = Math.max(this.progress, Math.min(1, Math.abs(this.speed) / RAISE))
  }
}

export function readerFor(move: Move, canMove: boolean): Gesture & { spoilt?: boolean } {
  switch (move) {
    case 'turn': return new Swipe(false)
    case 'soup': return gestureFor('pour', canMove)
    case 'stir': return gestureFor('peel', canMove)
    case 'boil': return new Taps()
    case 'photo': return new Freeze()
    case 'yamseng': return canMove ? new Raise() : new Swipe(true)
  }
}
