import './checkout.css'
import { el } from '../../shared/dom'
import type { PhoneMsg } from '../../shared/protocol'
import { part, STILL, unit, type Quat } from '../../shared/quat'
import { smooth } from '../../shared/maths'
import { GameBar } from '../../tv/clock'
import { PlayerLabels } from '../../tv/labels'
import type { Minigame, Result, Review, Seat, Send } from '../../tv/minigame'
import { Minute } from '../../tv/minute'
import { PopUp } from '../../tv/pop'
import type { Sound } from '../../tv/sound'
import type { TutorialInfo } from '../../tv/tutorial'
import { sign } from './art'
import type { CheckoutTvMsg } from './messages'
import { PRODUCTS, type Extra } from './products'
import { aimOff, botWorks, EXTRA_POINTS, itemList, placeCodes, planBot, Scan, SCAN_POINTS, STICKER_POINTS, VEG_POINTS, type BotPlan, type Item } from './rules'
import type { CheckoutScene } from './scene'
import { VEGETABLES } from './vegetables'

/** The next item can't scan before this, so that its barcode can be seen first. */
const NEXT_MS = 260
/** A message just before the end may arrive a little later. */
const LATE_MS = 250
const RESULTS_MS = 2200
/** Someone who hasn't got anywhere for this long may have forgotten what to do. A barcode takes a while to find. */
const HINT_MS = 3000
const FIND_MS = 6000

interface Player {
  /** Which item, counting from 0. */
  n: number
  q: Quat
  scan?: Scan
  upAt: number
  /** The extra move that this item needs right now, and how much of it is done. */
  work?: { what: Extra; part: number }
  /** When they last got somewhere with this item. */
  movedAt: number
  bot?: BotPlan
  /** When a bot begins and ends its extra move. */
  working?: { from: number; to: number }
}

/** What to do, and the move that goes with it. */
interface Cue { text: string; move?: Extra }

/** What practice and the real thing share: a checkout for everyone, and item after item. */
abstract class Checkouts {
  protected readonly players: Player[]
  protected readonly labels: PlayerLabels
  readonly live: HTMLElement
  protected readonly cues: HTMLElement[]
  protected readonly pops: PopUp[]
  protected abstract readonly items: Item[]

  constructor(
    protected readonly seats: Seat[],
    protected readonly scene: CheckoutScene,
    protected readonly sound: Sound,
    protected readonly send: Send<CheckoutTvMsg>,
  ) {
    this.players = seats.map(() => ({ n: -1, q: STILL, upAt: Infinity, movedAt: 0 }))
    this.labels = new PlayerLabels(seats)
    this.live = this.labels.root
    this.cues = seats.map(() => el('div', { class: 'co-cue' }))
    this.pops = seats.map(() => new PopUp('pop co-pop', 1000, 0.3))
    seats.forEach((_, i) => this.labels.add(i, this.cues[i], this.pops[i].root))
  }

  /** The player is done with their item. The next one should be dealt from here. */
  protected abstract done(i: number, item: Item, points: number): void

  /** What the cue over a player's part says, if anything. */
  protected abstract cue(i: number): Cue | undefined

  protected item(i: number): Item {
    return this.items[this.players[i].n % this.items.length]
  }

  protected deal(i: number, n: number, beep = false) {
    const p = this.players[i]
    const now = performance.now()
    p.n = n
    p.upAt = now + (n ? NEXT_MS : 0)
    const item = this.item(i)
    const codes = item.kind === 'scan' ? placeCodes(item, p.q) : undefined
    p.scan = codes && new Scan(codes)
    p.movedAt = p.upAt
    const extra = this.extra(i)
    p.work = extra && extra !== 'raise' ? { what: extra, part: 0 } : undefined
    const place = this.scene.place(i)
    place.aim = p.q
    place.deal(item, codes)
    if (this.seats[i].bot) {
      // It turns a packet round before it smooths it, but shakes first.
      p.bot = extra === 'shake' ? undefined : planBot(item, codes, p.q, p.upAt)
      p.working = p.work && botWorks(extra === 'smooth' ? p.bot!.end : p.upAt)
    } else this.tell(i, beep)
  }

  private extra(i: number) {
    const item = this.item(i)
    return item.kind === 'scan' ? PRODUCTS[item.product].extra : undefined
  }

  /** What helps someone who is stuck. */
  protected help(i: number): Cue {
    const p = this.players[i]
    if (this.item(i).kind === 'veg') return { text: 'Tap it on your phone' }
    switch (p.work?.what) {
      case 'shake': return { text: 'Shake off the ice', move: 'shake' }
      case 'raise': return { text: 'Raise your phone', move: 'raise' }
      // The barcode is on the back, so this is when it points at the scanner.
      case 'smooth': return aimOff(p.q, 1) > 42 ? { text: 'Turn your screen to face you' } : { text: 'Spread two fingers', move: 'smooth' }
    }
    return { text: 'Point the barcode at the scanner' }
  }

  /** The same, but only once they have been stuck for a while. */
  protected late(i: number): Cue | undefined {
    const p = this.players[i]
    const patience = p.work || this.item(i).kind === 'veg' ? HINT_MS : FIND_MS
    return performance.now() - p.movedAt > patience ? this.help(i) : undefined
  }

  private showCue(i: number) {
    const cue = this.players[i].n < 0 ? undefined : this.cue(i)
    const key = cue ? `${cue.text}${cue.move ?? ''}` : ''
    const root = this.cues[i]
    if (root.dataset.cue === key) return
    root.dataset.cue = key
    root.replaceChildren(...(cue?.move ? [sign(cue.move)] : []), ...(cue ? [el('b', {}, cue.text)] : []))
  }

  /** They have done this much of the extra move. */
  private work(i: number, part: number) {
    const p = this.players[i]
    const item = this.item(i)
    if (!p.work || part <= p.work.part) return
    p.work.part = part
    p.movedAt = performance.now()
    const place = this.scene.place(i)
    if (p.work.what !== 'raise') {
      place.work(part)
      this.sound.hiss(p.work.what === 'shake' ? 5200 : 2600, 1400, 0.12, 0.1)
    }
    if (part < 1) return
    const { what } = p.work
    p.work = p.working = undefined
    if (what === 'raise') {
      place.waiting = false
      this.sound.perfect(i)
      this.pops[i].show(`Approved! +${EXTRA_POINTS}`, 'perfect')
      return this.finish(i, item, EXTRA_POINTS)
    }
    if (what === 'shake' && this.seats[i].bot) p.bot = planBot(item, p.scan!.codes, p.q, p.movedAt)
  }

  private tell(i: number, beep = false) {
    const item = this.item(i)
    const { work } = this.players[i]
    this.send(this.seats[i].id, {
      t: 'co-item', n: this.players[i].n, ...(beep && { beep }), ...(item.kind === 'veg' && { choices: item.choices }), ...(work && { work: work.what }),
    })
  }

  resume(id: string) {
    const i = this.seats.findIndex((s) => s.id === id)
    if (i >= 0 && this.players[i].n >= 0) this.tell(i)
  }

  onPhone(id: string, m: PhoneMsg) {
    const i = this.seats.findIndex((s) => s.id === id)
    const p = this.players[i]
    if (!p) return
    if (m.t === 'co-pose') {
      if (!Array.isArray(m.q) || m.q.length !== 4 || !m.q.every(Number.isFinite) || !m.q.some(Boolean)) return
      // What it did until now still counts, even if this TV is slow.
      this.look(i)
      p.q = unit(m.q)
      this.look(i)
    } else if (m.t === 'co-pick' && m.n === p.n) this.pick(i, m.veg)
    else if (m.t === 'co-work' && m.n === p.n && Number.isFinite(m.part)) this.work(i, Math.min(1, m.part))
  }

  private pick(i: number, veg: number) {
    const item = this.item(i)
    if (item.kind !== 'veg' || !item.choices.includes(veg)) return
    // The phone starts again from how it is held at this moment.
    this.players[i].q = STILL
    const right = veg === item.veg
    if (right) this.sound.perfect(i)
    else this.sound.tone(180, 120, 0.22, 0.2, 'square')
    this.pops[i].show(right ? VEGETABLES[item.veg].name : `That’s ${VEGETABLES[item.veg].name}`, right ? 'perfect' : 'wrong')
    this.finish(i, item, right ? VEG_POINTS : 0)
  }

  /** Whether a barcode has been scanned by now. */
  private look(i: number) {
    const p = this.players[i]
    const now = performance.now()
    if (p.n < 0 || !p.scan || p.work || now < p.upAt) return
    const hit = p.scan.look(p.q, now)
    if (!hit) return
    // The beep, a bit higher for a discount.
    const note = hit === 'sticker' ? 1650 : 1320
    this.sound.tone(note, note, 0.11, 0.2, 'square')
    this.scene.place(i).scanned()
    const extra = this.extra(i)
    if (extra === 'raise') {
      // Nobody can buy beer without someone having a look.
      p.scan = undefined
      p.work = { what: 'raise', part: 0 }
      p.movedAt = now
      this.scene.place(i).waiting = true
      this.pops[i].show('Please wait for assistance', 'late')
      if (this.seats[i].bot) p.working = botWorks(now)
      else this.tell(i, true)
      return
    }
    const points = extra ? EXTRA_POINTS : hit === 'sticker' ? STICKER_POINTS : SCAN_POINTS
    if (points > 1) this.pops[i].show(`${extra === 'shake' ? 'Defrosted!' : extra ? 'Smooth!' : 'Discount!'} +${points}`, 'perfect')
    this.finish(i, this.item(i), points)
  }

  private finish(i: number, item: Item, points: number) {
    this.players[i].scan = undefined
    this.done(i, item, points)
  }

  private playBot(i: number, now: number) {
    const p = this.players[i]
    const { working } = p
    if (working && now > working.from) this.work(i, Math.min(1, Math.floor((4 * (now - working.from)) / (working.to - working.from)) / 4))
    const b = p.bot
    if (!b) return
    p.q = part(b.from, b.to, smooth(Math.max(0, Math.min(1, (now - b.start) / (b.end - b.start)))))
    if (b.pick === undefined || now < b.end) return
    p.bot = undefined
    this.pick(i, b.pick)
  }

  /** Runs on real time and not on frames, so that a slow TV changes nothing. */
  protected play() {
    const now = performance.now()
    this.players.forEach((p, i) => {
      if (p.n < 0) return
      if (this.seats[i].bot) this.playBot(i, now)
      this.look(i)
      const place = this.scene.place(i)
      place.aim = p.q
      place.glow = (p.work?.what === 'shake' ? 0 : p.scan?.glow(p.q)) ?? 0
      this.showCue(i)
    })
  }
}

const plain = { kind: 'scan', far: false, sticker: false } as const
const called = (name: string) => PRODUCTS.findIndex((p) => p.name === name)
/** One of each thing to do. `cue` is for the ones that need more than the usual help. */
const LESSONS: { item: Item; cue?: string }[] = [
  { item: { ...plain, product: called('Cream Crackers') } },
  { item: { ...plain, product: called('Washing Powder'), far: true } },
  { item: { kind: 'veg', veg: 0, choices: [2, 0, 3, 1] }, cue: 'No barcode? Tap it on your phone' },
  { item: { ...plain, product: called('Fish Balls') } },
  { item: { ...plain, product: called('Prawn Crackers') } },
  { item: { ...plain, product: called('Tissue'), sticker: true }, cue: 'Yellow sticker: 2 points' },
  { item: { ...plain, product: called('Lager') } },
]

/** The tutorial: one of everything, and then ordinary items for as long as people like. Nothing counts. */
export class CheckoutPractice extends Checkouts implements TutorialInfo {
  readonly title = 'Check Me Out'
  readonly goal = 'Your phone is the item. Find the barcode, then turn it away from you, towards the scanner.'
  protected readonly items: Item[] = [...LESSONS.map((l) => l.item), ...itemList().slice(0, 40)]

  constructor(...args: ConstructorParameters<typeof Checkouts>) {
    super(...args)
    this.seats.forEach((_, i) => this.deal(i, 0))
  }

  protected cue(i: number): Cue {
    const { n } = this.players[i]
    if (n >= LESSONS.length) return this.late(i) ?? { text: 'Tap Ready when you are' }
    const { cue } = LESSONS[n]
    return cue ? { text: cue } : this.help(i)
  }

  protected done(i: number, item: Item, points: number) {
    const { n } = this.players[i]
    if (this.seats[i].bot && n >= LESSONS.length - 1) {
      this.cues[i].replaceChildren(el('b', {}, 'Ready'))
      this.players[i].n = -1
      this.scene.place(i).clear()
      return
    }
    // The sticker's lesson comes again if they scanned the original.
    const again = n < LESSONS.length && item.kind === 'scan' && item.sticker && points < STICKER_POINTS
    this.deal(i, again ? n : n + 1, item.kind === 'scan')
  }

  update() {
    this.play()
    const area = this.live.getBoundingClientRect()
    this.labels.fit(this.scene, area.top, area.bottom)
    this.scene.setCovered(this.labels.nameHeight * 0.6, this.cues[0].offsetHeight)
  }

  destroy() {
    this.scene.setCovered(0, 0)
    this.scene.setPlaces(this.seats.map((s) => s.color))
  }
}

/** A minute at the checkout. Everyone gets the same items in the same order. */
export class CheckMeOut extends Checkouts implements Minigame {
  protected readonly items = itemList()
  private readonly minute: Minute
  /** `at` is when they got their last point. */
  private readonly turns: { score: number; at: number }[]
  private readonly bar: GameBar
  private readonly hud: HTMLElement

  constructor(
    seats: Seat[], scene: CheckoutScene, sound: Sound, root: HTMLElement,
    send: Send<CheckoutTvMsg>,
    onDone: (results: Result[], review: Review) => void,
  ) {
    super(seats, scene, sound, send)
    this.turns = seats.map(() => ({ score: 0, at: 0 }))
    this.bar = new GameBar(sound, 'Check Me Out')
    this.hud = el('div', { class: 'hud checkout' }, this.live, this.bar.root)
    root.append(this.hud)
    seats.forEach((_, i) => {
      this.labels.score(i, 0)
      this.deal(i, 0)
    })
    this.minute = new Minute(this.bar, sound, seats, send, {
      play: () => this.play(),
      rest: () => seats.forEach((_, i) => this.stop(i)),
      done: () => onDone(this.turns.map((t) => ({ score: t.score, tieBreak: -t.at })), { empty: (winner) => this.haul(winner) }),
    }, { late: LATE_MS, results: RESULTS_MS })
  }

  protected cue(i: number) {
    return this.late(i)
  }

  private stop(i: number) {
    this.players[i].n = -1
    this.cues[i].replaceChildren()
    this.scene.place(i).waiting = false
    this.scene.place(i).clear()
  }

  protected done(i: number, item: Item, points: number) {
    const turn = this.turns[i]
    if (points) {
      turn.score += points
      turn.at = this.minute.ms
      this.scene.place(i).haul.push(item)
    }
    this.labels.score(i, turn.score)
    if (this.minute.playing) this.deal(i, this.players[i].n + 1, item.kind === 'scan')
    else this.stop(i)
  }

  /** The scene shows what the winner bought, and this goes over it. */
  private haul(winner: number) {
    const { length } = this.scene.place(winner).haul
    return el('section', { class: 'beside empty co-haul' }, el('p', {}, `${this.seats[winner].name}’s shopping: ${length} ${length === 1 ? 'item' : 'items'}`))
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
    this.scene.setCovered(this.labels.nameHeight * 0.6, 0)
    this.labels.fit(this.scene, this.bar.root.offsetHeight, innerHeight)
  }

  destroy() {
    this.scene.setCovered(0, 0)
    this.hud.remove()
  }
}
