import './tutorial.css'
import { el } from '../../shared/dom'
import type { TutorialInfo } from '../../tv/tutorial'
import { handFor, picture, WORDS } from './art'
import { ACTIONS, type Action, type IngredientId } from './ingredients'

const EXAMPLES: Record<Action, IngredientId> = {
  grate: 'carrot', pound: 'peanuts', pour: 'plum', slice: 'fish',
  squeeze: 'lime', open: 'crackers', peel: 'pomelo', chop: 'coriander',
}
const TRAY: IngredientId[] = ['radish', 'lime', 'sesame', 'carrot', 'fish', 'oil', 'pomelo', 'ginger', 'cucumber']

const board = (action: Action) =>
  el('div', { class: 'board' }, el('div', { class: 'food' }, picture(EXAMPLES[action])), handFor(action, true))

export const loHeiTutorial = (): TutorialInfo => ({
  title: 'Lo Hei',
  goal: 'One point for everything you prepare or plate. Most points wins.',
  steps: [
    {
      title: 'Prepare',
      text: 'Copy the hand on your phone.',
      share: 2.1,
      art: el('div', { class: 'actions' }, ...ACTIONS.map((a) => el('div', {}, board(a), el('b', {}, WORDS[a])))),
    },
    {
      title: 'Plate',
      text: 'Tap what the TV shows.',
      art: el('div', { class: 'mini-tray' }, ...TRAY.map((id) => el('i', id === 'fish' ? { class: 'asked' } : {}, picture(id))), handFor('chop', true)),
    },
    {
      title: 'Toss',
      text: 'Shake! It’s just for fun.',
      art: el('div', { class: 'shake' }, handFor('pound', true)),
    },
  ],
})
