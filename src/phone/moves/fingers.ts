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
