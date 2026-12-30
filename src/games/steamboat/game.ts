import './steamboat.css'
import { el } from '../../shared/dom'
import { PLAY_SECONDS } from '../../shared/format'
import type { PhoneMsg } from '../../shared/protocol'
import { GameBar } from '../../tv/clock'
import type { Minigame, Result, Seat } from '../../tv/minigame'
import { face } from '../../tv/players'
import type { Sound } from '../../tv/sound'
import type { TutorialInfo } from '../../tv/tutorial'
import { picture, sign } from './art'
import { ALL_BOTS_SLOW, Bot } from './bot'
import { foodName, type FoodId } from './foods'
import type { SteamTvMsg } from './messages'
import { MOVES } from './moves'
import { CHEW_MS, LOCK_MS, MOVE_MS, pickTeams, Steamboat, TEAMS, type News } from './rules'
import type { SteamScene } from './scene'

/** A tap just before the end may arrive a little later. */
const LATE_MS = 250
const LAST_MS = 2400
/** How long the change to soggy takes on the TV. */
const TURN_SOGGY_MS = 500

/** The tutorial and the game after it have the same teams. */
const known = new WeakMap<Seat[], number[]>()
function teamsOf(seats: Seat[]): number[] {
  let teams = known.get(seats)
  if (!teams) known.set(seats, (teams = pickTeams(seats.map((s) => s.bot))))
  return teams
}
const sideOf = (team: number) => (team ? 1 : -1)

/** Everyone in one team, down one side of the TV. */
function teamList(seats: Seat[], teams: number[], team: number, rows: (i: number) => Node[], score?: HTMLElement) {
  return el('section', { class: `steam-team side-${team}`, style: `--team:${TEAMS[team].color}` },
    el('h2', {}, TEAMS[team].name, ...(score ? [score] : [])),
    el('ul', {}, ...seats.flatMap((s, i) => (teams[i] === team ? [el('li', { style: `--c:${s.color}` }, face(s), el('span', { class: 'who' }, s.name), ...rows(i))] : []))))
}

/** Shows who is with whom, and how it goes. The phones have the practice. */
export class SteamTutorial implements TutorialInfo {
  readonly title = 'Soup Opera'
  readonly goal = 'Two teams, one pot. Shout for what you want, because only a teammate can cook it.'
  readonly live: HTMLElement
  private readonly teams: number[]

  constructor(private readonly seats: Seat[], private readonly send: (id: string, m: SteamTvMsg) => void) {
    this.teams = teamsOf(seats)
    const step = (art: Node, title: string, text: string) => el('li', {}, el('div', { class: 'art' }, art), el('div', {}, el('h3', {}, title), el('p', {}, text)))
    const bubble = el('div', { class: 'steam-wish' }, picture('prawn'))
    const ringed = el('div', { class: 'ringed' }, picture('prawn'))
    this.live = el('div', { class: 'steam-lesson' },
      teamList(seats, this.teams, 0, () => []),
      el('ol', {},
        step(bubble, 'Shout', 'Your phone shows what you want. A teammate has it, so shout.'),
        step(picture('prawn'), 'Cook', 'Hear a food that you have? Tap it to drop it in the pot.'),
        step(ringed, 'Scoop', 'Tap yours when it floats up. Quick is 2 points, soggy is 1.'),
        step(picture('mushroom'), 'Sabotage', 'When the bubbles pop, anyone can throw it out.'),
        step(sign('turn'), 'Move together', 'If your whole team does it in time, everyone earns a point.')),
      teamList(seats, this.teams, 1, () => []))
    seats.forEach((s) => this.resume(s.id))
  }

  resume(id: string) {
    const i = this.seats.findIndex((s) => s.id === id)
    if (i < 0 || this.seats[i].bot) return
    const team = this.teams[i]
    const mates = this.seats.filter((_, j) => j !== i && this.teams[j] === team).map((s) => s.name)
    this.send(id, { t: 'steam-team', ...TEAMS[team], mates })
  }
}

interface Card { root: HTMLElement; wish: HTMLElement; shown?: FoodId; pop: HTMLElement; tick: HTMLElement }

/** The minute itself. */
export class SoupOpera implements Minigame {
  private readonly teams: number[]
  private readonly table: Steamboat
  private readonly bots: (Bot | undefined)[]
  private readonly away = new Set<number>()
  private readonly since = performance.now()
  private phase: 'play' | 'last' | 'done' = 'play'
  private endedAt = 0
  private rested = false
  private readonly bar: GameBar
  private readonly hud: HTMLElement
  private readonly mid = el('div', { class: 'steam-mid' })
  private readonly call = el('div', { class: 'call steam-call' })
  private readonly scores = [0, 1].map(() => el('b', {}, '0'))
  private readonly cards: Card[]
  /** Phones hear about the table once a frame, if anything has changed. */
  private stale = true
  /** Every piece that has floated up. */
  private readonly risen = new Set<number>()

  constructor(
    private readonly seats: Seat[], private readonly scene: SteamScene, private readonly sound: Sound, root: HTMLElement,
    private readonly send: (id: string, m: SteamTvMsg) => void,
    private readonly onDone: (results: Result[]) => void,
  ) {
    this.teams = teamsOf(seats)
    this.cards = seats.map(() => ({ root: el('div'), wish: el('div', { class: 'steam-wish' }), pop: el('div', { class: 'steam-pop' }), tick: el('div', { class: 'steam-tick' }, '✓') }))
    this.table = new Steamboat(this.teams, (n) => this.hear(n))
    this.bots = seats.map((_, i) => new Bot(i, seats.every((s, j) => s.bot || this.teams[j] !== this.teams[i]) ? ALL_BOTS_SLOW : 1))
    this.bar = new GameBar(sound, 'Shout for what you want')
    const lists = [0, 1].map((t) => teamList(seats, this.teams, t, (i) => [this.cards[i].wish, this.cards[i].tick, this.cards[i].pop], this.scores[t]))
    this.hud = el('div', { class: 'hud steam' }, lists[0], this.mid, lists[1], this.call, this.bar.root)
    root.append(this.hud)
    scene.clear()
    sound.gong()
  }

  private get now() {
    return performance.now() - this.since
  }

  // ---- News from the table ----

  private hear(n: News) {
    this.stale = true
    switch (n.t) {
      case 'cook':
        this.scene.drop(n.piece.n, n.piece.food, sideOf(n.piece.team))
        return this.sound.drop(n.i)
      case 'eat':
        this.scene.leave(n.piece.n, 'eat', sideOf(this.teams[n.i]))
        this.pop(n.i, n.points === 2 ? '+2' : 'Soggy +1', n.points === 2 ? 'good' : 'fine')
        this.say(n.i, n.points === 2 ? 'Fresh! +2' : 'Soggy, +1', true)
        this.score()
        return n.points === 2 ? this.sound.perfect(n.i) : this.sound.drop(n.i)
      case 'toss':
        this.scene.leave(n.piece.n, 'toss')
        this.pop(n.i, `Threw out ${foodName(n.piece.food).toLowerCase()}`, 'bad')
        this.say(n.i, 'Thrown out! Chewing…', false, CHEW_MS)
        return this.sound.hiss(900, 3800, 0.25, 0.16)
      case 'gone':
        this.scene.leave(n.piece.n, 'gone')
        return
      case 'no':
        return n.why === 'full' ? this.say(n.i, 'The pot is full!', false, 300)
          : n.why === 'raw' ? this.say(n.i, 'Not floating yet!', false)
          : this.say(n.i, 'Wait for the bubbles to pop!', false, LOCK_MS)
      case 'move': {
        const { n: number, move } = n.move
        this.call.replaceChildren(el('b', {}, MOVES[move].title), el('span', {}, MOVES[move].how))
        this.call.animate([{ scale: 0.5 }, { scale: 1.08, offset: 0.6 }, { scale: 1 }], { duration: 260 })
        this.hud.classList.add('moving')
        this.scene.boil(move === 'boil')
        this.sound.prompt()
        this.seats.forEach((s) => s.bot || this.send(s.id, { t: 'steam-move', n: number, move, ms: MOVE_MS }))
        return
      }
      case 'did':
        this.cards[n.i].tick.classList.add('on')
        return this.sound.tone(660 + n.i * 40, 880 + n.i * 40, 0.09, 0.12, 'triangle')
      case 'moved': {
        const size = this.table.size
        // The pot can't boil over quietly, even for a team that was too slow.
        if (n.move === 'boil' || (n.ok && (n.move === 'stir' || n.move === 'soup'))) this.scene.stir()
        this.seats.forEach((_, i) => {
          if (this.teams[i] !== n.team) return
          if (n.ok) this.pop(i, '+1', 'good')
          else if (!this.table.move?.did.has(i) && !this.cards[i].tick.classList.contains('on')) this.pop(i, 'Too slow!', 'bad')
        })
        this.scores[n.team].animate([{ scale: n.ok ? 1.2 : 1 }, { scale: 1 }], { duration: 400 })
        this.score()
        if (n.ok) {
          this.sound.sparkle()
          if (n.move === 'soup') this.scene.topUp()
        } else if (n.move === 'boil') this.sound.poof()
        else this.sound.tone(200, 130, 0.25, 0.12 + size * 0.01, 'square')
        return
      }
    }
  }

  private score() {
    this.scores.forEach((s, t) => {
      s.textContent = String(this.table.scores[t])
      s.classList.toggle('long', this.table.scores[t] > 99)
    })
  }

  private pop(i: number, text: string, kind: 'good' | 'fine' | 'bad') {
    const { pop } = this.cards[i]
    pop.textContent = text
    pop.className = `steam-pop ${kind}`
    pop.getAnimations().forEach((a) => a.cancel())
    pop.animate([{ scale: 0.5, opacity: 0 }, { scale: 1.1, opacity: 1, offset: 0.12 }, { scale: 1, opacity: 1, offset: 0.8 }, { scale: 1, opacity: 0 }], { duration: 1400, fill: 'forwards' })
  }

  private say(i: number, text: string, good: boolean, ms = 0) {
    if (!this.seats[i].bot) this.send(this.seats[i].id, { t: 'steam-say', text, good, ms })
  }

  // ---- Phones ----

  onPhone(id: string, m: PhoneMsg) {
    const i = this.seats.findIndex((s) => s.id === id)
    if (i < 0) return
    // A bot keeps their team going until they come back.
    if (m.t === 'bye') {
      this.away.add(i)
      this.stale = true
      return
    }
    if (this.phase !== 'play' && !(this.phase === 'last' && performance.now() - this.endedAt < LATE_MS)) return
    const now = this.now
    if (m.t === 'steam-cook') this.table.cook(i, m.food, now)
    else if (m.t === 'steam-scoop') this.table.scoop(i, m.n, now)
    else if (m.t === 'steam-did') this.table.did(i, m.n, now)
  }

  resume(id: string) {
    const i = this.seats.findIndex((s) => s.id === id)
    if (i < 0) return
    this.away.delete(i)
    this.stale = true
    if (this.phase !== 'play') return this.send(id, { t: 'steam-rest' })
    this.tell(i)
    const m = this.table.move
    if (m && !m.did.has(i) && m.result[this.teams[i]] === undefined) this.send(id, { t: 'steam-move', n: m.n, move: m.move, ms: Math.max(0, m.endsAt - this.now) })
  }

  /** Whether a bot plays this seat, for now or for the whole game. */
  private played(i: number) {
    return this.seats[i].bot || this.away.has(i)
  }

  private tell(i: number) {
    const { want, plate, team } = this.table.players[i]
    const asks = this.seats.flatMap(({ color, ink }, j) => {
      const food = this.table.players[j].want
      return j !== i && this.teams[j] === team && this.played(j) && plate.includes(food) && !this.table.find(food) ? [{ food, color, ink }] : []
    })
    this.send(this.seats[i].id, {
      t: 'steam', team: TEAMS[team].name, color: TEAMS[team].color, want, plate,
      pot: this.table.pot.map((p) => (p ? { n: p.n, food: p.food, up: this.now >= p.floatsAt } : null)), asks,
    })
  }

  // ---- Every frame, on real time ----

  update() {
    const now = this.now
    if (this.phase === 'play') {
      this.bar.count(PLAY_SECONDS - now / 1000)
      this.table.update(now)
      this.seats.forEach((_, i) => this.played(i) && this.bots[i]!.update(this.table, now))
      if (now > PLAY_SECONDS * 1000) {
        this.phase = 'last'
        this.endedAt = performance.now()
        this.bar.title('Time’s up')
        this.sound.gong()
      }
    } else if (this.phase === 'last') {
      const ms = performance.now() - this.endedAt
      if (ms > LATE_MS && !this.rested) {
        this.rested = true
        this.score()
        this.seats.forEach((s) => s.bot || this.send(s.id, { t: 'steam-rest' }))
      }
      if (ms > LAST_MS) {
        this.phase = 'done'
        return this.onDone(this.teams.map((t) => ({ score: this.table.scores[t], tieBreak: this.table.fresh[t], team: TEAMS[t] })))
      }
    }
    this.draw(now)
    if (this.stale && this.phase === 'play') {
      this.stale = false
      this.seats.forEach((s, i) => s.bot || this.tell(i))
    }
  }

  private draw(now: number) {
    if (this.phase === 'play')
      for (const p of this.table.pot) {
        if (!p) continue
        const up = now >= p.floatsAt
        // The phones light up, too.
        if (up && !this.risen.has(p.n)) {
          this.risen.add(p.n)
          this.stale = true
        }
        this.scene.look(p.n, up, up && now < p.guardedUntil, Math.max(0, Math.min(1, (now - p.soggyAt) / TURN_SOGGY_MS)))
      }
    if (!this.table.move && this.hud.classList.contains('moving')) {
      this.hud.classList.remove('moving')
      this.call.replaceChildren()
      this.scene.boil(false)
      this.cards.forEach((c) => c.tick.classList.remove('on'))
    }
    this.cards.forEach((c, i) => {
      const { want } = this.table.players[i]
      // Bots can't shout, so everyone can see what they want.
      const show = this.phase === 'play' && !this.table.find(want) && (this.played(i) || this.table.needsHelp(i, now)) ? want : undefined
      if (show === c.shown) return
      c.shown = show
      c.wish.replaceChildren(...(show ? [picture(show)] : []))
      if (show) c.wish.animate([{ scale: 0 }, { scale: 1.12, offset: 0.6 }, { scale: 1 }], { duration: 260 })
    })
    const r = this.mid.getBoundingClientRect()
    this.scene.setArea({ x: r.x, y: r.y, w: r.width, h: r.height })
  }

  destroy() {
    this.hud.remove()
  }
}
