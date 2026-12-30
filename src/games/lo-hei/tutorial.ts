import './tutorial.css'
import { el } from '../../shared/dom'
import type { TutorialInfo } from '../../tv/tutorial'
import { guide, lesson, picture, shakingPhone, tapDot, WORDS } from './art'
import { progressOf, type Progress } from './progress'
import { ACTIONS, type Action } from '../../phone/gestures'
import { type IngredientId } from './ingredients'

const EXAMPLES: Record<Action, IngredientId> = {
  grate: 'carrot', pound: 'peanuts', pour: 'plum', slice: 'fish',
  squeeze: 'lime', open: 'crackers', peel: 'pomelo', chop: 'coriander',
}
const TRAY: IngredientId[] = ['radish', 'lime', 'sesame', 'carrot', 'fish', 'oil', 'pomelo', 'ginger', 'cucumber']

/** Each move gets this long: a look at the ingredient, then the move, then the result. */
const MOVE_MS = 2600
const LOOK_MS = 500
const DOING_MS = 1500

/** One move at a time, the way the phone shows it, with the ingredient being prepared. */
class Moves {
  readonly root = el('div', { class: 'moves-in-turn' })
  private readonly from = performance.now()
  private shown = -1
  private food?: Progress

  update() {
    const t = performance.now() - this.from
    const n = Math.floor(t / MOVE_MS)
    if (n !== this.shown) {
      this.shown = n
      const action = ACTIONS[n % ACTIONS.length]
      this.food = progressOf(EXAMPLES[action])
      const how = guide(action, true)
      how.append(el('b', {}, WORDS[action]))
      this.root.replaceChildren(lesson(EXAMPLES[action], how, this.food.root))
    }
    this.food!.draw(Math.min(1, Math.max(0, (t % MOVE_MS) - LOOK_MS) / DOING_MS))
  }
}

export function loHeiTutorial(): TutorialInfo {
  const moves = new Moves()
  return {
    title: 'Lo-Prep',
    goal: 'One point for everything you prepare or plate. Most points wins.',
    steps: [
      { title: 'Prepare', text: 'Remember the moves.', art: moves.root },
      {
        title: 'Plate',
        text: 'Tap what the TV shows.',
        art: el('div', { class: 'mini-tray' }, ...TRAY.map((id) => el('i', id === 'fish' ? { class: 'asked' } : {}, picture(id))), el('div', { class: 'tap' }, tapDot())),
      },
      {
        title: 'Toss',
        text: 'Shake! It’s just for fun.',
        art: el('div', { class: 'shake moves pound' }, shakingPhone()),
      },
    ],
    update: () => moves.update(),
  }
}
