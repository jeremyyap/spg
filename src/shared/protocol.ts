import type { BakKwaPhoneMsg, BakKwaTvMsg } from '../games/bak-kwa/messages'
import type { CheckoutPhoneMsg, CheckoutTvMsg } from '../games/checkout/messages'
import type { FuPhoneMsg, FuTvMsg } from '../games/fu/messages'
import type { HuPhoneMsg, HuTvMsg } from '../games/hu/messages'
import type { KopiPhoneMsg, KopiTvMsg } from '../games/kopi/messages'
import type { LoHeiPhoneMsg, LoHeiTvMsg } from '../games/lo-hei/messages'
import type { PaintPhoneMsg, PaintTvMsg } from '../games/paint-the-stop/messages'
import type { SnapPhoneMsg, SnapTvMsg } from '../games/snap/messages'
import type { SteamPhoneMsg, SteamTvMsg } from '../games/steamboat/messages'
import type { AvatarChange } from './avatar'
import type { GameId } from './games'
import type { Plan } from './series'

/** Every minigame's own messages, from its `messages.ts`. */
export type GamePhoneMsg = LoHeiPhoneMsg | BakKwaPhoneMsg | PaintPhoneMsg | HuPhoneMsg | FuPhoneMsg | SteamPhoneMsg | KopiPhoneMsg | SnapPhoneMsg | CheckoutPhoneMsg
export type GameTvMsg = LoHeiTvMsg | BakKwaTvMsg | PaintTvMsg | HuTvMsg | FuTvMsg | SteamTvMsg | KopiTvMsg | SnapTvMsg | CheckoutTvMsg

/** What a phone sends to the TV. The relay adds 'bye' when a phone drops off. */
export type PhoneMsg =
  | { t: 'hello' }
  | { t: 'rename' }
  /** Part of the player's drawing. The whole of it follows every 'hello'. */
  | ({ t: 'avatar' } & AvatarChange)
  /** From the host: go on. Starts what is set in the lobby, the next game, or the same thing again. */
  | { t: 'start' }
  /** From the host, after a game or a series. */
  | { t: 'to-lobby' }
  /** What the host has set in the lobby. */
  | { t: 'plan'; plan: Plan }
  /** A vote for the next game of a series, or last place's choice. */
  | { t: 'pick'; game: GameId }
  | { t: 'bye' }
  /** Done with the tutorial. */
  | { t: 'ready' }
  /** After a game with something to look back on: put this player's part on the TV, or take it off. */
  | { t: 'show-mine'; on: boolean }
  | GamePhoneMsg

/** There is nothing to do on the phone right now, so it says to look at the TV. */
export type LookUp = { t: 'look-up' }

/** Which game of the series is on, from 1. */
export interface Turn { number: number; of: number }
/** What a game was worth in a series, and how the player is doing after it. */
export interface SoFar { points: number; total: number; place: number }

/** What the TV sends to a phone. The relay itself sends 'tv-here' and 'tv-gone'. */
export type TvMsg =
  | { t: 'tv-here' }
  | { t: 'tv-gone' }
  | { t: 'full' }
  /** `host` is the name of whoever leads. */
  | { t: 'lobby'; name: string; color: string; ink: string; lead: boolean; host: string; plan: Plan }
  /** The player's colours, for a phone that comes back in the middle of a session. */
  | { t: 'wear'; color: string; ink: string }
  | { t: 'next-game' }
  /** The title of the game that is about to start. `turn` is only there in a series. */
  | { t: 'card'; game: GameId; turn?: Turn }
  /** Vote for game `number` of a series, or pick it as `last` place. `mine` is this player's vote so far. */
  | { t: 'choose-game'; last: boolean; number: number; games: GameId[]; mine?: GameId }
  | LookUp
  /** The next minigame's tutorial is on, until everyone is ready. */
  | { t: 'tutorial'; ready: boolean; game: GameId }
  /** Everyone is ready, and the game starts in this long. */
  | { t: 'starting'; ms: number }
  /** Which seat this phone has and what is on, for one that joins again halfway. */
  | { t: 'seat'; color: string; ink: string; game: GameId }
  /**
   * How the game went. `mine` is what this player did, for the game's own results on the
   * phone, and `shown` says whether the TV is showing it. Keep it short, because the relay
   * turns down long messages. `next` is what the host's button does.
   */
  | { t: 'final'; rank: number; score: number; lead: boolean; next: string; game: GameId; series?: SoFar; mine?: unknown; shown?: boolean }
  /** The series is over. `games` has the points from each game. */
  | { t: 'end'; place: number; points: number; lead: boolean; games: [GameId, number][] }
  | GameTvMsg

/** As in `worker/index.ts`. */
export const CODE_LENGTH = 5
export const isRoomCode = (s: string) => /^[A-Z]{5}$/.test(s)

/** crypto.randomUUID needs https, and local play is plain http. */
export function randomId(): string {
  return [...crypto.getRandomValues(new Uint8Array(12))]
    .map((b) => b.toString(36).padStart(2, '0'))
    .join('')
}
