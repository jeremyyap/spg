import './choose.css'
import { el } from '../shared/dom'
import { GAMES, type GameId } from '../shared/games'
import type { TvMsg } from '../shared/protocol'
import type { Placed } from '../shared/series'
import { THUMBS } from '../shared/thumbs'
import { GameBar } from './clock'
import type { Seat } from './minigame'
import { face } from './players'
import type { Sound } from './sound'

/** How long the players have. */
const CHOOSE_MS = 20_000
/** Once everyone has voted, this is left for a change of mind. */
const ALL_IN_MS = 3000
/** How long the chosen game is up before it starts. */
const SHOW_MS = 2000
/** How often the marker moves on before it stops at the vote that was drawn. */
const HOPS = 14

interface Person extends Pick<Seat, 'id' | 'name' | 'color' | 'ink' | 'avatar'> { online: boolean }

export interface Choice {
  /** Which game of the series this is for, from 1. */
  number: number
  games: GameId[]
  /** Whoever is at the table now. Bots don't choose. */
  people(): Person[]
  /** For last place to pick, instead of a vote. Without anyone it's random. */
  last?: Placed
}

const any = <T>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)]

/** Between two games of a series: everyone votes and one vote is drawn, or last place picks. */
export class Choose {
  readonly root: HTMLElement
  private readonly bar: GameBar
  private readonly foot = el('p', { class: 'foot' })
  private readonly tiles = new Map<GameId, { root: HTMLElement; votes: HTMLElement }>()
  private readonly votes = new Map<string, GameId>()
  private readonly faces = new Map<string, HTMLElement>()
  private phase: 'open' | 'draw' | 'shown' = 'open'
  private until = performance.now() + CHOOSE_MS
  /** The votes as the marker passes them, and when it moves on. */
  private hops: { id: string; at: number }[] = []
  private game: GameId

  constructor(
    private readonly choice: Choice,
    private readonly sound: Sound,
    private readonly send: (id: string, m: TvMsg) => void,
    private readonly onDone: (game: GameId) => void,
  ) {
    const { number, games, last } = choice
    this.game = any(games)
    this.bar = new GameBar(sound, last ? (number > 1 ? `Last place picks game ${number}` : `${this.chooser?.name} picks game 1`) : `Vote for game ${number}`)
    for (const id of games) {
      const votes = el('div', { class: 'votes' })
      this.tiles.set(id, { votes, root: el('li', {}, el('img', { src: THUMBS[id], alt: '' }), el('b', {}, GAMES[id].name), ...(last ? [] : [votes])) })
    }
    const p = this.chooser
    this.root = el('section', { class: `choose ${last ? 'last' : ''}` }, this.bar.root,
      ...(p && last ? [el('aside', { style: `background:${p.color};color:${p.ink}` }, face(p), el('b', {}, p.name),
        el('p', {}, number > 1 ? `${last.points} ${last.points === 1 ? 'point' : 'points'} so far.` : 'Drawn at random, because nobody is last yet.'))] : []),
      el('ul', { class: games.length > 4 ? '' : 'two' }, ...[...this.tiles.values()].map((t) => t.root)),
      this.foot)
    // Nobody to wait for, such as when only bots are playing.
    if (!choice.people().some((g) => g.online)) this.until = performance.now() + ALL_IN_MS
  }

  private get chooser() {
    return this.choice.people().find((p) => p.id === this.choice.last?.id)
  }

  /** Brings one phone in line. */
  tell(id: string) {
    const { number, games, last } = this.choice
    if (this.phase !== 'open' || (last && last.id !== id)) return this.send(id, { t: 'look-up' })
    this.send(id, { t: 'choose-game', last: !!last, number, games, mine: this.votes.get(id) })
  }

  private tellAll() {
    for (const p of this.choice.people()) this.tell(p.id)
  }

  /** Someone has tapped a game on their phone. */
  pick(id: string, game: GameId) {
    const { games, last } = this.choice
    if (this.phase !== 'open' || !games.includes(game)) return
    if (last) {
      if (id === last.id) this.show(game, `${this.chooser?.name} has decided.`)
      return
    }
    const p = this.choice.people().find((x) => x.id === id)
    if (!p || this.votes.get(id) === game) return
    this.votes.set(id, game)
    const f = this.faces.get(id) ?? face(p)
    this.faces.set(id, f)
    this.tiles.get(game)!.votes.append(f)
    this.sound.join()
  }

  /** Call this every frame. */
  update() {
    const now = performance.now()
    if (this.phase === 'open') {
      const { last } = this.choice
      if (!last) {
        const waiting = this.choice.people().filter((p) => p.online && !this.votes.has(p.id))
        if (!waiting.length && this.votes.size) this.until = Math.min(this.until, now + ALL_IN_MS)
        const names = new Intl.ListFormat('en-GB').format(waiting.map((p) => p.name))
        this.foot.textContent = `Every vote goes into the draw. ${!waiting.length ? 'Everyone has voted.' : waiting.length > 3 ? `Waiting for ${waiting.length} players.` : `Waiting for ${names}.`}`
      } else this.foot.textContent = `${this.chooser?.name ?? 'Last place'} is choosing on their phone.`
      this.bar.count((this.until - now) / 1000)
      if (now < this.until) return
      if (last) return this.show(this.game, 'Time’s up, so this one is random.')
      if (!this.votes.size) return this.show(this.game, 'Nobody voted, so this one is random.')
      return this.draw(now)
    }
    if (this.phase === 'draw') {
      while (this.hops.length && now >= this.hops[0].at) this.mark(this.hops.shift()!.id)
      if (!this.hops.length && now >= this.until) {
        const id = this.marked!
        const { name } = this.choice.people().find((p) => p.id === id) ?? { name: 'One' }
        this.show(this.votes.get(id)!, `${name}’s vote was drawn.`)
      }
      return
    }
    if (now >= this.until) {
      this.until = Infinity
      this.onDone(this.game)
    }
  }

  private draw(now: number) {
    this.phase = 'draw'
    this.bar.clear()
    this.bar.title('Drawing a vote')
    this.foot.textContent = ''
    // As they are on the screen, so that the marker goes from left to right.
    const ids = this.choice.games.flatMap((g) => [...this.votes].filter(([, v]) => v === g).map(([id]) => id))
    const drawn = Math.floor(Math.random() * ids.length)
    const hops = ids.length > 1 ? HOPS : 0
    let at = now + 200
    for (let k = hops; k >= 0; k--) {
      this.hops.push({ id: ids[(((drawn - k) % ids.length) + ids.length) % ids.length], at })
      at += 70 + 260 * (1 - k / HOPS) ** 2
    }
    this.until = at + 350
    this.tellAll()
  }

  private marked?: string

  private mark(id: string) {
    if (this.marked) this.faces.get(this.marked)!.classList.remove('marked')
    this.marked = id
    this.faces.get(id)!.classList.add('marked')
    this.sound.tick()
  }

  private show(game: GameId, how: string) {
    this.phase = 'shown'
    this.game = game
    this.until = performance.now() + SHOW_MS
    this.bar.clear()
    this.bar.title(`Game ${this.choice.number} is ${GAMES[game].name}`)
    this.foot.textContent = how
    this.root.classList.add('done')
    this.tiles.get(game)!.root.classList.add('chosen')
    this.sound.sparkle()
    this.tellAll()
  }
}
