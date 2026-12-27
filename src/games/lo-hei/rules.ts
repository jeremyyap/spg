import { ACTIONS, ALL_INGREDIENTS, ingredient, type Action, type IngredientId } from './ingredients'

export const PREP_SECONDS = 20
export const TOSS_SECONDS = 5

/** How long each ingredient stays up. They come faster and add up to 10 seconds. */
export const PLATE_SECONDS = [1.6, 1.4, 1.3, 1.2, 1.2, 1.1, 1.1, 1.1]
/** How many ingredients there are to choose from on the phone, as a 3 by 3 grid. */
export const TRAY_SIZE = 9
/** How long a wrong tap stops you from tapping again. */
export const LOCKOUT_MS = 500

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

/** The nine ingredients on the phones, and the order the TV asks for them. */
export function platingRound(random = Math.random): { tray: IngredientId[]; prompts: IngredientId[] } {
  const tray = shuffle(ALL_INGREDIENTS, random).slice(0, TRAY_SIZE)
  return { tray, prompts: shuffle(tray, random).slice(0, PLATE_SECONDS.length) }
}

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
