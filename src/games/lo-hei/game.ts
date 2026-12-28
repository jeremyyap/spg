import { el } from '../../shared/dom'
import type { LoHeiPhoneMsg, LoHeiTvMsg } from '../../shared/protocol'
import type { Sound } from '../../tv/sound'
import { picture } from './art'
import { PICTURES } from './designs'
import { ingredient } from './ingredients'
import { PICTURE_SCORE, PLATE_SECONDS, platingRound, PREP_SECONDS, prepList, result, shuffle, swap, TOSS_SECONDS, type Tally } from './rules'
import type { LoHeiScene } from './scene'

export interface Seat {
  id: string
  name: string
  color: string
  ink: string
  bot: boolean
}

type Phase = 'ready' | 'prep' | 'tray' | 'plate' | 'tip' | 'reveal' | 'call' | 'toss' | 'settle' | 'done'

const READY_SECONDS = 4
const TRAY_SECONDS = 3.5
const TIP_SECONDS = 1.4
const REVEAL_SECONDS = 5.5
const CALL_SECONDS = 1.6
const SETTLE_SECONDS = 1.6
/** How late a phone's message may arrive and still count. */
const GRACE_MS = 600
/** Nobody is this quick, so anything faster is a mistake or a cheat. */
const FASTEST_PREP_MS = 250

const sum = (list: number[]) => list.reduce((a, b) => a + b, 0)

export class LoHei {
  private phase: Phase = 'ready'
  private since = 0
  private beeped = 0
  private readonly list = prepList()
  private readonly plating = platingRound()
  /** The picture for each plate, if it scores enough. No two are the same. */
  private readonly pictures = shuffle(PICTURES)
  private readonly tallies: Tally[]
  private readonly platedPrompts: Set<number>[]
  private readonly bots: { next: number; tap: number }[]
  private prompt = -1
  private promptAt = 0

  private readonly labels: { root: HTMLElement; score: HTMLElement; now: HTMLElement }[] = []
  private readonly title = el('b', { class: 'phase' })
  private readonly clock = el('b', { class: 'clock' })
  private readonly card = el('div', { class: 'prompt' })
  private readonly notice = el('div', { class: 'call' })
  private readonly bar = el('header', { class: 'bar' }, this.title, this.clock)
  private readonly hud = el('div', { class: 'hud' }, this.bar, this.card, this.notice)

  constructor(
    private readonly seats: Seat[],
    private readonly scene: LoHeiScene,
    private readonly sound: Sound,
    root: HTMLElement,
    private readonly send: (id: string, msg: LoHeiTvMsg) => void,
    private readonly onDone: (results: { score: number; tieBreak: number }[]) => void,
  ) {
    this.tallies = seats.map(() => ({ prepared: 0, plated: 0, tapMs: 0 }))
    this.platedPrompts = seats.map(() => new Set())
    this.bots = seats.map(() => ({ next: 1500 + Math.random() * 1200, tap: 0 }))
    for (const s of seats) {
      const score = el('b', {}, '0')
      const now = el('div', { class: 'making' })
      const label = el('div', { class: 'label', style: `--c:${s.color};--ink:${s.ink}` }, el('div', { class: 'name' }, el('span', {}, s.name), score), now)
      this.labels.push({ root: label, score, now })
      this.hud.prepend(label)
    }
    root.append(this.hud)
    this.enter('ready')
  }

  destroy() {
    this.hud.remove()
  }

  private get age() {
    return performance.now() - this.since
  }

  // ---- Phones ----

  /** Counts come from the phones, so check them before they score. */
  onPhone(id: string, m: LoHeiPhoneMsg) {
    const i = this.seats.findIndex((s) => s.id === id)
    if (i < 0) return
    const tally = this.tallies[i]
    if (m.t === 'prepared') {
      const open = this.phase === 'prep' || (this.phase === 'tray' && this.age < GRACE_MS)
      const elapsed = this.phase === 'prep' ? this.age : PREP_SECONDS * 1000
      if (!open || !Number.isInteger(m.count) || m.count > elapsed / FASTEST_PREP_MS) return
      while (tally.prepared < m.count) this.prepared(i)
    } else if (m.t === 'plated') {
      const late = m.prompt === this.prompt - 1 && performance.now() - this.promptAt < GRACE_MS
      const last = this.phase === 'tip' && m.prompt === this.prompt && this.age < GRACE_MS
      if (!(this.phase === 'plate' && (m.prompt === this.prompt || late)) && !last) return
      if (!Number.isFinite(m.ms) || m.ms < 0) return
      this.plated(i, m.prompt, m.ms)
    } else if (m.t === 'mix' && this.phase === 'toss') {
      if (Number.isFinite(m.force)) this.scene.setForce(i, Math.max(0, Math.min(1, m.force)))
    }
  }

  private prepared(i: number) {
    this.scene.add(i, this.list[this.tallies[i].prepared % this.list.length], 'bowl')
    this.tallies[i].prepared++
    this.sound.drop(i)
    this.showScore(i)
    this.showMaking(i)
  }

  private plated(i: number, prompt: number, ms: number) {
    if (this.platedPrompts[i].has(prompt)) return
    this.platedPrompts[i].add(prompt)
    this.tallies[i].plated++
    this.tallies[i].tapMs += ms
    this.scene.add(i, this.plating.prompts[prompt].item, 'plate')
    this.sound.drop(i)
    this.showScore(i)
  }

  private showScore(i: number) {
    const { score } = this.labels[i]
    score.textContent = String(this.tallies[i].prepared + this.tallies[i].plated)
    score.animate([{ transform: 'scale(1.6)' }, { transform: 'none' }], { duration: 220, easing: 'ease-out' })
  }

  /** The small picture of what this guest is working on. */
  private showMaking(i: number) {
    this.labels[i].now.replaceChildren(picture(this.list[this.tallies[i].prepared % this.list.length]))
  }

  /** Brings a phone that has just reconnected back into the game. */
  resume(id: string) {
    const i = this.seats.findIndex((s) => s.id === id)
    if (i < 0) return
    const { name, color, ink } = this.seats[i]
    this.send(id, { t: 'ready', name, color, ink })
    if (this.phase === 'prep') this.sendPrep(i)
    else if (this.phase === 'tray' || this.phase === 'plate') this.send(id, { t: 'tray', tray: this.trayNow() })
    else if (this.phase === 'toss') this.send(id, { t: 'mix', ms: Math.max(0, TOSS_SECONDS * 1000 - this.age) })
    else if (this.phase !== 'ready') this.send(id, { t: 'look-up' })
    if (this.phase === 'plate') this.sendPrompt(id)
  }

  private sendPrep(i: number) {
    this.send(this.seats[i].id, { t: 'prep', list: this.list, done: this.tallies[i].prepared, ms: Math.max(0, PREP_SECONDS * 1000 - this.age) })
  }

  private sendPrompt(id: string) {
    const ms = PLATE_SECONDS[this.prompt] * 1000 - (performance.now() - this.promptAt)
    this.send(id, { t: 'prompt', prompt: this.prompt, ...this.plating.prompts[this.prompt], ms })
  }

  /** The tray after every swap before the current prompt. */
  private trayNow() {
    return this.plating.prompts.slice(0, Math.max(0, this.prompt)).reduce(swap, this.plating.tray)
  }

  private toPhones(make: (seat: Seat, i: number) => void) {
    this.seats.forEach((s, i) => s.bot || make(s, i))
  }

  // ---- Clock ----

  /**
   * Runs on real time and not on frames, so that a slow TV and the phones
   * still agree on when a round ends.
   */
  update() {
    const s = this.age / 1000
    switch (this.phase) {
      case 'ready':
        this.count(READY_SECONDS - s)
        if (s > READY_SECONDS) this.enter('prep')
        break
      case 'prep':
        this.count(PREP_SECONDS - s, 5)
        this.playBots()
        if (s > PREP_SECONDS) this.enter('tray')
        break
      case 'tray':
        this.count(TRAY_SECONDS - s)
        if (s > TRAY_SECONDS) this.enter('plate')
        break
      case 'plate':
        this.count(sum(PLATE_SECONDS) - s, 0)
        this.playBots()
        if (performance.now() - this.promptAt > PLATE_SECONDS[this.prompt] * 1000) {
          if (this.prompt + 1 < PLATE_SECONDS.length) this.nextPrompt()
          else this.enter('tip')
        }
        break
      case 'tip':
        if (s > TIP_SECONDS) this.enter('reveal')
        break
      case 'reveal':
        if (s > REVEAL_SECONDS) this.enter('call')
        break
      case 'call':
        if (s > CALL_SECONDS) this.enter('toss')
        break
      case 'toss':
        this.count(TOSS_SECONDS - s, 0)
        this.playBots()
        if (s > TOSS_SECONDS) this.enter('settle')
        break
      case 'settle':
        if (s > SETTLE_SECONDS) {
          this.enter('done')
          this.onDone(this.tallies.map(result))
        }
        break
    }
    this.layout()
  }

  private count(left: number, beepFrom = 3) {
    const n = Math.max(0, Math.ceil(left))
    this.clock.textContent = String(n)
    if (n !== this.beeped && n > 0 && n <= beepFrom) this.sound.tick()
    this.beeped = n
  }

  private enter(phase: Phase) {
    this.phase = phase
    this.since = performance.now()
    this.hud.dataset.phase = phase
    this.clock.textContent = ''
    const title = (text: string) => (this.title.textContent = text)
    switch (phase) {
      case 'ready':
        title('Lo Hei')
        this.scene.setBowls(true)
        this.call('Prepare your ingredients', 'Copy the hand on your phone.')
        this.toPhones(({ id, name, color, ink }) => this.send(id, { t: 'ready', name, color, ink }))
        this.sound.drum()
        this.sound.drum(0.18, 0.6)
        break
      case 'prep':
        title('Prepare')
        this.call()
        this.toPhones((_, i) => this.sendPrep(i))
        this.seats.forEach((_, i) => this.showMaking(i))
        this.sound.gong()
        break
      case 'tray':
        title('Plate')
        this.labels.forEach((l) => l.now.replaceChildren())
        this.call('Now plate them', 'Tap what you see here.')
        this.scene.setCentreGap(0.15)
        this.toPhones((s) => this.send(s.id, { t: 'tray', tray: this.plating.tray }))
        this.sound.drum()
        break
      case 'plate':
        this.call()
        this.nextPrompt()
        break
      case 'tip':
        this.scene.setCentreGap(0)
        this.scene.emptyBowls()
        this.toPhones((s) => this.send(s.id, { t: 'look-up' }))
        break
      case 'reveal':
        title('Ta-da!')
        this.scene.setBowls(false)
        this.scene.setAbove(true)
        this.scene.reveal(this.tallies.map((t, i) => (result(t).score < PICTURE_SCORE ? 'classic' : this.pictures[i])))
        this.sound.poof()
        this.sound.sparkle(0.7)
        break
      case 'call':
        title('Toss')
        this.call('Lo hei!', 'Shake!')
        this.scene.setAbove(false)
        this.scene.setTossing(true)
        this.sound.drum()
        this.sound.drum(0.18, 0.6)
        break
      case 'toss':
        this.call()
        this.toPhones((s) => this.send(s.id, { t: 'mix', ms: TOSS_SECONDS * 1000 }))
        this.sound.gong()
        this.bots.forEach((b) => (b.next = 0))
        break
      case 'settle':
        this.seats.forEach((_, i) => this.scene.setForce(i, 0))
        this.scene.setTossing(false)
        break
    }
  }

  private call(text = '', detail = '') {
    this.notice.replaceChildren(...(text ? [el('b', {}, text), el('span', {}, detail)] : []))
  }

  private nextPrompt() {
    this.prompt++
    this.promptAt = performance.now()
    const id = this.plating.prompts[this.prompt].item
    const { name } = ingredient(id)
    this.card.replaceChildren(picture(id), el('b', {}, name))
    this.card.animate([{ transform: 'translate(-50%, -50%) scale(.6)' }, { transform: 'translate(-50%, -50%)' }], { duration: 160, easing: 'ease-out' })
    this.toPhones((s) => this.sendPrompt(s.id))
    // About one time in five, a bot taps the wrong thing or nothing.
    this.bots.forEach((b) => (b.tap = Math.random() < 0.2 ? Infinity : 480 + Math.random() * 500))
    this.sound.prompt()
  }

  private playBots() {
    this.seats.forEach((s, i) => {
      if (!s.bot) return
      const b = this.bots[i]
      if (this.phase === 'prep' && this.age > b.next) {
        this.prepared(i)
        b.next = this.age + 1300 + Math.random() * 1100
      } else if (this.phase === 'plate' && performance.now() - this.promptAt > b.tap) this.plated(i, this.prompt, b.tap)
      else if (this.phase === 'toss' && this.age > b.next) {
        this.scene.setForce(i, 0.3 + Math.random() * 0.7)
        b.next = this.age + 400
      }
    })
  }

  private layout() {
    const bar = this.bar.offsetHeight
    this.scene.setArea({ x: 0, y: bar, w: innerWidth, h: innerHeight - bar })
    this.labels.forEach(({ root }, i) => {
      const r = this.scene.rect(i)
      root.style.transform = `translate(${r.x}px, ${r.y}px)`
      root.style.width = `${r.w}px`
      root.style.height = `${r.h}px`
      root.classList.toggle('lower', this.scene.isLower(i))
    })
    // The question sits where the places meet.
    const middle = `${bar + (innerHeight - bar) / 2}px`
    this.card.style.top = this.notice.style.top = middle
  }
}
