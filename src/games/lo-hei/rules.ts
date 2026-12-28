import { ACTIONS, ALL_INGREDIENTS, ingredient, type Action, type IngredientId } from './ingredients'

/** These add up to the minute that every minigame gets, apart from LAST_SECONDS. */
export const PREP_SECONDS = 30
/** The longest that guests get after that to finish what they had started. */
export const LAST_SECONDS = 3
/** How long someone preparing can go without progress before the phone shows them the move. */
export const GUIDE_MS = 2000
/** A moment to find the ingredients on the phone before the TV asks for one. */
export const TRAY_SECONDS = 2
/** The bowls are emptied, the smoke clears to show the picture, and the TV calls the toss. */
export const TIP_SECONDS = 0.8
export const REVEAL_SECONDS = 3.2
export const CALL_SECONDS = 1
export const TOSS_SECONDS = 5

/** How long each ingredient stays up. They come a little faster and add up to 18 seconds. */
export const PLATE_SECONDS = [2.8, 2.5, 2.4, 2.2, 2.1, 2, 2, 2]
/** How many ingredients there are to choose from on the phone, as a 3 by 3 grid. */
export const TRAY_SIZE = 9
/** Taps this soon after a new prompt were meant for the last one. */
export const TOO_SOON_MS = 200
/** How long a wrong tap stops you from tapping again. */
export const LOCKOUT_MS = 500
/** From these scores up, a plate turns into a salmon rose, a zodiac animal, or one of the extra-special designs. */
export const ROSE_SCORE = 10
export const ZODIAC_SCORE = 20
export const SPECIAL_SCORE = 30

const BATCHES = 5

export function shuffle<T>(list: readonly T[], random = Math.random): T[] {
  const a = [...list]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

const shakes = (a?: Action) => a === 'grate' || a === 'pound'
/** Side to side straight after up and down is too easy to mix up. */
const clash = (a?: Action, b?: Action) => a === b || (shakes(a) && shakes(b))

/**
 * What everyone prepares, in the order they get it. Every batch of eight has
 * each action once, and an action's ingredients take turns.
 */
export function prepList(random = Math.random): IngredientId[] {
  const turns = Object.fromEntries(
    ACTIONS.map((a) => [a, shuffle(ALL_INGREDIENTS.filter((id) => ingredient(id).action === a), random)]),
  ) as Record<Action, IngredientId[]>
  const actions: Action[] = []
  for (let batch = 0; batch < BATCHES; batch++) {
    let next: Action[]
    do next = shuffle(ACTIONS, random)
    while (next.some((a, i) => clash(a, i ? next[i - 1] : actions.at(-1))))
    actions.push(...next)
  }
  return actions.map((a, i) => {
    const choices = turns[a]
    return choices[Math.floor(i / ACTIONS.length) % choices.length]
  })
}

/** One ingredient the TV asks for, and the one that takes its place on the phones. */
export interface Prompt {
  item: IngredientId
  next: IngredientId
}

/**
 * The nine ingredients the phones start with, and what the TV asks for. Each
 * one asked for is replaced, so all 17 turn up. There is no lo hei without
 * fish, so the TV always asks for it.
 */
export function platingRound(random = Math.random): { tray: IngredientId[]; prompts: Prompt[] } {
  const others = shuffle(ALL_INGREDIENTS.filter((id) => id !== 'fish'), random)
  const tray = shuffle<IngredientId>(['fish', ...others.slice(0, TRAY_SIZE - 1)], random)
  const spare = others.slice(TRAY_SIZE - 1)
  const fishAt = Math.floor(random() * PLATE_SECONDS.length)
  let now = tray
  let newest: IngredientId | undefined
  const prompts = PLATE_SECONDS.map((_, i) => {
    // The newest one is left out, because quick players see it before the others do.
    const choices = now.filter((id) => id !== 'fish' && id !== newest)
    const item = i === fishAt ? 'fish' : choices[Math.floor(random() * choices.length)]
    const next = (newest = spare[i])
    now = swap(now, { item, next })
    return { item, next }
  })
  return { tray, prompts }
}

/** Puts the new ingredient in the same spot, so that nothing else moves. */
export const swap = (tray: IngredientId[], { item, next }: Prompt) =>
  tray.map((id) => (id === item ? next : id))

export interface Tally {
  prepared: number
  plated: number
  /** Total reaction time of the correct taps. */
  tapMs: number
}

/** One point per ingredient prepared or plated. The faster plater wins a tie. */
export function result(t: Tally): { score: number; tieBreak: number } {
  return {
    score: t.prepared + t.plated,
    tieBreak: t.plated ? -t.tapMs / t.plated : -Infinity,
  }
}
