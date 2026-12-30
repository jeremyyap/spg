import type { FoodId } from './foods'
import type { Move } from './moves'

export type SteamPhoneMsg =
  | { t: 'steam-cook'; food: FoodId }
  /** Takes piece number `n` out of the pot. */
  | { t: 'steam-scoop'; n: number }
  /** This player's part of team move number `n` is done. */
  | { t: 'steam-did'; n: number }

/** A teammate who can't shout, because a bot is playing, wants something from this player's plate. */
export interface Ask { food: FoodId; color: string; ink: string }

export type SteamTvMsg =
  /** Comes with the tutorial. */
  | { t: 'steam-team'; name: string; color: string; mates: string[] }
  /** Everything on the phone's grid. `pot` has a square for each space. */
  | { t: 'steam'; team: string; color: string; want: FoodId; plate: FoodId[]; pot: ({ n: number; food: FoodId } | null)[]; asks?: Ask[] }
  /** What came of a tap. Taps do nothing for `ms`. */
  | { t: 'steam-say'; text: string; good: boolean; ms: number }
  | { t: 'steam-move'; n: number; move: Move; ms: number }
  | { t: 'steam-rest' }
