import { gestureFor, type Gesture, type Motion, type Touch } from '../../phone/gestures'
import type { Move } from './moves'

const SWIPE = 0.25
const TAPS = 8
/** How fast the phone has to go up or down to be raised, in m/s. */
const RAISE = 0.5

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
    this.speed = this.speed * Math.exp(-dt / 0.5) + along * dt
    this.progress = Math.max(this.progress, Math.min(1, Math.abs(this.speed) / RAISE))
  }
}

export function readerFor(move: Move, canMove: boolean): Gesture {
  switch (move) {
    case 'turn': return new Swipe(false)
    case 'soup': return gestureFor('pour', canMove)
    case 'stir': return gestureFor('peel', canMove)
    case 'boil': return new Taps()
    case 'yamseng': return canMove ? new Raise() : new Swipe(true)
  }
}
