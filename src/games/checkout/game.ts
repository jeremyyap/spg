import './checkout.css'
import { el } from '../../shared/dom'
import type { PhoneMsg } from '../../shared/protocol'
import { part, STILL, unit, type Quat } from '../../shared/quat'
import { smooth } from '../../shared/maths'
import { beside } from '../../tv/beside'
import { GameBar } from '../../tv/clock'
import { PlayerLabels } from '../../tv/labels'
import type { Minigame, Result, Review, Seat, Send } from '../../tv/minigame'
import { Minute } from '../../tv/minute'
import { PopUp } from '../../tv/pop'
import type { Sound } from '../../tv/sound'
import type { TutorialInfo } from '../../tv/tutorial'
import { receiptLine } from './art'
import type { CheckoutTvMsg, ReceiptLine } from './messages'
import { itemList, placeCodes, planBot, Scan, SCAN_POINTS, STICKER_POINTS, VEG_POINTS, type BotPlan, type Item } from './rules'
import type { CheckoutScene } from './scene'
import { VEGETABLES } from './vegetables'

/** The next item can't scan before this, so that its barcode can be seen first. */
const NEXT_MS = 260
/** A message just before the end may arrive a little later. */
const LATE_MS = 250
const RESULTS_MS = 2200
/** How many lines of a receipt are kept on the screen. The rest has rolled out of view. */
const RECEIPT_LINES = 12

interface Player {
  /** Which item, counting from 0. */
  n: number
  q: Quat
  scan?: Scan
  upAt: number
  bot?: BotPlan
}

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
    this.players = seats.map(() => ({ n: -1, q: STILL, upAt: Infinity }))
    this.labels = new PlayerLabels(seats)
    this.live = this.labels.root
    this.cues = seats.map(() => el('div', { class: 'co-cue' }))
    this.pops = seats.map(() => new PopUp('pop co-pop', 1000, 0.3))
    seats.forEach((_, i) => this.labels.add(i, this.cues[i], this.pops[i].root))
  }

  /** The player is done with their item. The next one should be dealt from here. */
  protected abstract done(i: number, item: Item, points: number): void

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
    const place = this.scene.place(i)
    place.aim = p.q
    place.deal(item, codes)
    if (this.seats[i].bot) p.bot = planBot(item, codes, p.q, p.upAt)
    else this.tell(i, beep)
  }

  private tell(i: number, beep = false) {
    const item = this.item(i)
    this.send(this.seats[i].id, {
      t: 'co-item', n: this.players[i].n, ...(beep && { beep }), ...(item.kind === 'veg' && { choices: item.choices }),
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
    if (p.n < 0 || !p.scan || now < p.upAt) return
    const hit = p.scan.look(p.q, now)
    if (!hit) return
    // The beep, a bit higher for a discount.
    const note = hit === 'sticker' ? 1650 : 1320
    this.sound.tone(note, note, 0.11, 0.2, 'square')
    this.scene.place(i).scanned()
    if (hit === 'sticker') this.pops[i].show('Discount! +2', 'perfect')
    this.finish(i, this.item(i), hit === 'sticker' ? STICKER_POINTS : SCAN_POINTS)
  }

  private finish(i: number, item: Item, points: number) {
    this.players[i].scan = undefined
    this.done(i, item, points)
  }

  private playBot(i: number, now: number) {
    const p = this.players[i]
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
      place.glow = p.scan?.glow(p.q) ?? 0
    })
  }
}

/** One of each thing to do. */
const LESSONS: { item: Item; cue: string }[] = [
  { item: { kind: 'scan', product: 1, far: false, sticker: false }, cue: 'Point the barcode at the scanner' },
  { item: { kind: 'scan', product: 9, far: true, sticker: false }, cue: 'Point the barcode at the scanner' },
  { item: { kind: 'veg', veg: 0, choices: [2, 0, 3, 1] }, cue: 'No barcode? Tap it on your phone' },
  { item: { kind: 'scan', product: 8, far: false, sticker: true }, cue: 'Yellow sticker: 2 points' },
]

/** The tutorial: one of everything, and then ordinary items for as long as people like. Nothing counts. */
export class CheckoutPractice extends Checkouts implements TutorialInfo {
  readonly title = 'Check Me Out'
  readonly goal = 'Your phone is the item. Find the barcode, then turn it away from you, towards the scanner.'
  protected readonly items: Item[] = [...LESSONS.map((l) => l.item), ...itemList().slice(0, 40)]

  constructor(...args: ConstructorParameters<typeof Checkouts>) {
    super(...args)
    this.seats.forEach((_, i) => {
      this.deal(i, 0)
      this.showCue(i)
    })
  }

  private showCue(i: number) {
    this.cues[i].textContent = LESSONS[this.players[i].n]?.cue ?? 'Tap Ready when you are'
  }

  protected done(i: number, item: Item, points: number) {
    const { n } = this.players[i]
    if (this.seats[i].bot && n >= LESSONS.length - 1) {
      this.cues[i].textContent = 'Ready'
      this.players[i].n = -1
      this.scene.place(i).clear()
      return
    }
    // The sticker's lesson comes again if they scanned the original.
    const again = n < LESSONS.length && item.kind === 'scan' && item.sticker && points < STICKER_POINTS
    this.deal(i, again ? n : n + 1, item.kind === 'scan')
    this.showCue(i)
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
  private readonly turns: { score: number; at: number; receipt: ReceiptLine[] }[]
  private readonly bar: GameBar
  private readonly hud: HTMLElement
  private readonly receipts: HTMLElement[]

  constructor(
    seats: Seat[], scene: CheckoutScene, sound: Sound, root: HTMLElement,
    send: Send<CheckoutTvMsg>,
    onDone: (results: Result[], review: Review) => void,
  ) {
    super(seats, scene, sound, send)
    this.turns = seats.map(() => ({ score: 0, at: 0, receipt: [] }))
    this.bar = new GameBar(sound, 'Check Me Out')
    this.hud = el('div', { class: 'hud checkout' }, this.live, this.bar.root)
    root.append(this.hud)
    this.receipts = seats.map(() => el('ol', { class: 'co-receipt' }))
    seats.forEach((_, i) => {
      this.labels.add(i, this.receipts[i])
      this.labels.score(i, 0)
      this.deal(i, 0)
    })
    this.minute = new Minute(this.bar, sound, seats, send, {
      play: () => this.play(),
      rest: () => seats.forEach((_, i) => scene.place(i).clear()),
      done: () => onDone(this.turns.map((t) => ({ score: t.score, tieBreak: -t.at })), this.review()),
    }, { late: LATE_MS, results: RESULTS_MS })
  }

  protected done(i: number, item: Item, points: number) {
    const turn = this.turns[i]
    const line: ReceiptLine = [item.kind === 'veg' ? 100 + item.veg : item.product, points]
    turn.receipt.push(line)
    if (points) {
      turn.score += points
      turn.at = this.minute.ms
    }
    this.labels.score(i, turn.score)
    this.receipts[i].append(receiptLine(line))
    if (this.receipts[i].childElementCount > RECEIPT_LINES) this.receipts[i].firstElementChild!.remove()
    if (this.minute.playing) this.deal(i, this.players[i].n + 1, item.kind === 'scan')
    else {
      this.scene.place(i).clear()
      this.players[i].n = -1
    }
  }

  private review(): Review {
    const { turns, seats } = this
    return {
      mine: (i) => turns[i].receipt,
      panel: (i) => beside(`${seats[i].name}’s receipt`, turns[i].score,
        el('ol', { class: turns[i].receipt.length > 24 ? 'co-paper many' : 'co-paper' }, ...turns[i].receipt.map(receiptLine))),
      empty: () => el('section', { class: 'beside empty co-hint' },
        ...(seats.some((s) => !s.bot) ? [el('p', {}, 'Tap “Show on TV” on your phone to put your receipt here.')] : [])),
    }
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
