import type { Motion, Vec } from './moves/input'

type AskForMotion = { requestPermission?: () => Promise<'granted' | 'denied'> }

const vec = (a: DeviceMotionEventAcceleration | null): Vec | null =>
  a && a.x !== null ? [a.x, a.y ?? 0, a.z ?? 0] : null

/** The phone's motion sensors, split into movement and gravity. */
export class Sensors {
  private heard = false
  /** Whether this phone can feel itself turning. Cheaper ones may lack the sensor. */
  canTurn = false
  private gravity: Vec = [0, 0, 0]
  onMotion?: (m: Motion) => void

  /** Must be called from a tap, because iPhones only ask for motion access then. */
  async start(): Promise<boolean> {
    if (typeof DeviceMotionEvent === 'undefined') return false
    const ask = (DeviceMotionEvent as unknown as AskForMotion).requestPermission
    if (ask && (await ask.call(DeviceMotionEvent).catch(() => 'denied')) !== 'granted') return false
    window.addEventListener('devicemotion', this.read)
    // Laptops have the event but no sensor, so wait for a real reading.
    for (let i = 0; i < 10 && !this.heard; i++) await new Promise((r) => setTimeout(r, 100))
    if (!this.heard) this.stop()
    return this.heard
  }

  stop() {
    window.removeEventListener('devicemotion', this.read)
  }

  /** The first drafts of the standard had these in another order, but every browser uses x, y, z. */
  private turn(r: DeviceMotionEventRotationRate | null): Vec | undefined {
    return r && r.alpha !== null ? [r.alpha, r.beta ?? 0, r.gamma ?? 0] : undefined
  }

  private read = (e: DeviceMotionEvent) => {
    const total = vec(e.accelerationIncludingGravity)
    let move = vec(e.acceleration)
    if (!total) return
    if (move) this.gravity = [total[0] - move[0], total[1] - move[1], total[2] - move[2]]
    else {
      // Some phones only give the total. Gravity is the part that changes slowly.
      const k = this.heard ? 0.08 : 1
      this.gravity = this.gravity.map((g, i) => g + (total[i] - g) * k) as Vec
      move = [total[0] - this.gravity[0], total[1] - this.gravity[1], total[2] - this.gravity[2]]
    }
    this.heard = true
    if (e.rotationRate && e.rotationRate.alpha !== null) this.canTurn = true
    // The event's own time stays right when the page is busy and gets it late.
    const now = performance.now()
    const t = Math.abs(now - e.timeStamp) < 1000 ? e.timeStamp : now
    this.onMotion?.({ t, move, gravity: this.gravity, turn: this.turn(e.rotationRate) })
  }
}

/** The right-hand side of the page, seen from the phone: x is right and y is up when it is held upright. */
export function pageRight(): Vec {
  // Some iPhones have `screen.orientation.angle` the other way round. The older one is the same everywhere.
  const angle = ((window as { orientation?: number }).orientation ?? screen.orientation?.angle ?? 0) + 360
  return ([[1, 0, 0], [0, -1, 0], [-1, 0, 0], [0, 1, 0]] as Vec[])[Math.round(angle / 90) % 4]
}

/**
 * The right-hand side of the page and of its sideways text, and the phone's long
 * side, seen from the phone: x is right and y is up when it is held upright.
 */
export function pageSides(): { right: Vec; long: Vec; text: Vec } {
  const right = pageRight()
  // The page and its angle don't change at the same moment, so only believe a wide page that is on its side.
  const wide = innerWidth > innerHeight && right[1] !== 0
  // An upright page turns its text a quarter to the right. See `.turned`.
  return { right, long: [0, 1, 0], text: wide ? right : [0, -1, 0] }
}

/** Reports every finger on the page, except on buttons and fields. */
export function watchFingers(on: (e: { t: number; kind: 'down' | 'move' | 'up'; id: number; x: number; y: number }) => void) {
  const down = new Set<number>()
  const send = (kind: 'down' | 'move' | 'up') => (e: PointerEvent) => {
    if (kind === 'down') {
      if ((e.target as Element).closest('button, input')) return
      down.add(e.pointerId)
    } else if (!down.has(e.pointerId)) return
    if (kind === 'up') down.delete(e.pointerId)
    const unit = Math.min(innerWidth, innerHeight)
    on({ t: performance.now(), kind, id: e.pointerId, x: e.clientX / unit, y: e.clientY / unit })
  }
  window.addEventListener('pointerdown', send('down'))
  window.addEventListener('pointermove', send('move'))
  window.addEventListener('pointerup', send('up'))
  window.addEventListener('pointercancel', send('up'))
}
