import './tutorial.css'
import { el } from '../shared/dom'
import type { GameId } from '../shared/games'
import type { PhoneMsg, TvMsg } from '../shared/protocol'
import type { Sound } from './sound'

/** What a minigame has to supply. Keep it short enough to read at a glance. */
export interface TutorialInfo {
  title: string
  /** How you win, in one short line. */
  goal: string
  /** One to three steps, in the order they are played. Leave them out for a `live` practice. */
  steps?: {
    title: string
    text: string
    /** Any element, including one that the game keeps changing. */
    art: Node
    /** How much of the width this step gets next to the others. The default is 1. */
    share?: number
  }[]
  /** For a game that shows everyone's practice on the TV. */
  onPhone?(id: string, m: PhoneMsg): void
  update?(): void
  /** For a practice in the game's own scene: what goes over it, between the goal and the footer. */
  live?: HTMLElement
  /** Called for a phone that starts or comes back while the tutorial is on. */
  resume?(id: string): void
  destroy?(): void
}

interface Player { id: string; name: string; color: string; ink: string; bot: boolean }

const COUNTDOWN_SECONDS = 3

/**
 * Comes before every minigame. The TV shows the controls while everyone tries
 * them on their phone. It waits until everyone is ready, however long it takes.
 */
export class Tutorial {
  private readonly ready = new Set<string>()
  private readonly chips = new Map<string, HTMLElement>()
  private readonly status = el('b', {})
  private readonly clock = el('b', { class: 'clock' })
  private readonly skip = el('button', { class: 'plain' }, 'Start anyway')
  private readonly root: HTMLElement
  private goAt = 0
  private shown = 0

  constructor(
    private readonly game: GameId,
    private readonly info: TutorialInfo,
    private readonly players: Player[],
    parent: HTMLElement,
    private readonly sound: Sound,
    private readonly send: (id: string, m: TvMsg) => void,
    /** A phone that has dropped off doesn't hold up the others. */
    private readonly isOnline: (id: string) => boolean,
    private readonly onDone: () => void,
  ) {
    for (const p of players) this.chips.set(p.id, el('li', { style: `background:${p.color};color:${p.ink}` }, p.name))
    // For a phone that is still connected but has been left somewhere.
    this.skip.addEventListener('click', () => this.countDown())
    const steps = info.steps ?? []
    const columns = steps.map((s) => `minmax(0, ${s.share ?? 1}fr)`).join(' ')
    this.root = el('section', { class: info.live ? 'tutorial live' : 'tutorial' },
      el('header', { class: 'bar' }, el('b', { class: 'phase' }, info.title), this.clock),
      el('p', { class: 'goal' }, info.goal),
      info.live ?? el('ol', { class: 'steps', style: `grid-template-columns:${columns}` },
        ...steps.map((s) => el('li', {}, el('div', { class: 'art' }, s.art), el('h2', {}, s.title), el('p', {}, s.text)))),
      el('footer', {}, this.status, el('ul', {}, ...this.chips.values()), this.skip))
    parent.append(this.root)
    sound.drum()
    sound.drum(0.18, 0.6)
  }

  onPhone(id: string, m: PhoneMsg) {
    if (m.t !== 'ready') return this.info.onPhone?.(id, m)
    if (!this.chips.has(id) || this.ready.has(id)) return
    this.ready.add(id)
    this.sound.join()
    this.tell(id)
  }

  /** Brings one phone in line, also when it has just reconnected. */
  resume(id: string) {
    this.tell(id)
    if (!this.goAt) this.info.resume?.(id)
  }

  private tell(id: string) {
    if (this.goAt) this.send(id, { t: 'starting', ms: Math.max(0, this.goAt - performance.now()) })
    else this.send(id, { t: 'tutorial', ready: this.ready.has(id), game: this.game })
  }

  update() {
    this.info.update?.()
    const people = this.players.filter((p) => !p.bot)
    for (const p of this.players) {
      const chip = this.chips.get(p.id)!
      chip.classList.toggle('done', p.bot || this.ready.has(p.id))
      chip.classList.toggle('away', !p.bot && !this.isOnline(p.id))
    }
    if (!this.goAt) {
      const here = people.filter((p) => this.isOnline(p.id))
      const waiting = here.filter((p) => !this.ready.has(p.id)).length
      this.status.textContent = waiting === here.length ? 'Try it on your phone, then tap Ready' : `Waiting for ${waiting}`
      // If every phone has dropped off, wait for one to come back.
      if (!waiting && (here.length || !people.length)) this.countDown()
      return
    }
    const n = Math.ceil((this.goAt - performance.now()) / 1000)
    if (n !== this.shown) {
      this.shown = n
      this.clock.textContent = String(Math.max(0, n))
      if (n > 0) this.sound.tick()
    }
    if (n <= 0) this.onDone()
  }

  private countDown() {
    if (this.goAt) return
    this.goAt = performance.now() + COUNTDOWN_SECONDS * 1000
    this.status.textContent = 'Here we go'
    this.skip.remove()
    for (const p of this.players) if (!p.bot) this.tell(p.id)
  }

  destroy() {
    this.info.destroy?.()
    this.root.remove()
  }
}
