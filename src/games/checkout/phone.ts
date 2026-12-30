import './checkout.css'
import { el } from '../../shared/dom'
import type { Final, PhoneGame, PhoneScreen } from '../../phone/game'
import type { Motion, Touch } from '../../phone/moves/input'
import { PoseDragReader, PoseReader } from '../../phone/moves/pose'
import { showReview } from '../../phone/review'
import { degrees, mul, STILL, type Quat } from '../../shared/quat'
import { receiptLine, vegPicture } from './art'
import type { CheckoutPhoneMsg, CheckoutTvMsg, ReceiptLine } from './messages'
import { VEGETABLES } from './vegetables'

/** The TV hears how the phone is turned at most this often. */
const TELL_MS = 33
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

  constructor(private readonly host: PhoneScreen<CheckoutPhoneMsg | { t: 'show-mine'; on: boolean }>) {}

  stop() {
    this.playing = this.gripped = false
    this.practice = this.buttons = this.choices = undefined
    this.dragged.clear()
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
    if (m.beep) this.host.sound.tone(1320, 1320, 0.12, 0.3, 'square')
    this.draw()
    this.tell()
  }

  motion(m: Motion) {
    if (!this.playing || !this.host.canFlip()) return
    this.held.motion(m)
    this.buttons?.classList.toggle('shut', !this.held.readable)
    this.tell()
  }

  touch(t: Touch) {
    if (!this.playing || this.host.canFlip()) return
    if (this.dragged.touch(t)) this.tell()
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

  private draw() {
    this.buttons = undefined
    const parts = !this.gripped ? this.grip() : this.choices ? [this.picks(this.choices)] : this.hint()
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

  results(m: Final, ...extra: Node[]) {
    showReview(this.host, m, (m.mine as ReceiptLine[]).map(receiptLine), ...extra)
  }
}
