import './fu.css'
import { el } from '../../shared/dom'
import type { PhoneGame, PhoneScreen } from '../../phone/game'
import { pageRight } from '../../phone/sensors'
import type { Motion, Touch } from '../lo-hei/gestures'
import type { FuPhoneMsg, FuTvMsg } from './messages'
import { FingerReader, PaperReader } from './reader'
import { wrap } from './rules'

const DEG = 180 / Math.PI
/** The TV hears how far the phone is turned at most this often. */
const TELL_MS = 33
/** A tap jolts the phone just before the screen feels it. */
const JOLT_MS = 35

/**
 * What the Fu on the phone. The phone is the paper, but shows only a plain sheet, so
 * that everyone has to look at the TV, past the lantern and into the mirror.
 */
export class FuPhone implements PhoneGame {
  readonly usesMotion = true
  private n = -1
  private armed = false
  /** The TV wants to know how the phone is turned. */
  private playing = false
  private timer = 0
  private told = { at: 0, a: NaN }
  private readonly paper: PaperReader
  private readonly fingers: FingerReader
  /** The touch version: a dial that a finger drags round. */
  private dial = 0
  private drag?: { id: number; from: number }
  private practice?: HTMLElement

  constructor(private readonly host: PhoneScreen<FuPhoneMsg>) {
    this.paper = new PaperReader({
      tip: (dir) => this.armed && host.send({ t: 'fu-tip', n: this.n, on: true, dir: Math.round(dir) }),
      back: () => {
        if (!this.armed) return
        host.send({ t: 'fu-tip', n: this.n, on: false })
        host.sound.hiss(1400, 3200, 0.14, 0.3)
      },
    })
    this.fingers = new FingerReader({
      tap: (at) => this.stick(at),
      swipe: (dx, dy) => this.swipe(dx, dy),
    })
  }

  stop() {
    this.rest()
    this.practice = undefined
  }

  lobby() {
    return this.host.canMove() ? 'Your phone is the paper. You’ll turn it like a steering wheel.' : 'Drag a dial to turn the paper.'
  }

  practise(): HTMLElement {
    this.practice = el('div', { class: 'station' }, this.controls())
    return this.practice
  }

  motionOff() {
    this.practice?.replaceChildren(this.controls())
  }

  getReady(clock: HTMLElement): HTMLElement {
    return el('div', { class: 'station' }, el('p', { class: 'small' }, this.host.canMove() ? 'Hold me up in front of you' : 'Get ready'), clock)
  }

  motion(m: Motion) {
    if (!this.host.canMove()) return
    this.paper.motion(m)
    this.tell()
  }

  touch(t: Touch) {
    if (!this.playing) return
    if (!this.host.canMove()) this.turnDial(t)
    this.fingers.touch(t)
  }

  on(m: FuTvMsg) {
    if (m.t === 'fu-rest') {
      this.rest()
      return this.host.show('look', el('p', { class: 'big' }, 'Look up'))
    }
    // The first one of a game, or the phone has just come back.
    if (!this.playing) {
      this.paper.calibrate()
      this.told.a = NaN
    }
    this.playing = true
    this.n = m.n
    this.armed = false
    window.clearTimeout(this.timer)
    this.timer = window.setTimeout(() => (this.armed = true), m.wait)
    if (!this.practice && document.body.dataset.screen !== 'fu') this.host.show('fu', this.sheet())
    this.tell()
  }

  private rest() {
    window.clearTimeout(this.timer)
    this.playing = this.armed = false
    this.drag = undefined
    this.fingers.clear()
  }

  private get angle() {
    return this.host.canMove() ? this.paper.angle : this.dial
  }

  private tell() {
    if (!this.playing) return
    const now = performance.now()
    const a = Math.round(wrap(this.angle) * 10) / 10
    if (now - this.told.at < TELL_MS || Math.abs(wrap(a - this.told.a)) < 0.3) return
    this.told = { at: now, a }
    this.host.send({ t: 'fu-turn', a })
  }

  private stick(downAt: number) {
    if (!this.armed || this.paper.tipped) return
    this.armed = false
    const a = this.host.canMove() ? this.paper.at(downAt - JOLT_MS) : this.dial
    this.host.send({ t: 'fu-stick', n: this.n, a: Math.round(a * 10) / 10 })
    this.host.sound.tone(170, 80, 0.1, 0.5)
    this.host.sound.hiss(3200, 1500, 0.12, 0.35)
  }

  /** From the page, by way of the phone, to the player, who may hold it at any angle. */
  private swipe(dx: number, dy: number) {
    // Dragging the dial isn't throwing. The touch version has a button for that.
    if (!this.host.canMove()) return
    const [rx, ry] = pageRight()
    const x = rx * dx + ry * dy
    const y = ry * dx - rx * dy
    this.toss(Math.atan2(y, x) * DEG - this.paper.trueAngle())
  }

  private toss(dir: number) {
    if (!this.armed || this.paper.tipped) return
    this.armed = false
    this.host.send({ t: 'fu-swipe', n: this.n, dir: Math.round(wrap(dir)) })
    this.host.sound.hiss(900, 4000, 0.25, 0.4)
  }

  // ---- Without motion ----

  private turnDial(t: Touch) {
    const unit = Math.min(innerWidth, innerHeight)
    const box = document.querySelector('.fu-dial')?.getBoundingClientRect()
    if (!box) return
    const x = t.x - (box.left + box.width / 2) / unit
    const y = t.y - (box.top + box.height / 2) / unit
    const at = Math.atan2(x, -y) * DEG
    if (t.kind === 'down') this.drag ??= { id: t.id, from: at }
    if (this.drag?.id !== t.id) return
    if (t.kind === 'up') return void (this.drag = undefined)
    // Close to the middle, a small move would be a big turn.
    if (Math.hypot(x, y) > 0.08) this.dial += wrap(at - this.drag.from)
    this.drag.from = at
    document.querySelector<HTMLElement>('.fu-dial')!.style.rotate = `${this.dial}deg`
    this.tell()
  }

  private turnOver() {
    if (!this.armed) return
    const { n } = this
    this.host.send({ t: 'fu-tip', n, on: true, dir: 0 })
    window.setTimeout(() => this.host.send({ t: 'fu-tip', n, on: false }), 120)
  }

  // ---- Screens ----

  /** What stands in for the moves that this phone can't feel. */
  private buttons(): HTMLElement[] {
    if (this.host.canFlip()) return []
    const button = (text: string, onTap: () => void) => {
      const b = el('button', {}, text)
      b.addEventListener('click', onTap)
      return b
    }
    const over = button('Turn over', () => this.turnOver())
    if (this.host.canMove()) return [el('div', { class: 'fu-buttons' }, over)]
    return [el('div', { class: 'fu-buttons' }, over, button('Throw away', () => this.toss(this.dial % 2 ? 20 : 160)))]
  }

  private dialFace() {
    return el('div', { class: 'fu-dial', style: `rotate:${this.dial}deg` }, el('i'))
  }

  private controls(): HTMLElement {
    const move = (name: string, text: string) => el('li', {}, el('b', {}, name), ` ${text}`)
    if (!this.host.canMove())
      return el('div', { class: 'station' }, this.dialFace(), el('p', { class: 'small' }, 'Drag to turn it. Tap to stick it.'), ...this.buttons())
    return el('div', { class: 'station' },
      el('p', { class: 'name' }, 'I’m the paper'),
      el('ul', { class: 'fu-moves' },
        move('Turn', 'me like a steering wheel'),
        move('Tap', 'to stick it'),
        move('Swipe', 'to throw a misprint away'),
        ...(this.host.canFlip() ? [move('Tip', 'me edge-on and back to turn it over')] : [])),
      ...this.buttons())
  }

  /** The back of the paper. Whatever is on the front is only on the TV. */
  private sheet() {
    return this.host.canMove()
      ? el('div', { class: 'station' }, el('p', { class: 'small' }, 'Watch your door on the TV'), ...this.buttons())
      : el('div', { class: 'station' }, this.dialFace(), ...this.buttons())
  }
}
