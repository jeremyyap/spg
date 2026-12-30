import { size, type Motion, type Touch } from './input'

const HARD_SHAKE = 22 // m/s²
const FAST_RUB = 0.004 // Of the screen's short side, per ms

/** How hard someone is shaking the phone right now, or rubbing the screen, from 0 to 1. */
export class ForceMeter {
  private force = 0
  private last?: Touch

  motion(m: Motion) {
    this.push(size(m.move) / HARD_SHAKE)
  }

  /** The touch version. Give it every touch, or only those of a phone without motion. */
  touch(t: Touch) {
    if (t.kind === 'move' && this.last) this.push(Math.hypot(t.x - this.last.x, t.y - this.last.y) / Math.max(4, t.t - this.last.t) / FAST_RUB)
    this.last = t
  }

  private push(force: number) {
    this.force += (Math.min(1, force) - this.force) * 0.25
  }

  /** The force now. Call this a few times a second, because it fades each time. */
  read(): number {
    const now = this.force
    this.force *= 0.8
    return now
  }

  clear() {
    this.force = 0
  }
}
