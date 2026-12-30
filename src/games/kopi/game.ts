import { el } from '../../shared/dom'
import { GAMES } from '../../shared/games'
import type { PhoneMsg } from '../../shared/protocol'
import { beside } from '../../tv/beside'
import { GameBar } from '../../tv/clock'
import { PlayerLabels } from '../../tv/labels'
import type { Minigame, Result, Review, Seat, Send } from '../../tv/minigame'
import { Minute } from '../../tv/minute'
import { PopUp } from '../../tv/pop'
import type { Sound } from '../../tv/sound'
import type { TutorialInfo } from '../../tv/tutorial'
import { bubble, customer, madeRow, meaning, named, tick } from './art'
import { type Code, type Drink, decode, encode, isCode, PLAIN, wordsOf } from './drinks'
import type { KopiTvMsg, TrayMade } from './messages'
import { botDrink, botMakes, botReads, botTraySize, judge, MOST, orderList, POINTS, type Served, shapes } from './rules'
import type { KopiScene } from './scene'

/** How long the ticks and crosses stay. The phone doesn't wait for them. */
const REVEAL_MS = 2200
/** A drink that was done just before the end may arrive a little later. */
const LATE_MS = 250
const RESULTS_MS = 3000

/** Where a player is. The phone runs ahead, and this follows its messages. */
interface Player {
  orders: Code[]
  /** The number of the tray's first order. */
  at: number
  held: number
  making: boolean
  made: Code[]
  trays: Served[]
  score: number
  right: number
  /** Until then the last tray is still in view. */
  revealUntil: number
  bot?: { size: number; next: number }
}

/** What goes over one player's table. */
class Counter {
  readonly customer = el('div', { class: 'ko-customer' })
  readonly status = el('div', { class: 'ko-status' })
  readonly pop = new PopUp('pop ko-pop', REVEAL_MS - 150)
  private readonly mugs: HTMLElement[]
  /** Keeps everything inside the player's part of the screen while the camera moves. */
  readonly root: HTMLElement
  private order = -1

  constructor() {
    this.mugs = Array.from({ length: MOST }, () => el('div', { class: 'ko-mug' }))
    this.root = el('div', { class: 'ko-over' }, ...this.mugs, this.customer, this.status, this.pop.root)
  }

  show(n: number, order: Code) {
    if (n === this.order) return
    this.order = n
    this.customer.replaceChildren(bubble(order))
    this.customer.animate([{ transform: 'scale(.7)' }, { transform: 'none' }], { duration: 160, easing: 'ease-out' })
  }

  hide() {
    if (this.order < 0) return
    this.order = -1
    this.customer.replaceChildren()
  }

  name(k: number, drink: Code) {
    this.mugs[k].replaceChildren(el('b', {}, ...named(drink)))
  }

  mark(k: number, right: boolean) {
    const t = tick(right)
    this.mugs[k].append(t)
    t.animate([{ transform: 'scale(0)' }, { transform: 'scale(1.25)', offset: 0.6 }, { transform: 'none' }], { duration: 260, delay: k * 90, fill: 'backwards' })
  }

  clear() {
    for (const m of this.mugs) m.replaceChildren()
  }

  place(table: { spots: { x: number; y: number }[]; size: number; count: number; hat: { x: number; y: number }; up: number; roomy(k: number): boolean }, big: number) {
    const { style } = this.root
    style.setProperty('--big', String(big))
    // The names grow and shrink with the drinks.
    style.setProperty('--px', `${table.size}px`)
    // The words come up with the customer.
    this.customer.style.translate = `${table.hat.x}px ${table.hat.y}px`
    this.customer.style.opacity = String(Math.max(0, Math.min(1, (table.up - 0.55) * 3)))
    this.mugs.forEach((m, k) => {
      const at = table.spots[k]
      if (!at || k >= table.count) return
      m.style.transform = `translate(${at.x}px, ${at.y}px)`
      m.classList.toggle('roomy', table.roomy(k))
    })
  }
}

/** A minute behind the counter. Everyone works at their own speed. */
export class KopiOrder implements Minigame {
  private readonly players: Player[]
  private readonly counters: Counter[]
  private readonly labels: PlayerLabels
  private readonly bar: GameBar
  private readonly hud: HTMLElement
  private readonly minute: Minute

  constructor(
    private readonly seats: Seat[], private readonly scene: KopiScene, private readonly sound: Sound, root: HTMLElement,
    private readonly send: Send<KopiTvMsg>,
    onDone: (results: Result[], review: Review) => void,
  ) {
    const same = shapes()
    const now = performance.now()
    this.players = seats.map((s) => ({
      orders: orderList(same), at: 0, held: 1, making: false, made: [], trays: [], score: 0, right: 0, revealUntil: 0,
      ...(s.bot && { bot: { size: botTraySize(), next: now + botReads() } }),
    }))
    this.labels = new PlayerLabels(seats)
    this.counters = seats.map((_, i) => {
      const c = new Counter()
      this.labels.add(i, c.root)
      this.labels.score(i, 0)
      return c
    })
    this.bar = new GameBar(sound, GAMES.kopi.name)
    this.hud = el('div', { class: 'hud' }, this.labels.root, this.bar.root)
    root.append(this.hud)
    seats.forEach((s, i) => {
      scene.place(i).clear()
      if (!s.bot) this.tell(i)
    })
    this.minute = new Minute(this.bar, sound, seats, send, {
      play: () => this.play(),
      // Whatever is on a tray by now still counts.
      rest: () => this.players.forEach((p, i) => {
        if (p.made.length) this.serve(i)
        this.counters[i].hide()
        this.scene.place(i).meet()
        this.counters[i].status.textContent = ''
      }),
      done: () => onDone(this.players.map((p) => ({ score: p.score, tieBreak: p.right })), this.review()),
    }, { late: LATE_MS, results: RESULTS_MS })
  }

  private tell(i: number) {
    const { orders, at, held, making, made } = this.players[i]
    this.send(this.seats[i].id, { t: 'ko-orders', orders, at, held, making, done: made.length, first: i })
  }

  resume(id: string) {
    const i = this.seats.findIndex((s) => s.id === id)
    if (i < 0) return
    if (this.minute.playing) this.tell(i)
    else this.send(id, { t: 'look-up' })
  }

  onPhone(id: string, m: PhoneMsg) {
    const i = this.seats.findIndex((s) => s.id === id)
    const p = this.players[i]
    if (!p || !this.minute.open) return
    if (m.t === 'ko-more' && m.at === p.at && !p.making && m.held === p.held + 1) this.more(i)
    else if (m.t === 'ko-make' && m.at === p.at && !p.making) this.make(i)
    else if (m.t === 'ko-drink' && m.at === p.at && p.making && m.k === p.made.length && isCode(m.drink)) this.drink(i, m.drink)
  }

  private more(i: number) {
    const p = this.players[i]
    if (p.held < MOST && p.at + p.held < p.orders.length) p.held++
  }

  private make(i: number) {
    const p = this.players[i]
    p.making = true
    p.revealUntil = 0
    this.counters[i].clear()
    this.scene.place(i).lay(p.held)
  }

  private drink(i: number, drink: Code) {
    const p = this.players[i]
    this.scene.place(i).put(p.made.length, drink)
    this.counters[i].name(p.made.length, drink)
    p.made.push(drink)
    this.sound.drop(i)
    if (p.made.length === p.held) this.serve(i)
  }

  private serve(i: number) {
    const p = this.players[i]
    const served = judge(p.made, p.orders.slice(p.at, p.at + p.held))
    p.trays.push(served)
    p.score += served.points
    p.right += served.right
    served.made.forEach((m, k) => this.counters[i].mark(k, m === served.wanted[k]))
    const all = served.right === p.held
    this.counters[i].pop.show(`${served.right} of ${p.held} right${served.points ? ` +${served.points}` : ''}`, all ? 'perfect' : served.right ? 'late' : 'wrong')
    this.labels.score(i, p.score)
    if (all) this.sound.perfect(i)
    p.at += p.held
    p.held = 1
    p.making = false
    p.made = []
    p.revealUntil = performance.now() + REVEAL_MS
  }

  private play() {
    const now = performance.now()
    this.players.forEach((p, i) => {
      if (p.bot && now >= p.bot.next) this.playBot(i, now)
      const c = this.counters[i]
      const looking = now < p.revealUntil
      if (p.revealUntil && !looking) {
        p.revealUntil = 0
        c.clear()
        this.scene.place(i).clear()
      }
      const n = p.at + p.held - 1
      if (p.making || looking) c.hide()
      else c.show(n, p.orders[n])
      this.scene.place(i).meet(p.making || looking ? undefined : n + i)
      // The rings on the tray say how many drinks there are to make.
      c.status.textContent = looking || p.making ? '' : `Order ${p.held}`
    })
  }

  private playBot(i: number, now: number) {
    const p = this.players[i]
    const bot = p.bot!
    // How long the next drink takes. It's a surprise which one it is.
    const making = () => botMakes(wordsOf(decode(p.orders[p.at + p.made.length])).length)
    if (!p.making && p.held < bot.size) {
      this.more(i)
      bot.next = now + botReads()
    } else if (!p.making) {
      this.make(i)
      bot.next = now + making()
    } else {
      this.drink(i, botDrink(p.orders[p.at + p.made.length], p.held))
      if (p.making) bot.next = now + making()
      else {
        bot.size = botTraySize()
        bot.next = now + botReads()
      }
    }
  }

  private review(): Review {
    const { players, seats, scene } = this
    return {
      mine: (i) => players[i].trays.map(({ made, wanted }): TrayMade => [made, wanted]),
      panel: (i) => beside(`${seats[i].name}’s drinks`, players[i].score,
        el('ol', { class: players[i].trays.flatMap((t) => t.made).length > 16 ? 'ko-trays many' : 'ko-trays' },
          ...players[i].trays.map((t) => el('li', {}, ...t.made.map((m, k) => madeRow(m, t.wanted[k])))))),
      empty: (winner) => {
        // The winner's best tray stands behind the results.
        const best = players[winner].trays.reduce<Served | undefined>((a, b) => (a && a.points >= b.points ? a : b), undefined)
        scene.serve(winner, best ? best.made.filter((m, k) => m === best.wanted[k]) : [])
        return el('section', { class: 'beside empty ko-hint' },
          ...(seats.some((s) => !s.bot) ? [el('p', {}, 'Tap “Show on TV” on your phone to put your drinks here.')] : []))
      },
    }
  }

  update() {
    if (!this.minute.update()) return
    this.scene.setCovered(this.labels.nameHeight, this.labels.nameHeight * 0.8)
    this.labels.fit(this.scene, this.bar.root.offsetHeight, innerHeight)
    const u = Math.min(innerWidth / 100, innerHeight * 0.0178)
    this.counters.forEach((c, i) => {
      const { w, h } = this.scene.rect(i)
      c.place(this.scene.place(i), Math.max(1, Math.min(1.7, w / (u * 27), h / (u * 25))))
    })
  }

  destroy() {
    this.hud.remove()
  }
}

/** Every word there is, for the tutorial. */
const VOCABULARY = [
  ...wordsOf(PLAIN), ...wordsOf({ ...PLAIN, base: 'teh' }),
  ...[{ milk: 'none' }, { milk: 'evaporated' }, { sugar: 'none' }, { sugar: 'less' }, { sugar: 'more' }, { ice: 'yes' }, { strength: 'thin' }, { strength: 'thick' }]
    .flatMap((d) => wordsOf({ ...PLAIN, ...d } as Drink).slice(1)),
]

export function kopiTutorial(): TutorialInfo {
  const rows = POINTS.slice(1).map((points, i) =>
    el('tr', {}, el('td', {}, i ? `${i + 1} right` : '1 right'), el('td', {}, `+${points}`)))
  return {
    title: GAMES.kopi.name,
    goal: 'Take as many orders as you dare, then make them from memory.',
    steps: [
      {
        title: 'Take orders', text: 'Each one is gone when you take the next, and all of them once you start making.',
        art: el('div', { class: 'ko-lesson' }, bubble(encode({ base: 'teh', milk: 'evaporated', sugar: 'less', strength: 'normal', ice: 'yes' })), customer(0)),
      },
      {
        title: 'The lingo', text: 'A plain kopi or teh has condensed milk.',
        art: el('ul', { class: 'ko-words' }, ...VOCABULARY.map(meaning)),
      },
      {
        title: 'Fill the tray', text: 'Any order will do. A wrong drink just doesn’t count.',
        art: el('table', { class: 'ko-prices' }, el('tbody', {}, ...rows)),
      },
    ],
  }
}
