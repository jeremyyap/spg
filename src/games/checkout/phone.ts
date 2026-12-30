import './checkout.css'
import { el } from '../../shared/dom'
import type { PhoneGame, PhoneScreen } from '../../phone/game'
import type { Motion, Touch } from '../../phone/moves/input'
import { gestureFor, isDone, type Gesture } from '../../phone/moves/gestures'
import { PoseDragReader, PoseReader } from '../../phone/moves/pose'
import { degrees, mul, STILL, type Quat } from '../../shared/quat'
import { sign, vegPicture } from './art'
import type { CheckoutPhoneMsg, CheckoutTvMsg } from './messages'
import type { Extra } from './products'
import { VEGETABLES } from './vegetables'

/** The TV hears how the phone is turned at most this often. */
const TELL_MS = 33
/** Before the phone says how to do an extra move, like the TV. */
const HINT_MS = 3000
/** The end of turning the phone shouldn't count as raising it. */
const SETTLE_MS = 250
const MOVES = {
  shake: { movement: 'shake', times: 6, text: 'Shake me!', touch: 'Rub the screen!' },
  smooth: { movement: 'spread', times: 2, text: 'Spread two fingers', touch: 'Spread two fingers' },
  raise: { movement: 'raise', times: undefined, text: 'Raise me!', touch: 'Swipe up!' },
} as const
/** A longer press is a hand that holds the phone. */
const TAP_MS = 500
/** Fingers that were on their way when the buttons came up. */
const NEW_MS = 150

/**
 * Check Me Out on the phone. The phone is the item, but what it looks like is only
 * on the TV. Nothing on the screen can be pressed until there is a vegetable.
 */
export class CheckoutPhone implements PhoneGame {
  readonly usesMotion = true
  readonly readyInside = true
  private playing = false
  private n = -1
  private choices?: number[]
  private told: { at: number; q?: Quat } = { at: 0 }
  private readonly held = new PoseReader()
  /** The touch version. */
  private readonly dragged = new PoseDragReader()
  /** What the practice shows above its Ready button. */
  private practice?: HTMLElement
  /** Until the player holds the phone sideways, turning it means nothing. */
  private gripped = false
  private buttons?: HTMLElement
  /** The extra move that is needed right now. */
  private work?: { what: Extra; gesture: Gesture; sent: number; from: number }
  private hintTimer = 0
  private readonly fingers = new Set<number>()

  constructor(private readonly host: PhoneScreen<CheckoutPhoneMsg>) {}

  stop() {
    this.playing = this.gripped = false
    this.practice = this.buttons = this.choices = undefined
    this.dragged.clear()
    this.fingers.clear()
    this.endWork()
  }

  lobby() {
    return this.host.canFlip() ? 'Your phone is the item. You’ll turn it with both hands.' : 'Drag to turn the item.'
  }

  practise(): HTMLElement {
    this.stop()
    this.gripped = !this.host.canFlip()
    this.practice = el('div', { class: 'co-stage' })
    this.draw()
    return this.flat('co-practice', this.practice)
  }

  /** The countdown, while the hands find their place. */
  getReady(clock: HTMLElement): HTMLElement {
    return this.flat('', el('p', { class: 'small' }, this.host.canFlip() ? 'Turn me so you can read this. Hold me up, a hand on each end.' : 'Get ready to drag'), clock)
  }

  on(m: CheckoutTvMsg) {
    if (m.t !== 'co-item') return
    if (!this.playing) {
      // The first one, or the phone has just come back. The player looks at the screen.
      this.playing = true
      this.told = { at: 0 }
      this.recentre()
      if (!this.practice) this.gripped = true
    }
    this.n = m.n
    this.choices = m.choices
    this.endWork()
    if (m.work) this.startWork(m.work)
    if (m.beep) this.host.sound.tone(1320, 1320, 0.12, 0.3, 'square')
    this.draw()
    this.tell()
  }

  motion(m: Motion) {
    if (!this.playing || !this.host.canFlip()) return
    this.held.motion(m)
    if (this.working()) {
      this.work!.gesture.motion?.(m)
      this.tellWork()
    }
    this.buttons?.classList.toggle('shut', !this.held.readable)
    this.tell()
  }

  touch(t: Touch) {
    if (!this.playing) return
    if (t.kind === 'down') this.fingers.add(t.id)
    else if (t.kind === 'up') this.fingers.delete(t.id)
    if (this.work) {
      // A finger that comes down too early still has to be there for the second one.
      if (this.working() || t.kind !== 'move') this.work.gesture.touch?.(t)
      this.tellWork()
    }
    if (this.host.canFlip()) return
    // One finger turns the item, unless it is busy with something else.
    if (this.fingers.size > 1 || (this.work && this.work.what !== 'smooth')) return this.dragged.clear()
    if (this.dragged.touch(t)) this.tell()
  }

  private startWork(what: Extra) {
    const { movement, times } = MOVES[what]
    this.work = { what, gesture: gestureFor(movement, this.host.canFlip(), times), sent: 0, from: performance.now() + (what === 'raise' ? SETTLE_MS : 0) }
    this.hintTimer = window.setTimeout(() => this.draw(true), HINT_MS)
  }

  private endWork() {
    window.clearTimeout(this.hintTimer)
    this.work = undefined
  }

  /** Whether the extra move counts right now. A packet's barcode has to point at the scanner, so the screen faces the player. */
  private working() {
    if (!this.work || !this.gripped || performance.now() < this.work.from) return false
    return this.work.what !== 'smooth' || !this.host.canFlip() || this.held.readable
  }

  private tellWork() {
    const { work } = this
    if (!work || work.gesture.progress <= work.sent) return
    const done = isDone(work.gesture)
    work.sent = work.gesture.progress
    this.host.send({ t: 'co-work', n: this.n, part: done ? 1 : Math.round(work.sent * 100) / 100 })
    this.host.sound.hiss(work.what === 'shake' ? 5200 : 2600, 1400, 0.1, 0.25)
    if (!done) return
    this.endWork()
    this.draw()
  }

  private recentre() {
    this.held.recentre()
    this.dragged.recentre()
  }

  private get pose() {
    return this.host.canFlip() ? this.held.pose : this.dragged.pose
  }

  private tell() {
    if (!this.playing || !this.gripped) return
    const now = performance.now()
    const q = this.pose
    const [x, y, z, w] = this.told.q ?? STILL
    if (now - this.told.at < TELL_MS || (this.told.q && degrees(mul(q, [-x, -y, -z, w])) < 0.4)) return
    this.told = { at: now, q }
    this.host.send({ t: 'co-pose', q: q.map((v) => Math.round(v * 1000) / 1000) as Quat })
  }

  // ---- Screens ----

  /** `stuck` is when the extra move is taking a while. */
  private draw(stuck = false) {
    this.buttons = undefined
    const parts = !this.gripped ? this.grip() : this.choices ? [this.picks(this.choices)] : stuck && this.work ? this.moveHint(this.work.what) : this.hint()
    if (!this.practice) return this.host.show('checkout', this.flat('', ...parts))
    this.practice.replaceChildren(...parts)
    this.practice.classList.toggle('picking', this.gripped && !!this.choices)
  }

  /** The practice waits until the phone is held the way it will be played. */
  private grip() {
    const go = el('button', { class: 'main' }, 'I’m holding it')
    go.addEventListener('click', () => {
      this.gripped = true
      this.recentre()
      this.draw()
    })
    return [el('p', { class: 'big' }, 'Turn me so you can read this'), el('p', { class: 'small' }, 'Hold me up in front of you, a hand on each end.'), go]
  }

  private moveHint(what: Extra) {
    const { text, touch } = MOVES[what]
    return [el('div', { class: 'co-sign' }, sign(what)), el('p', { class: 'big' }, this.host.canFlip() ? text : touch)]
  }

  private hint() {
    return this.host.canFlip()
      ? [el('p', { class: 'big' }, 'I’m the item'), el('p', { class: 'small' }, 'Watch the TV, find the barcode, and point it away from you.')]
      : [el('div', { class: 'co-ball' }), el('p', { class: 'small' }, 'Drag to turn the item. Point its barcode away from you.')]
  }

  /**
   * One button for each vegetable, away from the ends where the hands are. Only a new,
   * short tap counts, and only while the player can read the screen.
   */
  private picks(choices: number[]) {
    const { n } = this
    const upAt = performance.now()
    const list = el('div', { class: 'co-picks' }, ...choices.map((veg) => {
      const b = el('button', {}, vegPicture(veg), el('span', {}, VEGETABLES[veg].name))
      let down: { id: number; at: number } | undefined
      b.addEventListener('pointerdown', (e) => {
        const now = performance.now()
        down = now - upAt > NEW_MS && !list.classList.contains('shut') ? { id: e.pointerId, at: now } : undefined
      })
      b.addEventListener('pointerup', (e) => {
        const box = b.getBoundingClientRect()
        const inside = e.clientX >= box.left && e.clientX <= box.right && e.clientY >= box.top && e.clientY <= box.bottom
        if (down?.id !== e.pointerId || performance.now() - down.at > TAP_MS || !inside || this.n !== n) return
        down = undefined
        list.classList.add('done')
        b.classList.add('picked')
        // They are looking straight at the screen, so this is how they hold it now.
        this.recentre()
        this.host.send({ t: 'co-pick', n, veg })
        this.host.sound.tone(660, 660, 0.07, 0.25, 'triangle')
      })
      return b
    }))
    if (this.host.canFlip() && !this.held.readable) list.classList.add('shut')
    this.buttons = list
    return list
  }

  /** Text for a phone that is held sideways, unless the item is only dragged. */
  private flat(look: string, ...children: Node[]) {
    return el('div', { class: `flat ${this.host.canFlip() ? 'turned' : ''} ${look}` }, ...children)
  }
}
