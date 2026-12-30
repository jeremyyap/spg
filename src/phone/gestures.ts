/** One reading of the phone's sensors, in m/s². */
export interface Motion {
  t: number
  /** Movement without gravity. */
  move: Vec
  /** Gravity. Its sign differs between phones, so only its axis is used. */
  gravity: Vec
  /** How fast it turns around its x, y and z, in degrees per second. Not every phone can tell. */
  turn?: Vec
}
export type Vec = [number, number, number]

/** One finger event. Positions are in fractions of the shorter screen side. */
export interface Touch {
  t: number
  kind: 'down' | 'move' | 'up'
  id: number
  x: number
  y: number
}

/** The actions that `gestureFor` can tell. They have the names of what they do in Lo-Prep, but any game can use them. */
export const ACTIONS = ['grate', 'pound', 'pour', 'slice', 'squeeze', 'open', 'peel', 'chop'] as const
export type Action = (typeof ACTIONS)[number]

/** Watches for one action and says how far along it is, from 0 to 1. */
export interface Gesture {
  readonly progress: number
  motion?(m: Motion): void
  touch?(t: Touch): void
  /** Called every frame, for actions that need holding. */
  tick?(t: number): void
}

const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const size = (a: Vec) => Math.hypot(...a)

// Everything that decides how hard or long an action feels.
const STROKES = 6 // Three times there and back
const STROKE_FORCE = 5 // m/s²
const STROKE_GAP_MS = 90
const STROKE_MEMORY_MS = 250 // How far back to look to tell up and down from sideways
const POUR_ANGLE = 55 // degrees from where the phone was
const POUR_MS = 500
const HOLD_MS = 900
const RUB = 0.16
const CUTS = 3 // For fish and coriander alike
const SWIPE = 0.22
const PINCHES = 3
const PEEL_TURNS = 1.5

/** Counts changes of direction, whichever way the phone is held. */
class Strokes implements Gesture {
  progress = 0
  private last?: Vec
  private at = -Infinity
  private seen = 0
  /** How much of the recent movement went up and down, and how much there was in all. */
  private upDown = 0
  private all = 0
  constructor(private readonly upright: boolean) {}

  motion({ t, move, gravity }: Motion) {
    const g = size(gravity)
    const down: Vec = g > 1 ? [gravity[0] / g, gravity[1] / g, gravity[2] / g] : [0, 0, 0]
    const v = dot(move, down)
    const fade = Math.exp(-Math.max(0, t - this.seen) / STROKE_MEMORY_MS)
    this.seen = t
    this.upDown = this.upDown * fade + v * v
    this.all = this.all * fade + dot(move, move)

    // An arm swings in an arc, so at each end of a shake the phone moves the other
    // way for a moment. So the whole shake decides whether it is one or the other,
    // and only the part that goes the right way counts.
    const along: Vec = [v * down[0], v * down[1], v * down[2]]
    const way: Vec = g <= 1 ? move : this.upright ? along : [move[0] - along[0], move[1] - along[1], move[2] - along[2]]
    const force = size(way)
    if (force < STROKE_FORCE || t - this.at < STROKE_GAP_MS) return
    if (g > 1 && this.upDown > this.all / 2 !== this.upright) return
    if (this.last && dot(this.last, way) > -0.3 * force * size(this.last)) {
      // Still the same stroke. Where it is strongest says best which way it goes.
      if (force > size(this.last)) this.last = way
      return
    }
    this.last = way
    this.at = t
    this.progress = Math.min(1, this.progress + 1 / STROKES)
  }
}

/**
 * How far the phone has turned to the left since `from`, in degrees, as it looks
 * from the front. Undefined when it lies too flat to tell.
 */
export function leaning(from: Vec, now: Vec): number | undefined {
  if (Math.hypot(from[0], from[1]) < 2.5 || Math.hypot(now[0], now[1]) < 2.5) return undefined
  const turn = Math.atan2(from[1], from[0]) - Math.atan2(now[1], now[0])
  return (Math.atan2(Math.sin(turn), Math.cos(turn)) * 180) / Math.PI
}

class Pour implements Gesture {
  progress = 0
  private from?: Vec
  private last = 0

  motion({ t, gravity }: Motion) {
    if (size(gravity) < 1) return
    if (!this.from) this.from = gravity
    else {
      const cos = dot(this.from, gravity) / (size(this.from) * size(gravity))
      const angle = (Math.acos(Math.max(-1, Math.min(1, cos))) * 180) / Math.PI
      if (angle > POUR_ANGLE)
        this.progress = Math.min(1, this.progress + Math.min(100, t - this.last) / POUR_MS)
    }
    this.last = t
  }
}

/** Touch version of grating and pounding: rub without lifting. */
class Rub implements Gesture {
  progress = 0
  private turn = 0
  private way = 0
  private finger?: number
  constructor(private readonly axis: 'x' | 'y') {}

  touch(e: Touch) {
    const p = e[this.axis]
    if (e.kind === 'down') {
      if (this.finger !== undefined) return
      this.finger = e.id
      this.turn = p
      this.way = 0
    } else if (e.id !== this.finger) return
    else if (e.kind === 'up') this.finger = undefined
    else {
      const d = p - this.turn
      if (this.way && Math.sign(d) === this.way) this.turn = p // Still going the same way
      else if (Math.abs(d) >= RUB) {
        this.way = Math.sign(d)
        this.turn = p
        this.progress = Math.min(1, this.progress + 1 / STROKES)
      }
    }
  }
}

/** Touch version of pouring. */
class Hold implements Gesture {
  progress = 0
  private readonly fingers = new Set<number>()
  private last = 0

  touch(e: Touch) {
    if (e.kind === 'down') this.fingers.add(e.id)
    else if (e.kind === 'up') this.fingers.delete(e.id)
  }

  tick(t: number) {
    if (this.fingers.size && this.last)
      this.progress = Math.min(1, this.progress + Math.min(100, t - this.last) / HOLD_MS)
    this.last = t
  }
}

/** Each swipe is one cut. Lift the finger, or cut back the other way. */
class Swipes implements Gesture {
  progress = 0
  private readonly from = new Map<number, { at: number; way: number }>()
  constructor(private readonly axis: 'x' | 'y') {}

  touch(e: Touch) {
    const p = e[this.axis]
    if (e.kind === 'down') this.from.set(e.id, { at: p, way: 0 })
    const f = this.from.get(e.id)
    if (!f) return
    const d = p - f.at
    if (f.way && Math.sign(d) === f.way) f.at = p
    else if (Math.abs(d) >= SWIPE) {
      f.way = Math.sign(d)
      f.at = p
      this.progress = Math.min(1, this.progress + 1 / CUTS)
    }
    if (e.kind === 'up') this.from.delete(e.id)
  }
}

/** Two fingers moving together or apart. A thumb and finger of one hand reach far enough. */
class Pinch implements Gesture {
  progress = 0
  private readonly fingers = new Map<number, { x: number; y: number }>()
  private from = 0
  /** After each pinch, the fingers have to go back or lift before the next one. */
  private spent = false
  constructor(private readonly apart: boolean) {}

  touch(e: Touch) {
    if (e.kind === 'up') {
      this.fingers.delete(e.id)
      this.from = 0
      this.spent = false
      return
    }
    if (e.kind === 'move' && !this.fingers.has(e.id)) return
    this.fingers.set(e.id, { x: e.x, y: e.y })
    if (e.kind === 'down') this.from = 0
    if (this.fingers.size < 2) return
    // The last two, because the hand holding the phone may rest a thumb on the screen.
    const [a, b] = [...this.fingers.values()].slice(-2)
    const gap = Math.hypot(a.x - b.x, a.y - b.y)
    if (!this.from) this.from = gap
    if (this.spent) {
      const back = this.apart ? gap < this.from * 0.8 : gap > this.from * 1.25
      if (back) this.spent = false
      this.from = back ? gap : this.apart ? Math.max(this.from, gap) : Math.min(this.from, gap)
      return
    }
    const done = this.apart ? gap > this.from * 1.4 && gap > this.from + 0.14 : gap < this.from * 0.72
    if (done) {
      this.progress = Math.min(1, this.progress + 1 / PINCHES)
      this.from = gap
      this.spent = true
    } else this.from = this.apart ? Math.min(this.from, gap) : Math.max(this.from, gap)
  }
}

/** Adds up how far the finger's direction has turned, so the circle can be anywhere. */
class Circle implements Gesture {
  private turned = 0
  private at?: { x: number; y: number }
  private heading?: number
  private finger?: number

  get progress() {
    return Math.min(1, Math.abs(this.turned) / (2 * Math.PI * PEEL_TURNS))
  }

  touch(e: Touch) {
    if (e.kind === 'down') {
      if (this.finger !== undefined) return
      this.finger = e.id
      this.at = e
      this.heading = undefined
    } else if (e.id !== this.finger) return
    else if (e.kind === 'up') this.finger = undefined
    else {
      const dx = e.x - this.at!.x
      const dy = e.y - this.at!.y
      if (Math.hypot(dx, dy) < 0.03) return
      const heading = Math.atan2(dy, dx)
      if (this.heading !== undefined) {
        const turn = Math.atan2(Math.sin(heading - this.heading), Math.cos(heading - this.heading))
        // A sharp corner is a scribble, not part of a circle.
        if (Math.abs(turn) < 1.9) this.turned += turn
      }
      this.heading = heading
      this.at = e
    }
  }
}

/**
 * Makes a new gesture to watch: shaking sideways (grate) or up and down (pound), tipping
 * (pour), swiping across (slice) or down (chop), two fingers together (squeeze) or
 * apart (open), and circles (peel). Without motion, a finger stands in.
 */
export function gestureFor(action: Action, canMove: boolean): Gesture {
  switch (action) {
    case 'grate': return canMove ? new Strokes(false) : new Rub('x')
    case 'pound': return canMove ? new Strokes(true) : new Rub('y')
    case 'pour': return canMove ? new Pour() : new Hold()
    case 'slice': return new Swipes('x')
    case 'squeeze': return new Pinch(false)
    case 'open': return new Pinch(true)
    case 'peel': return new Circle()
    case 'chop': return new Swipes('y')
  }
}

/** Sums of sixths and thirds can land just under 1. */
export const isDone = (g: Gesture) => g.progress > 0.999
