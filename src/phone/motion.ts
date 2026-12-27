import { shakeHeight } from '../games/lo-hei/rules'

type AskForMotion = { requestPermission?: () => Promise<'granted' | 'denied'> }

/** Evens out spikes, so that one knock on the phone isn't a perfect toss. */
const SMOOTHING_MS = 45
const GRAVITY = 9.81

/** Turns phone movement into toss heights. */
export class Shaker {
  private level = 0
  private peak = 0
  private last = 0
  private heard = false
  onLevel?: (height: number) => void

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

  /** Starts a fresh toss. */
  reset() {
    this.peak = 0
  }

  get height() {
    return shakeHeight(this.peak)
  }

  private read = (e: DeviceMotionEvent) => {
    const free = e.acceleration
    const heavy = e.accelerationIncludingGravity
    let size: number
    if (free && free.x !== null) size = Math.hypot(free.x, free.y ?? 0, free.z ?? 0)
    else if (heavy && heavy.x !== null)
      size = Math.abs(Math.hypot(heavy.x, heavy.y ?? 0, heavy.z ?? 0) - GRAVITY)
    else return
    this.heard = true
    const now = performance.now()
    const dt = Math.min(100, now - this.last)
    this.last = now
    this.level += (size - this.level) * (1 - Math.exp(-dt / SMOOTHING_MS))
    this.peak = Math.max(this.peak, this.level)
    this.onLevel?.(shakeHeight(this.level))
  }
}
