import { el } from '../../shared/dom'
import type { LoHeiPhoneMsg, LoHeiTvMsg } from '../../shared/protocol'
import type { Synth } from '../../shared/synth'
import { guide, lesson, picture, WORDS } from './art'
import { progressOf, type Progress } from './progress'
import { gestureFor, isDone, leaning, type Gesture, type Motion, type Touch } from './gestures'
import { ingredient, type Action, type IngredientId } from './ingredients'
import { GUIDE_MS, LAST_SECONDS, LOCKOUT_MS, TOO_SOON_MS } from './rules'

export interface PhoneScreen {
  show(name: string, ...children: (Node | string)[]): void
  send(m: LoHeiPhoneMsg): void
  canMove(): boolean
  sound: Synth
}

const BRING_IN_MS = 380

/** One ingredient being prepared: its picture, how far along it is, and a guide for those who need it. */
class Station {
  readonly root = el('div', { class: 'station' })
  private gesture?: Gesture
  private action?: Action
  private shown = 0
  private food?: Progress
  /** The picture catches up with the gesture, so that each step can be seen. */
  private drawn = 0
  private drawnAt = 0
  /** Where gravity was when this ingredient came up, and how far the phone has turned to the left since. */
  private upright?: Motion['gravity']
  private lean = 0
  private guide?: HTMLElement
  /** When the guide comes up, unless there is progress first. */
  private guideAt = 0

  constructor(private readonly host: PhoneScreen, private readonly onDone: () => void) {}

  /** The guide waits a while in the game, so that knowing the moves pays off. */
  set(id: IngredientId, next: IngredientId, guideNow: boolean) {
    const { name, action } = ingredient(id)
    if (!action) return
    this.action = action
    this.gesture = gestureFor(action, this.host.canMove())
    this.shown = 0
    this.guide = guide(action, this.host.canMove())
    this.guide.append(el('b', {}, WORDS[action]))
    this.guide.hidden = !guideNow
    this.guideAt = performance.now() + GUIDE_MS
    this.food = progressOf(id)
    this.drawn = 0
    this.upright = undefined
    this.lean = 0
    this.root.replaceChildren(
      el('p', { class: 'name' }, name),
      lesson(id, this.guide, this.food.root, el('div', { class: 'next' }, picture(next), el('b', {}, 'Next'))))
  }

  get started() {
    return this.shown > 0
  }

  motion(m: Motion) {
    if (this.action === 'pour') {
      this.upright ??= m.gravity
      const lean = leaning(this.upright, m.gravity)
      // The page may have turned along with the phone.
      if (lean !== undefined) this.lean += (lean - (screen.orientation?.angle ?? 0) - this.lean) * 0.3
    }
    this.gesture?.motion?.(m)
    this.check()
  }

  touch(t: Touch) {
    this.gesture?.touch?.(t)
    this.check()
  }

  tick(t: number) {
    this.gesture?.tick?.(t)
    this.check()
    if (this.food && (this.drawn < this.shown || this.action === 'pour')) {
      this.drawn += (this.shown - this.drawn) * (1 - Math.exp((this.drawnAt - t) / 50))
      if (this.shown - this.drawn < 0.002) this.drawn = this.shown
      this.food.draw(this.drawn, this.lean)
    }
    this.drawnAt = t
    if (this.guide?.hidden && t > this.guideAt) {
      this.guide.hidden = false
      this.guide.animate([{ transform: 'scale(.4)' }, { transform: 'none' }], { duration: 180, easing: 'ease-out' })
    }
  }

  private check() {
    const g = this.gesture
    if (!g || g.progress === this.shown) return
    // A step you can feel: a stroke, a cut, a tap, or an eighth of a pour or peel.
    const stepped = Math.floor(g.progress * 8 + 0.001) > Math.floor(this.shown * 8 + 0.001)
    this.shown = g.progress
    this.guideAt = performance.now() + GUIDE_MS
    if (stepped) {
      // Not 'transform', which may still be bringing the ingredient in.
      this.root.querySelector('.lesson > svg')?.animate(
        [{ scale: 1.12, rotate: '4deg' }, { scale: 1, rotate: '0deg' }], { duration: 130, easing: 'ease-out' })
      stepSound(this.host.sound, this.action!)
    }
    if (isDone(g)) {
      this.gesture = undefined
      navigator.vibrate?.(35)
      this.host.sound.tone(660, 990, 0.14, 0.3, 'triangle')
      const { food, lean } = this
      this.onDone()
      if (food) this.sendOff(food, lean)
    }
  }

  private sendOff(food: Progress, lean: number) {
    food.draw(1, lean)
    const gone = el('div', { class: 'gone' }, food.root)
    this.root.querySelector('.lesson')!.append(gone)
    gone.animate([{ transform: 'none' }, { transform: 'translateY(95%) scale(.15)', opacity: 0.3 }], { duration: 300, easing: 'ease-in' })
      .onfinish = () => gone.remove()
    this.bringIn()
  }

  /** The preview itself grows into the new ingredient, which already counts while it moves. */
  private bringIn() {
    const now = this.root.querySelector('.lesson > svg')!
    const preview = this.root.querySelector('.next svg')!
    const [to, from] = [now, preview].map((e) => e.getBoundingClientRect())
    const x = from.left + from.width / 2 - to.left - to.width / 2
    const y = from.top + from.height / 2 - to.top - to.height / 2
    now.animate(
      [{ transform: `translate(${x}px, ${y}px) scale(${from.width / to.width})`, zIndex: 2 }, { transform: 'none', zIndex: 2 }],
      { duration: BRING_IN_MS, easing: 'cubic-bezier(.45, 0, .2, 1)' })
    // Its place stays empty until it has left.
    preview.animate([{ transform: 'scale(0)' }, { transform: 'none' }], { delay: BRING_IN_MS * 0.6, duration: 180, easing: 'ease-out', fill: 'backwards' })
  }
}

function stepSound(s: Synth, a: Action) {
  if (a === 'pound') s.tone(170, 60, 0.12, 0.8)
  else if (a === 'grate') s.hiss(2600, 1500, 0.09, 0.5)
  else if (a === 'chop') s.hiss(1200, 500, 0.05, 0.8)
  else if (a === 'pour') s.tone(320, 520, 0.09, 0.25)
  else if (a === 'open') s.hiss(5000, 2500, 0.16, 0.6)
  else s.hiss(1800, 3200, 0.09, 0.4)
}

/** Lo Hei on the phone. The TV keeps the time and the score. */
export class LoHeiPhone {
  private mode: 'idle' | 'practice' | 'prep' | 'last' | 'plate' | 'mix' = 'idle'
  private list: IngredientId[] = []
  private count = 0
  private readonly station: Station
  private readonly counter = el('b', { class: 'count' })
  private stopAt = 0

  private tray: IngredientId[] = []
  private readonly buttons = new Map<IngredientId, HTMLElement>()
  private prompt?: { n: number; item: IngredientId; next: IngredientId; at: number; until: number; hit: boolean }
  private lockedUntil = 0

  private force = 0
  private sentAt = 0
  private lastTouch?: Touch

  constructor(private readonly host: PhoneScreen) {
    this.station = new Station(host, () => this.finished())
    const frame = () => {
      requestAnimationFrame(frame)
      this.tick(performance.now())
    }
    frame()
  }

  // ---- Practice, in the lobby and the tutorial ----

  practise(list: IngredientId[]): HTMLElement {
    // Being sent the lobby again, say after a rename, shouldn't restart a try.
    if (this.mode !== 'practice') {
      this.mode = 'practice'
      this.list = list
      this.count = 0
      this.next()
    }
    return this.station.root
  }

  /** The control changed, so the same ingredient needs its other gesture. */
  resetStation() {
    if (this.mode === 'practice') this.next()
  }

  stop() {
    this.mode = 'idle'
  }

  // ---- From the TV ----

  on(m: LoHeiTvMsg) {
    switch (m.t) {
      case 'prep': {
        // After a dropped connection this phone may be ahead of the TV.
        const same = this.mode !== 'practice' && this.list.join() === m.list.join()
        this.count = Math.max(m.done, same ? this.count : 0)
        this.list = m.list
        this.mode = 'prep'
        this.stopAt = performance.now() + m.ms
        this.counter.textContent = String(this.count)
        this.next()
        if (this.count > m.done) this.host.send({ t: 'prepared', count: this.count })
        return this.host.show('prep', this.counter, this.station.root)
      }
      case 'tray':
        this.mode = 'plate'
        this.tray = m.tray
        this.prompt = undefined
        this.lockedUntil = 0
        return this.showTray()
      case 'prompt':
        if (this.mode !== 'plate') return
        this.replacePrompted()
        this.prompt = { n: m.prompt, item: m.item, next: m.next, at: performance.now(), until: performance.now() + m.ms, hit: false }
        document.body.dataset.screen = 'plate'
        return
      case 'look-up':
        this.mode = 'idle'
        return this.host.show('look', el('p', { class: 'big' }, 'Look up'))
      case 'mix':
        this.mode = 'mix'
        this.force = 0
        this.stopAt = performance.now() + m.ms
        return this.host.show('mix', el('p', { class: 'big' }, this.host.canMove() ? 'Shake!' : 'Rub the screen!'))
    }
  }

  // ---- From the player ----

  private get preparing() {
    return this.mode === 'practice' || this.mode === 'prep' || this.mode === 'last'
  }

  motion(m: Motion) {
    if (this.preparing) this.station.motion(m)
    else if (this.mode === 'mix') this.push(Math.hypot(...m.move) / 22)
  }

  touch(t: Touch) {
    if (this.preparing) this.station.touch(t)
    else if (this.mode === 'mix' && !this.host.canMove() && t.kind === 'move' && this.lastTouch) {
      const d = Math.hypot(t.x - this.lastTouch.x, t.y - this.lastTouch.y)
      this.push(d / Math.max(4, t.t - this.lastTouch.t) / 0.004)
    }
    this.lastTouch = t
  }

  private push(force: number) {
    this.force += (Math.min(1, force) - this.force) * 0.25
  }

  private finished() {
    this.count++
    if (this.mode === 'prep' || this.mode === 'last') {
      this.counter.textContent = String(this.count)
      this.counter.animate([{ transform: 'scale(1.5)' }, { transform: 'none' }], { duration: 200 })
      this.host.send({ t: 'prepared', count: this.count })
    }
    // Time was already up, so the next one doesn't start.
    if (this.mode === 'last') this.stopAt = 0
    this.next()
  }

  /** What has been started may still be finished. A finger on the screen is a start. */
  private timeUp(now: number) {
    const busy = this.station.started || (this.lastTouch && this.lastTouch.kind !== 'up')
    if (this.mode === 'prep' && busy) {
      this.mode = 'last'
      this.stopAt = now + LAST_SECONDS * 1000
      this.counter.textContent = 'Last one!'
      this.station.root.querySelector('.next')?.remove()
      return
    }
    this.mode = 'idle'
    this.host.send({ t: 'prep-over' })
    this.host.show('look', el('p', { class: 'big' }, String(this.count)), el('p', { class: 'small' }, 'prepared. Now look at the TV.'))
  }

  private next() {
    const at = (n: number) => this.list[n % this.list.length]
    this.station.set(at(this.count), at(this.count + 1), this.mode === 'practice')
  }

  private tick(now: number) {
    if (this.mode === 'practice') this.station.tick(now)
    else if (this.mode === 'prep' || this.mode === 'last') {
      if (now > this.stopAt) this.timeUp(now)
      else this.station.tick(now)
    } else if (this.mode === 'mix' && now - this.sentAt > 200) {
      this.sentAt = now
      if (now > this.stopAt) return this.on({ t: 'look-up' })
      this.host.send({ t: 'mix', force: Math.round(this.force * 100) / 100 })
      this.force *= 0.8
    }
  }

  // ---- Plating ----

  private showTray() {
    const grid = el('div', { class: 'tray' })
    this.buttons.clear()
    for (const id of this.tray) {
      const b = el('button', { type: 'button' })
      this.fill(b, id)
      // Not 'click', which waits for the finger to lift.
      b.addEventListener('pointerdown', () => this.tap(b))
      grid.append(b)
    }
    this.host.show('tray', el('p', { class: 'small' }, 'Tap what the TV shows.'), grid)
  }

  private fill(b: HTMLElement, id: IngredientId) {
    this.buttons.set(id, b)
    b.dataset.id = id
    b.replaceChildren(picture(id), el('span', {}, ingredient(id).name))
  }

  /** Swaps the ingredient that was asked for with a new one, in the same spot. */
  private replacePrompted() {
    const p = this.prompt
    const b = p && this.buttons.get(p.item)
    if (!b) return
    this.buttons.delete(p.item)
    b.classList.remove('right')
    this.fill(b, p.next)
    b.animate([{ transform: 'scale(.7)' }, { transform: 'none' }], { duration: 160, easing: 'ease-out' })
  }

  private tap(b: HTMLElement) {
    const now = performance.now()
    const p = this.prompt
    if (this.mode !== 'plate' || !p || p.hit || now > p.until || now < this.lockedUntil || now - p.at < TOO_SOON_MS) return
    if (b.dataset.id === p.item) {
      p.hit = true
      b.classList.add('right')
      this.host.sound.tone(660, 990, 0.14, 0.3, 'triangle')
      this.host.send({ t: 'plated', prompt: p.n, ms: Math.round(now - p.at) })
      // Long enough to see that it was right.
      setTimeout(() => this.prompt === p && this.replacePrompted(), 220)
    } else {
      this.lockedUntil = now + LOCKOUT_MS
      b.classList.add('wrong')
      b.parentElement?.classList.add('locked')
      this.host.sound.tone(160, 110, 0.25, 0.4, 'square')
      navigator.vibrate?.([40, 40, 40])
      setTimeout(() => {
        b.classList.remove('wrong')
        b.parentElement?.classList.remove('locked')
      }, LOCKOUT_MS)
    }
  }
}
