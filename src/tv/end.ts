import './end.css'
import { el } from '../shared/dom'
import { GAMES, type GameId } from '../shared/games'
import type { Placed } from '../shared/series'
import type { Seat } from './minigame'
import { face } from './players'
import type { Sound } from './sound'

/** All in hundredths of the screen's width, like `--u`. */
const WIDTH = 8.75
const GAP = 2
/** The tallest block, and the tallest storey. */
const TALLEST = 27
const STOREY = 2.4
/** A block has to be this high for its number to fit on it. */
const FOR_NUMBER = 5.4
const GAME_MS = 1300

/** One game's storeys, with the lights off here and there. */
function storeys(count: number, unit: number, shade: boolean, seed: number) {
  const h = count * unit
  const rows = Array.from({ length: count * 6 }, (_, k) => {
    const [row, col] = [Math.floor(k / 6), k % 6]
    return `<rect x="${0.62 + col * 1.33}" y="${(row + 0.27) * unit}" width=".86" height="${unit * 0.5}" opacity="${(row * 5 + col * 3 + seed) % 7 < 2 ? 0.4 : 0.92}"/>`
  }).join('')
  const part = el('div', { class: shade ? 'shade' : '' })
  part.innerHTML = `<svg viewBox="0 0 ${WIDTH} ${h}" style="height:calc(var(--u)*${h})" fill="#fff8e9" aria-hidden="true">${rows}</svg>`
  return { part, h }
}

export interface Ended {
  standings: Placed[]
  seats: Map<string, Seat>
  played: { game: GameId; points: Map<string, number> }[]
}

/**
 * The end of a series. Everyone has an HDB block, with a storey for every point. The blocks
 * go up game by game, and then line up from first to last.
 */
export class End {
  readonly root: HTMLElement
  /** Whether everyone can see who won. Until then the phones don't say it. */
  done = false
  private readonly timers: number[] = []
  private readonly title = el('h1', {}, 'The final standings')

  constructor({ standings, seats, played }: Ended, sound: Sound, onDone: () => void, ...buttons: HTMLElement[]) {
    const unit = Math.min(STOREY, TALLEST / Math.max(1, ...standings.map((s) => s.points)))
    // In the order of the seats first, because their final order would give it away.
    const order = [...seats.keys()].filter((id) => standings.some((s) => s.id === id))
    const left = (k: number) => `calc(var(--u) * ${50 - (order.length * (WIDTH + GAP) - GAP) / 2 + k * (WIDTH + GAP)})`
    const caption = el('p', {})
    const blocks = order.map((id, k) => {
      const seat = seats.get(id)!
      const { place, points } = standings.find((s) => s.id === id)!
      const parts = played.map((g, n) => storeys(g.points.get(id) ?? 0, unit, n % 2 === 1, n + k))
      const total = el('b', {}, '0')
      const root = el('li', { style: `--c:${seat.color}`, class: points * unit < FOR_NUMBER ? 'short' : '' },
        el('div', { class: 'top' }, face(seat), el('strong', {}, String(place))),
        ...parts.map((p) => p.part).reverse(),
        el('div', { class: 'ground' }, total, el('span', {}, seat.name)))
      root.style.left = left(k)
      return { id, root, parts, total, sum: 0 }
    })
    this.root = el('section', { class: 'end' }, this.title, caption, el('nav', {}, ...buttons), el('ol', {}, ...blocks.map((b) => b.root)))

    played.forEach((g, n) => this.after(500 + n * GAME_MS, () => {
      caption.textContent = GAMES[g.game].name
      blocks.forEach((b, k) => {
        const points = g.points.get(b.id) ?? 0
        b.parts[n].part.style.height = `calc(var(--u) * ${b.parts[n].h})`
        b.total.textContent = String((b.sum += points))
        if (points) this.after(k * 45, () => sound.drop(k))
      })
    }))
    this.after(700 + played.length * GAME_MS, () => {
      const winners = standings.filter((s) => s.place === 1).map((s) => seats.get(s.id)!.name)
      this.title.textContent = winners.length > 2 ? `${winners.length} players share the win` : winners.length > 1 ? `${winners.join(' and ')} win` : `${winners[0]} wins the series`
      this.root.classList.add('done')
      caption.textContent = ''
      for (const b of blocks) b.root.style.left = left(standings.findIndex((s) => s.id === b.id))
      this.done = true
      sound.fanfare()
      onDone()
    })
  }

  private after(ms: number, what: () => void) {
    this.timers.push(window.setTimeout(what, ms))
  }

  destroy() {
    this.timers.forEach(clearTimeout)
    this.root.remove()
  }
}
