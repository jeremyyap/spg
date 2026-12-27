import type { Motion, Vec } from '../games/lo-hei/gestures'

type AskForMotion = { requestPermission?: () => Promise<'granted' | 'denied'> }

const vec = (a: DeviceMotionEventAcceleration | null): Vec | null =>
  a && a.x !== null ? [a.x, a.y ?? 0, a.z ?? 0] : null

/** The phone's motion sensors, split into movement and gravity. */
export class Sensors {
  private heard = false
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
    this.onMotion?.({ t: performance.now(), move, gravity: this.gravity })
  }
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
  // Stops iPhones from zooming the page when two fingers pinch.
  document.addEventListener('gesturestart', (e) => e.preventDefault())
  document.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false })
}
