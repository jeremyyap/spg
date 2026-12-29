import type { IngredientId } from './ingredients'

export type LoHeiPhoneMsg =
  /** How many ingredients this phone has prepared so far. */
  | { t: 'prepared'; count: number }
  /** A correct tap on prompt number `prompt`, `ms` after it came up. */
  | { t: 'plated'; prompt: number; ms: number }
  /** How hard this phone is tossing, from 0 to 1. */
  | { t: 'mix'; force: number }

export type LoHeiTvMsg =
  | { t: 'prep'; list: IngredientId[]; done: number; ms: number }
  | { t: 'tray'; tray: IngredientId[] }
  /** `next` takes the place of `item` once it has been tapped or missed. */
  | { t: 'prompt'; prompt: number; item: IngredientId; next: IngredientId; ms: number }
  | { t: 'look-up' }
  | { t: 'mix'; ms: number }
