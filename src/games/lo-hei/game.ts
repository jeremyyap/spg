import { el } from '../../shared/dom'
import type { TvMsg } from '../../shared/protocol'
import type { Sound } from '../../tv/audio'
import { BLESSINGS, botToss, lineFor, ROUNDS, scoreToss } from './rules'
import { TOSS_SECONDS, type LoHeiScene } from './scene'

export interface Seat {
  id: string
  name: string
  color: string
  ink: string
  bot: boolean
}

export interface SeatResult {
  score: number
  /** The best single toss. */
  tieBreak: number
}

type Phase = 'pour' | 'hush' | 'go' | 'toss' | 'tally' | 'done'

const POUR_SECONDS = 3.1
const SHAKE_SECONDS = 1.7
/** Extra time for the last tosses to arrive from slow phones. */
const GRACE_SECONDS = 0.8
const TALLY_SECONDS = 1.3

export class LoHei {
  private round = 0
  private phase: Phase = 'pour'
  private clock = 0
  private hush = 0
  private line = 0
  private readonly heights: (number | undefined)[]
  private readonly results: SeatResult[]
  private readonly plates: { root: HTMLElement; total: HTMLElement }[] = []
  private readonly tags: HTMLElement[] = []
  private readonly card = el('div', { class: 'blessing' })
  private readonly shout = el('div', { class: 'shout' }, el('span', { lang: 'zh', class: 'hanzi' }, '发啊'), el('b', {}, 'Huat ah!'))
  private readonly progress = el('ol', { class: 'progress', 'aria-label': 'Tosses' })
  private readonly hud = el('div', { class: 'hud' }, this.progress, this.card, this.shout)

  constructor(
    private readonly seats: Seat[],
    private readonly scene: LoHeiScene,
    private readonly sound: Sound,
    root: HTMLElement,
    private readonly send: (id: string, msg: TvMsg) => void,
    private readonly onDone: (results: SeatResult[]) => void,
  ) {
    this.heights = seats.map(() => undefined)
    this.results = seats.map(() => ({ score: 0, tieBreak: 0 }))
    for (const s of seats) {
      const total = el('b', {}, '0')
      const plate = el('div', { class: 'plate', style: `--c:${s.color};--ink:${s.ink}` }, el('span', {}, s.name), total)
      const tag = el('div', { class: 'tag' })
      this.plates.push({ root: plate, total })
      this.tags.push(tag)
      this.hud.append(tag, plate)
    }
    this.hud.classList.toggle('crowded', seats.length > 6)
    for (let i = 0; i < ROUNDS; i++) this.progress.append(el('li'))
    root.append(this.hud)
    scene.onCross = (i) => {
      this.sound.cross()
      this.tags[i].classList.add('over')
    }
    scene.onSplat = () => this.sound.splat()
    scene.clearTable()
    scene.setShot('table')
    this.startRound()
  }

  destroy() {
    this.hud.remove()
    this.scene.setShaking(false)
  }

  /** Heights come from the phones, so check them before they count. */
  toss(id: string, round: number, height: number) {
    const i = this.seats.findIndex((s) => s.id === id)
    if (i < 0 || this.phase !== 'go' || round !== this.round || this.heights[i] !== undefined) return
    if (!Number.isFinite(height)) return
    this.heights[i] = Math.round(Math.max(0, Math.min(100, height)))
  }

  /** What a phone that has just reconnected should be showing. */
  resume(id: string) {
    const s = this.seats.find((seat) => seat.id === id)
    if (s) this.send(id, { t: 'wait', name: s.name, color: s.color, ink: s.ink })
  }

  update(dt: number) {
    this.clock += dt
    switch (this.phase) {
      case 'pour':
        if (this.clock > POUR_SECONDS) {
          this.card.classList.add('small')
          this.enter('hush')
          this.sound.drum(0, 0.4)
        }
        break
      case 'hush':
        if (this.clock > this.hush) this.startShake()
        break
      case 'go': {
        const all = this.heights.every((h) => h !== undefined)
        if (this.clock > SHAKE_SECONDS + (all ? 0 : GRACE_SECONDS)) this.startToss()
        break
      }
      case 'toss':
        this.tags.forEach((tag, i) => (tag.textContent = String(Math.round(this.scene.liveHeight(i)))))
        if (this.clock > TOSS_SECONDS) this.tally()
        break
      case 'tally':
        if (this.clock > TALLY_SECONDS) {
          if (++this.round < ROUNDS) this.startRound()
          else {
            this.enter('done')
            this.onDone(this.results)
          }
        }
        break
    }
    this.layout()
  }

  private enter(phase: Phase) {
    this.phase = phase
    this.clock = 0
    this.hud.dataset.phase = phase
  }

  private startRound() {
    const b = BLESSINGS[this.round]
    this.enter('pour')
    this.line = lineFor(this.round)
    this.hush = 0.7 + Math.random() * 1.9
    this.heights.fill(undefined)
    this.scene.pour(this.round)
    this.scene.setLine(this.line)
    this.sound.drum()
    this.sound.drum(0.18, 0.6)
    this.sound.pour()
    this.sound.say(b.hanzi)
    ;[...this.progress.children].forEach((li, i) => {
      li.className = i < this.round ? 'done' : i === this.round ? 'now' : ''
    })
    this.tags.forEach((t) => (t.className = 'tag'))
    this.card.className = 'blessing'
    this.card.replaceChildren(
      el('span', { lang: 'zh', class: 'hanzi' }, b.hanzi),
      el('div', {}, el('i', {}, b.pinyin), el('b', {}, b.means), el('span', { class: 'add' }, `Add ${b.add.toLowerCase()}`)),
    )
    for (const s of this.seats) this.resume(s.id)
  }

  private startShake() {
    this.enter('go')
    this.scene.setShaking(true)
    this.sound.gong()
    this.sound.say('发啊', 1.2)
    this.seats.forEach((s, i) => {
      if (s.bot) this.heights[i] = botToss(this.line)
      else this.send(s.id, { t: 'go', round: this.round, ms: SHAKE_SECONDS * 1000 })
    })
  }

  private startToss() {
    this.enter('toss')
    this.scene.setShaking(false)
    this.sound.rise()
    this.scene.toss(
      this.heights.map((h = 0) => ({ height: h, over: scoreToss(h, this.line).over })),
      this.round)
    this.tags.forEach((t) => t.classList.add('on'))
  }

  private tally() {
    this.enter('tally')
    this.sound.score()
    this.seats.forEach((s, i) => {
      const { score, over } = scoreToss(this.heights[i] ?? 0, this.line)
      const r = this.results[i]
      r.score += score
      r.tieBreak = Math.max(r.tieBreak, score)
      this.plates[i].total.textContent = String(r.score)
      this.tags[i].textContent = over ? '0' : `+${score}`
      if (!s.bot) this.send(s.id, { t: 'result', score, over })
    })
  }

  private layout() {
    this.seats.forEach((_, i) => {
      const at = (e: HTMLElement, p: { x: number; y: number }) =>
        (e.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, -50%)`)
      at(this.plates[i].root, this.scene.project(i, 'cloth'))
      if (this.phase === 'toss' || this.phase === 'tally')
        at(this.tags[i], this.scene.project(i, this.scene.liveHeight(i) - 26))
    })
  }
}
