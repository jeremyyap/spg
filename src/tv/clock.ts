import { el } from '../shared/dom'
import type { Sound } from './sound'

/** The red bar along the top of every game: a title, and the seconds that are left. A game with a fixed number of turns leaves the seconds out. */
export class GameBar {
  private readonly name: HTMLElement
  private readonly clock = el('b', { class: 'clock' })
  readonly root: HTMLElement
  private shown = 0

  constructor(private readonly sound: Sound, title = '') {
    this.name = el('b', { class: 'phase' }, title)
    this.root = el('header', { class: 'bar' }, this.name, this.clock)
  }

  title(text: string) {
    this.name.textContent = text
  }

  /** Call this every frame. The last few seconds tick, from `tickFrom` down to 1. */
  count(seconds: number, tickFrom = 5) {
    const n = Math.max(0, Math.ceil(seconds))
    this.clock.textContent = String(n)
    if (n !== this.shown && n > 0 && n <= tickFrom) this.sound.tick()
    this.shown = n
  }

  /** For a part of the game without a clock. */
  clear() {
    this.clock.textContent = ''
  }
}

/** A bar that runs down, for one short turn. The game's own CSS says where it goes and how big it is, as `.time-left`. */
export class TimeBar {
  private readonly fill = el('i')
  readonly root = el('div', { class: 'time-left' }, this.fill)

  /** How much is left, from 1 to 0. */
  set(part: number) {
    this.fill.style.transform = `scaleX(${Math.max(0, Math.min(1, part))})`
  }
}

/** Which turn it is, such as "Hand 1 of 6". The game's own CSS says where it goes, as `.turn-count`. */
export class TurnCount {
  readonly root = el('p', { class: 'turn-count' })

  constructor(private readonly what: string, private readonly of: number) {}

  /** Turns count from 0 here and from 1 on the screen. */
  set(turn: number) {
    this.root.textContent = `${this.what} ${turn + 1} of ${this.of}`
  }
}
