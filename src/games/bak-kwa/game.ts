import { el } from '../../shared/dom'
import { PLAY_SECONDS } from '../../shared/format'
import type { BakKwaTvMsg, PhoneMsg } from '../../shared/protocol'
import type { Minigame, Result, Seat } from '../../tv/minigame'
import type { Sound } from '../../tv/sound'
import type { TutorialInfo } from '../../tv/tutorial'
import { arrows, cue, WORDS } from './cue'
import { beganAt, FLIP_MS, CHANGES, judge, OPPOSITE, PRACTICE, REGRIP_MS, SERVE_MS, sliceList, stage, timing, type Cooked, type Kind, type Move, type Slice, type Timing, type Verdict } from './rules'
import { cardScale, isNarrow, type BakKwaScene } from './scene'

/** Time to read the screen and get a grip before the practice slice starts to cook. */
const READ_MS = 5000
/** How long after the end a move that began in time may still arrive. */
const LATE_SECONDS = 1
/** The end, with a moment to look at the plates. */
const LAST_SECONDS = 2.4
const MOVES: Move[] = [...PRACTICE.flips, 'lift']

const SAYS: Record<Verdict, string> = {
  raw: 'Still raw!', early: 'Too early!', perfect: 'Perfect!', late: 'Too late!', burnt: 'Chao ta!',
}
const plainWord = (move: Move) => WORDS[move].toLowerCase().replace('!', '')

interface Cook {
  /** Goes up with every side, so that a late message can't count for the wrong one. */
  step: number
  /** When this side landed, or will land. */
  sideAt: number
  /** The side is on the grill, and the phone knows. */
  told: boolean
  /** The phone is turning over right now, and this is how long the side had cooked when that began. */
  heldMs?: number
  /** A bot's next move. */
  plan: { move: Move; at: number }
  burnt: boolean
  /** How many moves in a row were the exact opposite of what was asked. */
  opposites: number
}

interface Label { root: HTMLElement; score: HTMLElement; arrow: HTMLElement; cue: HTMLElement; pop: HTMLElement }

/** What practice and the real thing share: a grill for everyone, cooking at its own pace. */
abstract class Grilling {
  protected readonly cooks: Cook[]
  protected readonly labels: Label[] = []
  /** Where everyone is: which slice, and how many flips it has had. */
  protected readonly at: { slice: number; flip: number }[]
  /** Goes over the scene: a name, what to do and how it went, for each grill. */
  readonly live = el('div', { class: 'grills' })
  private readonly sizzle: (gain: number) => void

  constructor(
    protected readonly seats: Seat[],
    protected readonly scene: BakKwaScene,
    protected readonly sound: Sound,
    protected readonly send: (id: string, msg: BakKwaTvMsg) => void,
  ) {
    this.cooks = seats.map(() => ({ step: 0, sideAt: Infinity, told: false, plan: { move: 'lift', at: Infinity }, burnt: false, opposites: 0 }))
    this.at = seats.map(() => ({ slice: 0, flip: 0 }))
    for (const s of seats) {
      const score = el('b', {}, '')
      const arrow = el('div', { class: 'arrow' })
      const cueBox = el('div', { class: 'cue-box' })
      const pop = el('div', { class: 'pop' })
      const label = el('div', { class: 'label', style: `--c:${s.color};--ink:${s.ink}` }, el('div', { class: 'name' }, el('span', {}, s.name), score), arrow, cueBox, pop)
      this.labels.push({ root: label, score, arrow, cue: cueBox, pop })
      this.live.append(label)
    }
    this.sizzle = sound.sizzle(0.18)
    scene.setCues(true)
  }

  /** How many opposite moves in a row it takes to blame the phone. */
  protected abstract readonly patience: number
  /** Moves that begin after this don't count. */
  protected endsAt = Infinity
  protected abstract readonly slices: Slice[]
  /** A move was made. `ms` is how long the side had been cooking. */
  protected abstract moved(i: number, move: Move, ms: number): void

  private slice(i: number) {
    return this.slices[this.at[i].slice % this.slices.length]
  }

  protected kind(i: number): Kind {
    return this.slice(i).kind
  }

  protected timing(i: number): Timing {
    return timing(this.kind(i), this.slice(i).waits[this.at[i].flip])
  }

  /** How the side underneath looks after `ms`. */
  protected cooked(i: number, ms: number): Cooked {
    return { stage: stage(this.timing(i), ms), changes: CHANGES[this.kind(i)].filter((at) => ms >= at).length }
  }

  protected wanted(i: number): Move {
    return this.slice(i).flips[this.at[i].flip] ?? 'lift'
  }

  /** On to the next side, or to the next slice after a lift. `done` is how cooked this side got. */
  protected next(i: number, move: Move, done: Cooked) {
    const at = this.at[i]
    if (this.wanted(i) === 'lift') {
      at.slice++
      at.flip = 0
      this.scene.grill(i).serve(move, done, this.kind(i))
      this.nextSide(i, SERVE_MS)
    } else {
      at.flip++
      this.scene.grill(i).flip(move, done)
      this.nextSide(i, FLIP_MS)
    }
  }

  protected stopCooking() {
    this.sizzle(0)
    this.scene.setCues(false)
    this.labels.forEach((l) => {
      l.cue.replaceChildren()
      l.arrow.replaceChildren()
    })
  }

  /** The next side will be on the grill after `ms`. */
  protected nextSide(i: number, ms: number) {
    const c = this.cooks[i]
    c.step++
    c.sideAt = performance.now() + ms
    c.told = c.burnt = false
    this.labels[i].arrow.replaceChildren()
    this.hold(i)
    if (this.seats[i].bot && ms < Infinity) this.planBot(i)
  }

  private hold(i: number, ms?: number) {
    this.cooks[i].heldMs = ms
    this.scene.grill(i).holding = ms !== undefined
  }

  /** A beginner: often late, and sometimes the wrong way. It gets about 28 points in a minute. */
  private planBot(i: number) {
    const { perfect, late } = this.timing(i)
    this.cooks[i].plan = {
      move: Math.random() < 0.19 ? MOVES[Math.floor(Math.random() * MOVES.length)] : this.wanted(i),
      at: Math.max(0, perfect + (late - perfect) * (1 + (Math.random() + Math.random() - 1) * 1.8)),
    }
  }

  onPhone(id: string, m: PhoneMsg) {
    const i = this.seats.findIndex((s) => s.id === id)
    const c = this.cooks[i]
    if (!c) return
    if (m.t === 'bye') this.hold(i)
    if ((m.t !== 'bk-moving' && m.t !== 'bk-move') || m.step !== c.step || !c.told) return
    if (m.t === 'bk-moving' && !m.on) return this.hold(i)
    if (![m.ms, m.clear, m.ago].every(Number.isFinite)) return
    // Nobody can start a move in the future, or after time is up.
    const now = performance.now() - c.sideAt
    const within = (ms: number) => Math.max(0, Math.min(ms, now, Math.max(m.ms, this.endsAt - c.sideAt)))
    const lag = Math.max(0, now - Math.max(0, m.ago) - m.clear)
    const began = within(beganAt(this.timing(i), within(m.ms), within(m.clear), lag))
    // The meat already looks the way it will be scored.
    if (m.t === 'bk-moving') this.hold(i, began)
    else if (MOVES.includes(m.move)) this.moved(i, this.straighten(i, m.move), began)
  }

  /**
   * Someone may flip the wrong way once. If it keeps being the exact opposite,
   * the phone has its sides swapped, so put that right and count this one.
   */
  private straighten(i: number, move: Move): Move {
    const c = this.cooks[i]
    const wanted = this.wanted(i)
    if (OPPOSITE[move] !== wanted) c.opposites = 0
    else if (++c.opposites >= this.patience) {
      c.opposites = 0
      this.send(this.seats[i].id, { t: 'bk-swap' })
      return wanted
    }
    return move
  }

  resume(id: string) {
    const i = this.seats.findIndex((s) => s.id === id)
    if (i < 0) return
    this.hold(i)
    if (this.cooks[i].told) this.tellSide(i)
  }

  private tellSide(i: number) {
    const c = this.cooks[i]
    const { perfect, late, burnt } = this.timing(i)
    const elapsed = Math.round(performance.now() - c.sideAt)
    this.send(this.seats[i].id, { t: 'bk-side', step: c.step, first: c.step === 1, elapsed, lock: REGRIP_MS - FLIP_MS, perfect, late, burnt })
  }

  /** Cooks every side. It runs on real time and not on frames, so that a slow TV changes nothing. */
  protected cook(ring: boolean) {
    this.cooks.forEach((c, i) => {
      const now = performance.now()
      const grill = this.scene.grill(i)
      if (now < c.sideAt) return grill.setRing()
      if (!c.told) {
        c.told = true
        if (!this.seats[i].bot) this.tellSide(i)
        const move = this.wanted(i)
        const picture = arrows(move)
        this.labels[i].arrow.replaceChildren(picture)
        this.labels[i].cue.replaceChildren(cue(move))
        picture.animate([{ transform: 'scale(.7)' }, { transform: 'none' }], { duration: 160, easing: 'ease-out' })
      }
      const { early, perfect, late, burnt } = this.timing(i)
      // A side stops cooking while it is held up, because it is scored from then.
      const ms = c.heldMs ?? now - c.sideAt
      grill.setCooked(this.cooked(i, ms))
      if (ring) {
        const all = burnt + early * 0.3
        grill.setRing({ at: Math.min(1, ms / all), from: perfect / all, to: late / all })
      }
      if (ms > burnt && !c.burnt) {
        c.burnt = true
        this.sound.flare()
      }
      if (this.seats[i].bot && now > c.sideAt + c.plan.at) this.moved(i, c.plan.move, c.plan.at)
    })
  }

  protected pop(i: number, text: string, verdict: Verdict, correct: boolean) {
    const { pop } = this.labels[i]
    pop.textContent = text
    pop.className = `pop ${correct ? verdict : 'wrong'}`
    pop.getAnimations().forEach((a) => a.cancel())
    pop.animate([
      { transform: 'scale(.6)', opacity: 0 },
      { transform: 'scale(1.08)', opacity: 1, offset: 0.12 },
      { transform: 'none', opacity: 1, offset: 0.78 },
      { transform: 'translateY(-30%)', opacity: 0 },
    ], { duration: 1300, fill: 'forwards' })
    if (verdict === 'perfect' && correct) this.sound.perfect(i)
    this.sound.slap(i)
  }

  /** Fits the grills between these two heights on the screen. */
  protected layout(top: number, bottom: number) {
    this.scene.setArea({ x: 0, y: top, w: innerWidth, h: bottom - top })
    const u = Math.min(innerWidth / 100, innerHeight * 0.0178)
    this.labels.forEach(({ root, arrow, cue, pop }, i) => {
      const r = this.scene.rect(i)
      const { x, y, size } = this.scene.meat(i)
      arrow.style.transform = `translate(${x}px, ${y}px) scale(${size / 100})`
      cue.style.scale = pop.style.scale = String(cardScale(r, u))
      // Next to the name if there is room, and otherwise below it.
      pop.classList.toggle('below', isNarrow(r, u))
      root.style.transform = `translate(${r.x}px, ${r.y}px)`
      root.style.width = `${r.w}px`
      root.style.height = `${r.h}px`
    })
  }
}

/**
 * The tutorial: a slice that takes every move once, and then ordinary ones for as
 * long as people like. A ring shows the timing. Nothing counts, and each step
 * waits until the move is right.
 */
export class BakKwaPractice extends Grilling implements TutorialInfo {
  readonly title = 'Bak Kwa Grill'
  readonly goal = 'Your phone is the meat. Hold it flat, words facing you, and flip when the edges glow.'
  protected readonly patience = 2
  protected readonly slices: Slice[] = [PRACTICE, ...sliceList()]

  constructor(...args: ConstructorParameters<typeof Grilling>) {
    super(...args)
    this.labels.forEach((l) => l.cue.append(el('div', { class: 'cue ready' }, el('b', {}, 'Words facing you'))))
    this.seats.forEach((_, i) => this.nextSide(i, READ_MS))
  }

  protected moved(i: number, move: Move, ms: number) {
    const correct = move === this.wanted(i)
    const { verdict } = judge(this.timing(i), ms, correct)
    this.pop(i, correct ? SAYS[verdict] : `That was ${plainWord(move)}`, verdict, correct)
    const done = this.cooked(i, ms)
    if (!correct) {
      this.scene.grill(i).flip(move, done)
      return this.nextSide(i, FLIP_MS)
    }
    this.next(i, move, done)
    // One slice is enough for a bot.
    if (!this.seats[i].bot || !this.at[i].slice) return
    this.nextSide(i, Infinity)
    this.labels[i].cue.replaceChildren(el('div', { class: 'cue ready' }, el('b', {}, 'Ready')))
  }

  update() {
    this.cook(true)
    const area = this.live.getBoundingClientRect()
    this.layout(area.top, area.bottom)
  }

  destroy() {
    this.stopCooking()
    this.scene.setPlaces(this.seats.map((s) => s.color))
  }
}

/** A minute of grilling. Everyone gets the same slices in the same order. */
export class BakKwa extends Grilling implements Minigame {
  protected readonly patience = 3
  private phase: 'cook' | 'last' | 'done' = 'cook'
  private since = performance.now()
  private beeped = 0
  private rested = false
  protected readonly slices = sliceList()
  private readonly turns: { score: number; perfects: number }[]
  private readonly title = el('b', { class: 'phase' }, 'Flip when the edges glow')
  private readonly clock = el('b', { class: 'clock' })
  private readonly bar = el('header', { class: 'bar' }, this.title, this.clock)
  private readonly hud = el('div', { class: 'hud' }, this.live, this.bar)

  constructor(
    seats: Seat[], scene: BakKwaScene, sound: Sound, root: HTMLElement,
    send: (id: string, msg: BakKwaTvMsg) => void,
    private readonly onDone: (results: Result[]) => void,
  ) {
    super(seats, scene, sound, send)
    this.turns = seats.map(() => ({ score: 0, perfects: 0 }))
    root.append(this.hud)
    seats.forEach((_, i) => {
      scene.grill(i).place(this.kind(i))
      this.labels[i].score.textContent = '0'
      this.nextSide(i, 0)
    })
    sound.gong()
  }

  protected moved(i: number, move: Move, ms: number) {
    if (this.phase === 'done' || (this.phase === 'last' && this.cooks[i].sideAt + ms > this.since)) return
    const turn = this.turns[i]
    const correct = move === this.wanted(i)
    const { verdict, points } = judge(this.timing(i), ms, correct)
    const done = this.cooked(i, ms)
    turn.score += points
    if (verdict === 'perfect' && correct) turn.perfects++
    this.labels[i].score.textContent = String(turn.score)
    const text = correct ? SAYS[verdict] : `Not ${plainWord(move)}!`
    this.pop(i, points ? `${text} +${points}` : text, verdict, correct)
    this.next(i, move, done)
  }

  override resume(id: string) {
    this.send(id, { t: this.phase === 'cook' ? 'bk-hold' : 'bk-rest' })
    if (this.phase === 'cook') super.resume(id)
  }

  update() {
    const s = (performance.now() - this.since) / 1000
    if (this.phase === 'cook') {
      const n = Math.max(0, Math.ceil(PLAY_SECONDS - s))
      this.clock.textContent = String(n)
      if (n !== this.beeped && n > 0 && n <= 5) this.sound.tick()
      this.beeped = n
      if (s > PLAY_SECONDS) this.end()
      else this.cook(false)
    } else if (this.phase === 'last') {
      if (s > LATE_SECONDS && !this.rested) {
        this.rested = true
        this.seats.forEach((p) => p.bot || this.send(p.id, { t: 'bk-rest' }))
      }
      if (s > LAST_SECONDS) {
        this.phase = 'done'
        return this.onDone(this.turns.map((t) => ({ score: t.score, tieBreak: t.perfects })))
      }
    }
    this.layout(this.bar.offsetHeight, innerHeight)
  }

  private end() {
    this.phase = 'last'
    this.since = this.endsAt = performance.now()
    this.title.textContent = 'Time’s up'
    this.stopCooking()
    this.sound.gong()
  }

  destroy() {
    this.stopCooking()
    this.hud.remove()
  }
}
