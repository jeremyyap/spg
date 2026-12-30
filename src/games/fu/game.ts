import './fu.css'
import { el } from '../../shared/dom'
import { wrap } from '../../shared/maths'
import type { PhoneMsg } from '../../shared/protocol'
import { GameBar } from '../../tv/clock'
import type { Minigame, Result, Seat, Send } from '../../tv/minigame'
import { PlayerLabels } from '../../tv/labels'
import { Minute } from '../../tv/minute'
import { PopUp } from '../../tv/pop'
import type { Sound } from '../../tv/sound'
import type { TutorialInfo } from '../../tv/tutorial'
import { example } from './art'
import type { FuTvMsg } from './messages'
import { judgeStick, judgeSwipe, paperList, type Paper, type Verdict } from './rules'
import type { FuScene } from './scene'

/** A stuck paper stays in view this long before the next door. */
const LOOK_MS = 300
/** Until the next paper can be used. */
const AFTER_STICK_MS = 480
const AFTER_SWIPE_MS = 260
/** The view takes a moment to swing to the mirror or back. */
const SWING_MS = 250
/** A tap just before the end may arrive a little later. */
const LATE_MS = 250
/** When the results come, after a look at the last papers. */
const RESULTS_MS = 2200

interface Player {
  /** Which paper, counting from 0. */
  n: number
  /** How far the phone is turned, and was at the start of the game. */
  angle?: number
  base?: number
  back: boolean
  tipped: boolean
  /** When this paper comes up. Before that the last one is still in view. */
  upAt: number
  up: boolean
  /** The doors move on when it does. */
  walkAt: number
  bot?: BotPlan
}

/** A beginner. It gets a bit over 20 points in a minute. */
interface BotPlan { from: number; to: number; start: number; end: number; tipAt: number; swipe: boolean }

/** What practice and the real thing share: a door for everyone, and paper after paper. */
abstract class Hanging {
  protected readonly players: Player[]
  protected readonly labels: PlayerLabels
  readonly live: HTMLElement
  /** What to do, in the practice, and how it went. */
  protected readonly cues: HTMLElement[]
  protected readonly pops: PopUp[]
  protected abstract readonly papers: Paper[]

  constructor(
    protected readonly seats: Seat[],
    protected readonly scene: FuScene,
    protected readonly sound: Sound,
    protected readonly send: Send<FuTvMsg>,
  ) {
    this.players = seats.map(() => ({ n: -1, back: false, tipped: false, upAt: Infinity, up: false, walkAt: Infinity }))
    this.labels = new PlayerLabels(seats)
    this.live = this.labels.root
    this.cues = seats.map(() => el('div', { class: 'fu-cue' }))
    this.pops = seats.map(() => new PopUp('pop fu-pop', 1150, 0.3))
    seats.forEach((_, i) => this.labels.add(i, this.cues[i], this.pops[i].root))
  }

  /** The player has dealt with their paper. The next one should be dealt from here. */
  protected abstract done(i: number, verdict: Verdict, how: 'stick' | 'swipe'): void

  /** Player `i`'s paper number `n`. */
  protected paper(i: number, n = this.players[i].n): Paper {
    return this.papers[n % this.papers.length]
  }

  /** How far their paper is from hanging right, in degrees clockwise. */
  private off(i: number) {
    const p = this.players[i]
    return wrap((p.angle ?? 0) - (p.base ?? p.angle ?? 0) - this.paper(i).target)
  }

  /** Paper number `n` comes up after `wait` ms. */
  protected deal(i: number, n: number, wait: number, walk = false) {
    const p = this.players[i]
    const now = performance.now()
    if (p.n >= 0 && this.paper(i).mirror !== this.paper(i, n).mirror) wait += SWING_MS
    p.n = n
    p.back = this.paper(i).back
    p.tipped = p.up = false
    p.upAt = now + wait
    p.walkAt = walk ? now + LOOK_MS : Infinity
    if (this.seats[i].bot) this.planBot(i)
    else this.tell(i)
  }

  private tell(i: number) {
    const { n, upAt } = this.players[i]
    this.send(this.seats[i].id, { t: 'fu-paper', n, wait: Math.max(0, Math.round(upAt - performance.now())) })
  }

  resume(id: string) {
    const i = this.seats.findIndex((s) => s.id === id)
    if (i < 0) return
    this.untip(i)
    if (this.players[i].n >= 0) this.tell(i)
  }

  onPhone(id: string, m: PhoneMsg) {
    const i = this.seats.findIndex((s) => s.id === id)
    const p = this.players[i]
    if (!p) return
    if (m.t === 'bye') return this.untip(i)
    if (m.t === 'fu-turn') return this.turn(i, m.a)
    if ((m.t !== 'fu-tip' && m.t !== 'fu-stick' && m.t !== 'fu-swipe') || m.n !== p.n || !p.up) return
    if (m.t === 'fu-tip') {
      if (!m.on) this.untip(i)
      else if (Number.isFinite(m.dir)) this.tip(i, m.dir)
    } else if (p.tipped) return
    else if (m.t === 'fu-stick') {
      if (!Number.isFinite(m.a)) return
      this.turn(i, m.a)
      this.stick(i)
    } else if (Number.isFinite(m.dir)) this.swipe(i, m.dir)
  }

  private turn(i: number, a: number) {
    if (!Number.isFinite(a)) return
    const p = this.players[i]
    p.base ??= a
    p.angle = a
  }

  private tip(i: number, dir: number) {
    this.players[i].tipped = true
    this.scene.place(i).tip(dir)
    this.sound.hiss(1200, 2800, 0.18, 0.12)
  }

  /** The other side of the paper is in front now. */
  private untip(i: number) {
    const p = this.players[i]
    if (!p.tipped) return
    p.tipped = false
    p.back = !p.back
    this.scene.place(i).untip()
  }

  private stick(i: number) {
    const off = this.off(i)
    this.scene.place(i).stick(off)
    this.finish(i, judgeStick(this.paper(i), off, this.players[i].back), 'stick')
  }

  private swipe(i: number, dir: number) {
    this.scene.place(i).toss(dir)
    this.sound.hiss(900, 3800, 0.25, 0.16)
    this.finish(i, judgeSwipe(this.paper(i)), 'swipe')
  }

  private finish(i: number, verdict: Verdict, how: 'stick' | 'swipe') {
    this.players[i].up = false
    if (how === 'stick') this.sound.slap(i)
    if (verdict.points === 3 || (how === 'swipe' && verdict.points)) this.sound.perfect(i)
    this.done(i, verdict, how)
  }

  /** The next paper after this one, at the next door if this one is stuck. */
  protected next(i: number, n: number, how: 'stick' | 'swipe') {
    this.deal(i, n, how === 'stick' ? AFTER_STICK_MS : AFTER_SWIPE_MS, how === 'stick')
  }

  private planBot(i: number) {
    const p = this.players[i]
    const paper = this.paper(i)
    p.base ??= 0
    p.angle ??= 0
    const err = (Math.random() + Math.random() + Math.random() - 1.5) * (paper.mirror ? 46 : paper.lantern ? 30 : 22)
    const read = 750 + Math.random() * 600 + (paper.back ? 900 : 0) + (paper.mirror ? 900 : 0)
    const start = p.upAt + read
    p.bot = {
      from: p.angle, to: paper.target + err, start, end: start + 900 + Math.random() * 1300,
      tipAt: paper.back ? p.upAt + 450 + Math.random() * 300 : Infinity,
      swipe: paper.misprint ? Math.random() < 0.6 : Math.random() < 0.02,
    }
  }

  private playBot(i: number, now: number) {
    const p = this.players[i]
    const b = p.bot
    if (!b || !p.up) return
    if (now > b.tipAt) {
      b.tipAt = Infinity
      this.tip(i, 0)
      window.setTimeout(() => this.untip(i), 260)
    }
    const t = Math.max(0, Math.min(1, (now - b.start) / (b.end - b.start)))
    p.angle = b.from + (b.to - b.from) * t * t * (3 - 2 * t)
    if (t < 1 || p.tipped || now < b.end + 220) return
    if (b.swipe) this.swipe(i, Math.random() < 0.5 ? 20 : 160)
    else this.stick(i)
  }

  /** Runs on real time and not on frames, so that a slow TV changes nothing. */
  protected play() {
    const now = performance.now()
    this.players.forEach((p, i) => {
      const place = this.scene.place(i)
      if (now >= p.walkAt) {
        p.walkAt = Infinity
        place.walk()
      }
      if (p.n < 0) return
      if (!p.up && now >= p.upAt) {
        p.up = true
        p.upAt = Infinity
        place.deal(this.paper(i), this.off(i))
      }
      if (!p.up) return
      if (this.seats[i].bot) this.playBot(i, now)
      if (p.up) place.aim = this.off(i)
    })
  }

}

const kindOf = ({ points }: Verdict, how: 'stick' | 'swipe') => (points === 3 || (how === 'swipe' && points) ? 'perfect' : points ? 'late' : 'wrong')

const plain = { lantern: false, back: false, mirror: false }
/** One of each thing to do. The lantern and the mirror stay a surprise. */
const LESSONS: { paper: Paper; cue: string }[] = [
  { paper: { ...plain, target: 60 }, cue: 'Turn, then tap' },
  { paper: { ...plain, target: -40, back: true }, cue: 'Blank? Tip away and back' },
  { paper: { ...plain, target: 30, misprint: 'mirrored' }, cue: 'Looks wrong? Swipe' },
]

/** The tutorial: every move once, and then ordinary papers for as long as people like. Nothing counts. */
export class FuPractice extends Hanging implements TutorialInfo {
  readonly title = 'What the Fu'
  readonly goal = 'Your phone is the paper. Turn it like a steering wheel until Fu hangs upside down.'
  /** Nothing but the first six, because the rest would give the surprises away. */
  protected readonly papers: Paper[] = [
    ...LESSONS.map((l) => l.paper),
    ...Array.from({ length: 5 }, () => paperList().slice(0, 6)).flat().map((p) => ({ ...p, lantern: false })),
  ]

  constructor(...args: ConstructorParameters<typeof Hanging>) {
    super(...args)
    this.seats.forEach((_, i) => {
      this.deal(i, 0, 0)
      this.showCue(i)
    })
  }

  private showCue(i: number) {
    const text = LESSONS[this.players[i].n]?.cue ?? 'Tap Ready when you are'
    this.cues[i].replaceChildren(...(this.paper(i).back ? [] : [example()]), el('b', {}, text))
  }

  protected done(i: number, verdict: Verdict, how: 'stick' | 'swipe') {
    const { n } = this.players[i]
    this.pops[i].show(verdict.says, kindOf(verdict, how))
    const lesson = n < LESSONS.length
    if (this.seats[i].bot && n >= LESSONS.length - 1) {
      this.cues[i].replaceChildren(el('b', {}, 'Ready'))
      this.players[i].n = -1
      return
    }
    // The same one again until it goes well. The first few don't have to be perfect.
    const well = verdict.points >= (how === 'stick' ? 2 : 1)
    this.next(i, lesson && !well ? n : n + 1, how)
    this.showCue(i)
  }

  update() {
    this.play()
    const area = this.live.getBoundingClientRect()
    this.labels.fit(this.scene, area.top, area.bottom)
    this.scene.setCovered(this.labels.nameHeight * 0.8, this.cues[0].offsetHeight * 1.1)
  }

  destroy() {
    this.scene.setCovered(0, 0)
    this.scene.setPlaces(this.seats.map((s) => s.color))
  }
}

/** A minute of paper. Everyone gets the same ones in the same order. */
export class WhatTheFu extends Hanging implements Minigame {
  protected readonly papers = paperList()
  private readonly minute: Minute
  private readonly turns: { score: number; straight: number }[]
  private readonly bar: GameBar
  private readonly hud: HTMLElement

  constructor(
    seats: Seat[], scene: FuScene, sound: Sound, root: HTMLElement,
    send: Send<FuTvMsg>,
    onDone: (results: Result[]) => void,
  ) {
    super(seats, scene, sound, send)
    this.turns = seats.map(() => ({ score: 0, straight: 0 }))
    this.bar = new GameBar(sound, 'Make it hang like this')
    // The right one is always there to compare with.
    this.bar.root.firstElementChild!.append(example())
    this.hud = el('div', { class: 'hud fu' }, this.live, this.bar.root)
    root.append(this.hud)
    seats.forEach((_, i) => {
      this.labels.score(i, 0)
      this.deal(i, 0, 0)
    })
    this.minute = new Minute(this.bar, sound, seats, send, {
      play: () => this.play(),
      rest: () => seats.forEach((_, i) => scene.place(i).clear()),
      done: () => onDone(this.turns.map((t) => ({ score: t.score, tieBreak: t.straight }))),
    }, { late: LATE_MS, results: RESULTS_MS })
  }

  protected done(i: number, verdict: Verdict, how: 'stick' | 'swipe') {
    const turn = this.turns[i]
    turn.score += verdict.points
    if (verdict.points === 3) turn.straight++
    this.labels.score(i, turn.score)
    this.pops[i].show(verdict.points ? `${verdict.says} +${verdict.points}` : verdict.says, kindOf(verdict, how))
    if (this.minute.playing) this.next(i, this.players[i].n + 1, how)
  }

  override onPhone(id: string, m: PhoneMsg) {
    if (this.minute.open) super.onPhone(id, m)
  }

  override resume(id: string) {
    if (this.minute.playing) super.resume(id)
    else this.send(id, { t: 'look-up' })
  }

  update() {
    if (!this.minute.update()) return
    this.scene.setCovered(this.labels.nameHeight * 0.5, 0)
    this.labels.fit(this.scene, this.bar.root.offsetHeight, innerHeight)
  }

  destroy() {
    this.scene.setCovered(0, 0)
    this.hud.remove()
  }
}
