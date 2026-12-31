import './review.css'
import { el } from '../shared/dom'
import { ordinal } from '../shared/ranking'
import { soFar } from './series'
import type { Final, PhoneScreen } from './game'

/**
 * A game's own results on the phone, for a game with something to look back on: the
 * place and points, a list that scrolls, and "Show on TV", which puts this player's part
 * next to the ranking. `extra` is the buttons for what comes next.
 */
export function showReview(host: PhoneScreen, m: Final, rows: HTMLElement[], ...extra: Node[]) {
  // Showing it on the TV draws this again, and the list shouldn't jump.
  const before = document.querySelector('.mine')?.scrollTop ?? 0
  const list = el('ol', { class: 'mine' }, ...rows)
  const button = el('button', { class: 'main show-tv' }, m.shown ? 'Hide from TV' : 'Show on TV')
  button.addEventListener('click', () => host.send({ t: 'show-mine', on: !m.shown }))
  host.show('review',
    el('div', { class: 'placed' },
      el('p', { class: 'big' }, ordinal(m.rank)),
      el('p', {}, el('b', {}, `${m.score} ${m.score === 1 ? 'point' : 'points'}`), ...(m.series ? [el('br'), `+${m.series.points} in the series`] : []))),
    ...(m.series ? [soFar(m.series)] : []),
    list, el('div', { class: 'after' }, button, ...extra))
  list.scrollTop = before
}
