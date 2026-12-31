import './series.css'
import { el } from '../shared/dom'
import { GAMES, type GameId } from '../shared/games'
import type { SoFar } from '../shared/protocol'
import { ordinal } from '../shared/ranking'
import { isReady, lengthOf, planText, planTitle, SPECIALS, type Plan } from '../shared/series'
import { gameGrid, gameList, howPicker, lengthPicker, modeSwitch, togglePick } from '../shared/setup'

const button = (text: string, tap: () => void, kind = 'main') => {
  const b = el('button', { class: kind }, text)
  b.addEventListener('click', tap)
  return b
}

/** Everyone else's lobby: what the host has set. */
export const planSummary = (plan: Plan, about = planText(plan)) =>
  el('div', { class: 'try' }, el('p', { class: 'big' }, planTitle(plan)), el('p', { class: 'small' }, about))

/** How a player is doing after a game of a series. */
export const soFar = ({ total, place }: SoFar) =>
  el('p', { class: 'series-place' }, el('span', {}, `${ordinal(place)} in the series`), el('b', {}, String(total)))

/** The points from every game. */
export const gamesList = (games: readonly [GameId, number][]) =>
  el('ul', { class: 'games' }, ...games.map(([id, points]) => el('li', {}, el('span', {}, GAMES[id].name), el('b', {}, `+${points}`))))

/** The host's part of the lobby: the settings, and a page of their own for picking games and for special episodes. */
export class HostSetup {
  private page: 'main' | 'host' | 'special' = 'main'

  constructor(
    /** Changes the plan and draws the lobby again. Without a change it only draws it. */
    private readonly change: (change: Partial<Plan>) => void,
    private readonly start: () => void,
  ) {}

  private open(page: 'main' | 'host' | 'special', change: Partial<Plan> = {}) {
    this.page = page
    this.change(change)
  }

  nodes(plan: Plan, who: HTMLElement, warnings: Node[], links: Node[]): Node[] {
    const startSeries = button(`Start ${lengthOf(plan)} games`, this.start)
    const page = plan.series && plan.how === this.page ? this.page : 'main'
    if (page !== 'main') {
      const head = (title: string, text: string) => el('div', { class: 'head' }, button('Back', () => this.open('main'), 'plain'), el('p', { class: 'big' }, title), el('p', { class: 'small' }, text))
      if (page === 'special') {
        const { name, games } = SPECIALS[plan.special]
        return [head('Special episodes', 'A fixed set of games, in random order.'), el('div', { class: 'setup', 'data-page': page }, el('div', { class: 'special' }, el('p', { class: 'big' }, name), gameList(games))), startSeries]
      }
      const left = plan.length - plan.picks.length
      const more = button(`${left} more to pick`, () => {})
      more.setAttribute('disabled', '')
      return [
        head(`Pick ${plan.length} games`, 'They’ll be played in random order.'),
        el('div', { class: 'setup', 'data-page': page }, gameGrid(plan.picks, (id) => this.change({ picks: togglePick(plan, id) }))),
        left ? more : startSeries]
    }
    const settings = plan.series
      ? [lengthPicker(plan, this.change), howPicker(plan, (c) => this.open(c.how === 'host' || c.how === 'special' ? c.how : 'main', c))]
      : [gameGrid([plan.game], (game) => this.change({ game }))]
    return [who, el('div', { class: 'setup', 'data-page': page }, modeSwitch(plan, this.change), ...settings, ...warnings),
      el('div', { class: 'go' },
        !plan.series ? button(`Start ${GAMES[plan.game].name}`, this.start) : isReady(plan) ? startSeries : button('Pick the games', () => this.open('host')),
        ...links)]
  }
}
