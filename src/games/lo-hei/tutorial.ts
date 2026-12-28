import './tutorial.css'
import { el } from '../../shared/dom'
import type { TutorialInfo } from '../../tv/tutorial'
import { guide, lesson, picture, shakingPhone, tapDot, WORDS } from './art'
import { ACTIONS, type Action, type IngredientId } from './ingredients'

const EXAMPLES: Record<Action, IngredientId> = {
  grate: 'carrot', pound: 'peanuts', pour: 'plum', slice: 'fish',
  squeeze: 'lime', open: 'crackers', peel: 'pomelo', chop: 'coriander',
}
const TRAY: IngredientId[] = ['radish', 'lime', 'sesame', 'carrot', 'fish', 'oil', 'pomelo', 'ginger', 'cucumber']

export const loHeiTutorial = (): TutorialInfo => ({
  title: 'Lo Hei',
  goal: 'One point for everything you prepare or plate. Most points wins.',
  steps: [
    {
      title: 'Prepare',
      text: 'Remember the moves to go faster.',
      share: 2.1,
      art: el('div', { class: 'actions' }, ...ACTIONS.map((a) => el('div', {}, lesson(EXAMPLES[a], guide(a, true)), el('b', {}, WORDS[a])))),
    },
    {
      title: 'Plate',
      text: 'Tap what the TV shows.',
      art: el('div', { class: 'mini-tray' }, ...TRAY.map((id) => el('i', id === 'fish' ? { class: 'asked' } : {}, picture(id))), el('div', { class: 'tap touches chop' }, tapDot())),
    },
    {
      title: 'Toss',
      text: 'Shake! It’s just for fun.',
      art: el('div', { class: 'shake moves pound' }, shakingPhone()),
    },
  ],
})
