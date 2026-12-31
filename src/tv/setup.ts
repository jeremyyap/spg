import './setup.css'
import { el } from '../shared/dom'
import { GAMES, type GameId } from '../shared/games'
import { isReady, lengthOf, planText, planTitle, SPECIALS, type Plan } from '../shared/series'
import { gameGrid, gameList, howPicker, lengthPicker, modeSwitch, togglePick } from '../shared/setup'
import { THUMBS } from '../shared/thumbs'
import { TV_GAMES } from './games'

const thumb = (id: GameId) => el('img', { src: THUMBS[id], alt: GAMES[id].name })

/** Under the seats: what the host has set. */
export function planStrip(plan: Plan, change: () => void) {
  const b = el('button', { class: 'plain' }, 'Change')
  b.addEventListener('click', change)
  const known = plan.how === 'special' ? SPECIALS[plan.special].games : plan.how === 'host' ? plan.picks : []
  return el('section', { class: 'plan' },
    el('div', {}, el('h1', {}, planTitle(plan)), el('p', {}, plan.series ? planText(plan) : TV_GAMES[plan.game].rules.join(' ')), b),
    plan.series
      ? el('ol', {}, ...Array.from({ length: lengthOf(plan) }, (_, i) => (known[i] ? el('li', { class: 'known' }, thumb(known[i])) : el('li', {}, String(i + 1)))))
      : thumb(plan.game))
}

/** The same settings as on the host's phone, in place of the seats. */
export function setupSheet(plan: Plan, offered: readonly GameId[], change: (c: Partial<Plan>) => void, done: () => void) {
  const close = el('button', { class: 'cta done' }, 'Done')
  close.addEventListener('click', done)
  const right = !plan.series ? [el('h1', {}, 'Pick a game'), gameGrid([plan.game], (game) => change({ game }), offered)]
    : plan.how === 'host' ? [
      el('header', {}, el('h1', {}, `Pick ${plan.length} games`), el('b', {}, `${plan.picks.length} of ${plan.length}`)),
      gameGrid(plan.picks, (id) => change({ picks: togglePick(plan, id) }), offered)]
    : plan.how === 'special' ? [el('h1', {}, planTitle(plan)), gameList(SPECIALS[plan.special].games)]
    : [el('h1', {}, planTitle(plan)), el('p', {}, planText(plan))]
  if (!isReady(plan)) close.classList.add('waiting')
  return el('section', { class: 'sheet' },
    el('div', {}, modeSwitch(plan, change), ...(plan.series ? [lengthPicker(plan, change), howPicker(plan, change)] : [])),
    el('div', {}, ...right, close))
}
