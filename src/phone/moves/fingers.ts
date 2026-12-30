import { wrap } from '../../shared/maths'
import { DEG, type Touch } from './input'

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

/**
 * A finger that drags something round, such as a dial. It is the touch version of
 * turning the phone.
 */
export class DialReader {
  /** Degrees clockwise. */
  angle = 0
  private drag?: { id: number; from: number }

  /** `box` is where the dial is on the page. It says whether the dial may have turned. */
  touch(t: Touch, box: { left: number; top: number; width: number; height: number }): boolean {
    const unit = Math.min(innerWidth, innerHeight)
    const x = t.x - (box.left + box.width / 2) / unit
    const y = t.y - (box.top + box.height / 2) / unit
    const at = Math.atan2(x, -y) * DEG
    if (t.kind === 'down') this.drag ??= { id: t.id, from: at }
    if (this.drag?.id !== t.id) return false
    if (t.kind === 'up') {
      this.drag = undefined
      return false
    }
    // Close to the middle, a small move would be a big turn.
    if (Math.hypot(x, y) > 0.08) this.angle += wrap(at - this.drag.from)
    this.drag.from = at
    return true
  }

  /** Lets go. The dial stays as it is. */
  clear() {
    this.drag = undefined
  }
}

/**
 * One finger drags, and two fingers pinch or spread. While two are down nothing is
 * dragged, and after a pinch the finger that is lifted last does nothing.
 */
export class PinchReader {
  private readonly fingers = new Map<number, Touch>()
  private pinched = false

  /** A drag goes right by `dx` and down by `dy`. A `ratio` over 1 is spreading. */
  constructor(private readonly on: { drag(dx: number, dy: number): void; pinch(ratio: number): void }) {}

  touch(e: Touch) {
    const before = this.fingers.get(e.id)
    if (e.kind === 'up') {
      this.fingers.delete(e.id)
      if (!this.fingers.size) this.pinched = false
      return
    }
    if (e.kind === 'move' && !before) return
    // A third finger, such as a resting palm, changes nothing.
    if (!before && this.fingers.size === 2) return
    const gap = this.gap()
    this.fingers.set(e.id, e)
    if (this.fingers.size === 2) this.pinched = true
    if (!before) return
    if (this.fingers.size === 2) this.on.pinch(this.gap() / gap)
    else if (!this.pinched) this.on.drag(e.x - before.x, e.y - before.y)
  }

  /** Never quite zero, so that two fingers on one spot don't zoom without end. */
  private gap() {
    const [a, b] = [...this.fingers.values()]
    return a && b ? Math.max(0.05, Math.hypot(a.x - b.x, a.y - b.y)) : 1
  }

  clear() {
    this.fingers.clear()
    this.pinched = false
  }
}
