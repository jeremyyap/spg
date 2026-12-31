import './card.css'
import { el } from '../shared/dom'
import { GAMES, type GameId } from '../shared/games'

/** How long a game's title is up. */
export const CARD_MS = 3000

/** Which game of the series is on, as small blocks. */
const progress = (number: number, of: number) =>
  el('div', { class: 'progress', 'aria-hidden': 'true' }, ...Array.from({ length: of }, (_, i) => el('i', { class: i < number ? 'on' : '' })))

/** A game's title, under a finished place from its own scene. */
export const titleCard = (game: GameId, turn?: { number: number; of: number }) =>
  el('section', { class: 'title-card' },
    el('h1', { class: GAMES[game].name.length > 14 ? 'long' : '' }, GAMES[game].name),
    ...(turn ? [el('div', {}, el('b', {}, `Game ${turn.number} of ${turn.of}`), progress(turn.number, turn.of))] : []))
