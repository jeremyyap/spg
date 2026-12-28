import { el } from '../../shared/dom'
import type { BakKwaPhoneMsg, BakKwaTvMsg } from '../../shared/protocol'
import type { Synth } from '../../shared/synth'
import type { Motion, Touch, Vec } from '../lo-hei/gestures'
import { FlipReader, SwipeReader } from './flips'
import type { Move } from './rules'

export interface PhoneScreen {
  show(name: string, ...children: (Node | string)[]): void
  send(m: BakKwaPhoneMsg): void
  /** Whether this phone can feel itself turning. If not, swipes stand in. */
  canFlip(): boolean
  sound: Synth
}

/**
 * The right-hand side of the page and of its sideways text, and the phone's long
 * side, seen from the phone: x is right and y is up when it is held upright.
 */
function screenRight(): { right: Vec; long: Vec; text: Vec } {
  // Some iPhones have `screen.orientation.angle` the other way round. The older one is the same everywhere.
  const angle = ((window as { orientation?: number }).orientation ?? screen.orientation?.angle ?? 0) + 360
  const right = ([[1, 0, 0], [0, -1, 0], [-1, 0, 0], [0, 1, 0]] as Vec[])[Math.round(angle / 90) % 4]
  // The page and its angle don't change at the same moment, so only believe a wide page that is on its side.
  const wide = innerWidth > innerHeight && right[1] !== 0
  // An upright page turns its text a quarter to the right. See `.turned`.
  return { right, long: [0, 1, 0], text: wide ? right : [0, -1, 0] }
}

/** Bak Kwa Grill on the phone. It only says which moves were made, and when. */
export class BakKwaPhone {
  private step = -1
  private sideAt = 0
  private playing = false
  private practising = false
  private readonly flips: FlipReader
  private readonly swipes: SwipeReader
  private timers: number[] = []
  private sizzle?: (gain: number) => void

  constructor(private readonly host: PhoneScreen) {
    const move = (m: Move, at: number, clear: number) => this.moved(m, at, clear)
    this.flips = new FlipReader({
      move,
      start: (at, clear) => this.playing && host.send({ t: 'bk-moving', step: this.step, on: true, ...this.times(at, clear) }),
      cancel: () => this.playing && host.send({ t: 'bk-moving', step: this.step, on: false }),
      turnWords: () => document.querySelector('.flat.turned')?.classList.add('over'),
    }, screenRight)
    this.swipes = new SwipeReader({ move })
    // A page that turns brings the words round by itself.
    // This also fires for half a turn, when the page stays wide.
    window.addEventListener('orientationchange', () => {
      this.flips.over = false
      document.querySelector('.flat.over')?.classList.remove('over')
    })
  }

  stop() {
    this.rest()
    this.practising = false
  }

  /** What the phone shows during the practice slice. */
  practise(): HTMLElement {
    this.practising = true
    this.flips.calibrate()
    return this.hint()
  }

  /** The countdown, while the hands find their place. */
  getReady(clock: HTMLElement): HTMLElement {
    this.flips.calibrate()
    return this.flat(el('p', { class: 'small' }, this.host.canFlip() ? 'Turn me so you can read this. Hold me flat, a hand on each end.' : 'Get ready to swipe'), clock)
  }

  motion(m: Motion) {
    if (this.host.canFlip()) this.flips.motion(m)
  }

  touch(t: Touch) {
    if (!this.host.canFlip()) this.swipes.touch(t)
  }

  on(m: BakKwaTvMsg) {
    switch (m.t) {
      case 'bk-hold':
        this.rest()
        this.flips.calibrate()
        return this.host.show('grill', this.hint())
      case 'bk-side': {
        this.rest()
        this.playing = true
        this.step = m.step
        this.sideAt = performance.now() - m.elapsed
        this.after(m.lock - m.elapsed, () => {
          this.flips.arm(!m.first)
          this.swipes.arm()
        })
        this.startSounds(m)
        if (!this.practising && document.body.dataset.screen !== 'grill') this.host.show('grill', this.hint())
        return
      }
      case 'bk-swap':
        return this.flips.swapSides()
      case 'bk-rest':
        this.rest()
        return this.host.show('look', el('p', { class: 'big' }, 'Look up'))
    }
  }

  private moved(move: Move, at: number, clear: number) {
    if (!this.playing) return
    const step = this.step
    const times = this.times(at, clear)
    this.rest()
    this.host.send({ t: 'bk-move', step, move, ...times })
    this.host.sound.hiss(3600, 1500, 0.25, 0.4)
  }

  private times(at: number, clear: number) {
    return { ms: Math.round(at - this.sideAt), clear: Math.round(clear - this.sideAt), ago: Math.round(performance.now() - clear) }
  }

  private rest() {
    this.playing = false
    this.flips.disarm()
    this.swipes.disarm()
    this.timers.forEach((t) => window.clearTimeout(t))
    this.timers = []
    this.sizzle?.(0)
    this.sizzle = undefined
  }

  private after(ms: number, run: () => void) {
    this.timers.push(window.setTimeout(run, Math.max(0, ms)))
  }

  /** The slice sizzles in your hands, with a ting when it is perfect. */
  private startSounds(m: { elapsed: number; perfect: number; late: number; burnt: number }) {
    const { sound } = this.host
    const sizzle = (this.sizzle = sound.sizzle(0.12))
    const at = (ms: number, run: () => void) => ms > m.elapsed && this.after(ms - m.elapsed, run)
    at(m.perfect * 0.6, () => sizzle(0.25))
    at(m.perfect, () => {
      sizzle(0.4)
      sound.tone(2093, 2093, 0.5, 0.3, 'triangle')
      sound.tone(3136, 3136, 0.4, 0.15, 'triangle')
    })
    at(m.late, () => sizzle(0.7))
    at(m.burnt, () => sound.hiss(300, 1200, 0.5, 0.5))
    // Nobody is flipping this one, so the phone may have been put down.
    at(m.burnt + 3000, () => sizzle(0))
  }

  // ---- Screens ----

  private hint() {
    return this.host.canFlip()
      ? this.flat(el('p', { class: 'big' }, 'Turn me so you can read this'), el('p', { class: 'small' }, 'Hold me flat and tight, a hand on each end, and watch the TV.'))
      : this.flat(el('div', { class: 'swipe-slice' }), el('p', { class: 'small' }, 'Swipe the way the arrow points. Tap to lift.'))
  }

  /** Text for a phone that is held sideways, unless it is only swiped. */
  private flat(...children: Node[]) {
    return el('div', { class: !this.host.canFlip() ? 'flat' : this.flips.over ? 'flat turned over' : 'flat turned' }, ...children)
  }
}
