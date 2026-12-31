import './setup.css'
import { el } from './dom'
import { GAME_IDS, GAMES, type GameId } from './games'
import { HOWS, lengthOf, MAX_GAMES, MIN_GAMES, type How, type Plan } from './series'
import { THUMBS } from './thumbs'

/** Called with what has changed. */
type Change = (change: Partial<Plan>) => void

/**
 * The host's settings, for the phone and the TV. Everything is in `rem`, which is about
 * the same part of the screen on both. The colours are `--strong` and `--on-strong`.
 */
export function modeSwitch(plan: Plan, change: Change) {
  return el('div', { class: 'mode' }, ...[false, true].map((series) => {
    const b = el('button', { 'aria-pressed': String(plan.series === series) }, series ? 'Series' : 'One game')
    b.addEventListener('click', () => change({ series }))
    return b
  }))
}

export function lengthPicker(plan: Plan, change: Change) {
  const step = (by: number, label: string) => {
    const length = plan.length + by
    const b = el('button', { 'aria-label': label }, by < 0 ? '−' : '+')
    // A special episode has as many games as it has.
    if (plan.how === 'special' || length < MIN_GAMES || length > MAX_GAMES) b.setAttribute('disabled', '')
    b.addEventListener('click', () => change({ length }))
    return b
  }
  return el('div', { class: 'length' }, el('b', {}, 'Games'), step(-1, 'One game fewer'), el('output', {}, String(lengthOf(plan))), step(1, 'One game more'))
}

export function howPicker(plan: Plan, change: Change) {
  return el('div', { class: 'hows' }, ...Object.entries(HOWS).map(([how, { name, about }]) => {
    const b = el('button', { 'aria-pressed': String(plan.how === how) }, el('i'), el('span', {}, el('b', {}, name), el('small', {}, about)))
    b.addEventListener('click', () => change({ how: how as How }))
    return b
  }))
}

/** Buttons with a picture of each game. */
export function gameGrid(on: readonly GameId[], tap: (id: GameId) => void, offered: readonly GameId[] = GAME_IDS) {
  return el('div', { class: 'grid' }, ...offered.map((id) => {
    const b = el('button', { 'aria-pressed': String(on.includes(id)) }, el('img', { src: THUMBS[id], alt: '' }), el('b', {}, GAMES[id].name))
    b.addEventListener('click', () => tap(id))
    return b
  }))
}

/** A game more or fewer among the host's picks. When there are enough, another one doesn't fit. */
export function togglePick({ picks, length }: Plan, id: GameId): GameId[] {
  if (picks.includes(id)) return picks.filter((g) => g !== id)
  return picks.length < length ? [...picks, id] : picks
}

/** What a set of games consists of. */
export const gameList = (games: readonly GameId[]) =>
  el('ul', { class: 'game-list' }, ...games.map((id) => el('li', {}, el('img', { src: THUMBS[id], alt: '' }), GAMES[id].name)))
