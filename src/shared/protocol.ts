import type { IngredientId } from '../games/lo-hei/ingredients'

/** What a phone sends to the TV. The relay adds 'bye' when a phone drops off. */
export type PhoneMsg =
  | { t: 'hello' }
  | { t: 'rename' }
  | { t: 'start' }
  | { t: 'bye' }
  /** Done with the tutorial. */
  | { t: 'ready' }
  | LoHeiPhoneMsg

export type LoHeiPhoneMsg =
  /** How many ingredients this phone has prepared so far. */
  | { t: 'prepared'; count: number }
  /** A correct tap on prompt number `prompt`, `ms` after it came up. */
  | { t: 'plated'; prompt: number; ms: number }
  /** How hard this phone is tossing, from 0 to 1. */
  | { t: 'mix'; force: number }

/** What the TV sends to a phone. The relay itself sends 'tv-here' and 'tv-gone'. */
export type TvMsg =
  | { t: 'tv-here' }
  | { t: 'tv-gone' }
  | { t: 'full' }
  | { t: 'lobby'; name: string; color: string; ink: string; lead: boolean }
  | { t: 'next-game' }
  /** The next minigame's tutorial is on, until everyone is ready. */
  | { t: 'tutorial'; ready: boolean }
  /** Everyone is ready, and the game starts in this long. */
  | { t: 'starting'; ms: number }
  /** Which seat this phone has, for one that joins again halfway. */
  | { t: 'seat'; color: string; ink: string }
  | { t: 'final'; rank: number; score: number; points: number; lead: boolean }
  | LoHeiTvMsg

export type LoHeiTvMsg =
  | { t: 'prep'; list: IngredientId[]; done: number; ms: number }
  | { t: 'tray'; tray: IngredientId[] }
  /** `next` takes the place of `item` once it has been tapped or missed. */
  | { t: 'prompt'; prompt: number; item: IngredientId; next: IngredientId; ms: number }
  | { t: 'look-up' }
  | { t: 'mix'; ms: number }

export const isRoomCode = (s: string) => /^[A-Z]{4}$/.test(s)

/** crypto.randomUUID needs https, and local play is plain http. */
export function randomId(): string {
  return [...crypto.getRandomValues(new Uint8Array(12))]
    .map((b) => b.toString(36).padStart(2, '0'))
    .join('')
}
