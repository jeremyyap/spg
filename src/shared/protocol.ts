import type { Move } from '../games/bak-kwa/rules'
import type { Call, Outcome } from '../games/hu/rules'
import type { IngredientId } from '../games/lo-hei/ingredients'
import type { Line } from '../games/paint-the-stop/lines'
import type { GameId } from './games'

/** What a phone sends to the TV. The relay adds 'bye' when a phone drops off. */
export type PhoneMsg =
  | { t: 'hello' }
  | { t: 'rename' }
  /** Starts the chosen game, or this one. */
  | { t: 'start'; game?: GameId }
  | { t: 'choose'; game: GameId }
  | { t: 'bye' }
  /** Done with the tutorial. */
  | { t: 'ready' }
  | LoHeiPhoneMsg
  | BakKwaPhoneMsg
  | PaintPhoneMsg
  | HuPhoneMsg

export type LoHeiPhoneMsg =
  /** How many ingredients this phone has prepared so far. */
  | { t: 'prepared'; count: number }
  /** A correct tap on prompt number `prompt`, `ms` after it came up. */
  | { t: 'plated'; prompt: number; ms: number }
  /** How hard this phone is tossing, from 0 to 1. */
  | { t: 'mix'; force: number }

export type BakKwaPhoneMsg =
  /** The phone has started to turn over, with the same times as a move, or went back without doing so. */
  | { t: 'bk-moving'; step: number; on: true; ms: number; clear: number; ago: number }
  | { t: 'bk-moving'; step: number; on: false }
  /**
   * A flip or lift. The phone felt the first of it `ms` after the side numbered
   * `step` landed, and it was plain to see at `clear`, which was `ago` ms ago.
   */
  | { t: 'bk-move'; step: number; move: Move; ms: number; clear: number; ago: number }

export type PaintPhoneMsg =
  /** A line was tapped at stop number `stop`, `ms` after it came up. */
  | { t: 'pt-tap'; stop: number; line: Line; ms: number }
  /** After the game: put this player's stops on the TV, or take them off. */
  | { t: 'pt-show'; on: boolean }

/** A press while tile number `turn` of a hand was up. */
export type HuPhoneMsg = { t: 'hu-call'; hand: number; turn: number; call: Call }

/** A stop, its codes and the lines painted on it, each separated by spaces. It is short because the relay turns down long messages. */
export type PaintedStop = [name: string, codes: string, painted: string]

/** What the TV sends to a phone. The relay itself sends 'tv-here' and 'tv-gone'. */
export type TvMsg =
  | { t: 'tv-here' }
  | { t: 'tv-gone' }
  | { t: 'full' }
  | { t: 'lobby'; name: string; color: string; ink: string; lead: boolean; game: GameId }
  | { t: 'next-game' }
  /** The next minigame's tutorial is on, until everyone is ready. */
  | { t: 'tutorial'; ready: boolean; game: GameId }
  /** Everyone is ready, and the game starts in this long. */
  | { t: 'starting'; ms: number }
  /** Which seat this phone has, for one that joins again halfway. */
  | { t: 'seat'; color: string; ink: string }
  | { t: 'final'; rank: number; score: number; points: number; lead: boolean; game: GameId; stops?: PaintedStop[]; shown?: boolean }
  | LoHeiTvMsg
  | BakKwaTvMsg
  | PaintTvMsg
  | HuTvMsg

export type LoHeiTvMsg =
  | { t: 'prep'; list: IngredientId[]; done: number; ms: number }
  | { t: 'tray'; tray: IngredientId[] }
  /** `next` takes the place of `item` once it has been tapped or missed. */
  | { t: 'prompt'; prompt: number; item: IngredientId; next: IngredientId; ms: number }
  | { t: 'look-up' }
  | { t: 'mix'; ms: number }

export type BakKwaTvMsg =
  /** For a phone that comes back halfway: hold it flat again. */
  | { t: 'bk-hold' }
  /**
   * A side has landed on the grill, `elapsed` ms ago. The phone ignores its
   * sensors for `lock` ms, and the other times are for its sounds. The `first`
   * side never needs a lift, so the phone ignores those while hands settle.
   */
  | { t: 'bk-side'; step: number; first: boolean; elapsed: number; lock: number; perfect: number; late: number; burnt: number }
  /** This phone's moves keep coming out the wrong way round. */
  | { t: 'bk-swap' }
  | { t: 'bk-rest' }

/** A new stop came up `elapsed` ms ago. A phone that comes back halfway hears what it has already painted. */
export type PaintTvMsg = { t: 'pt-stop'; stop: number; of: number; elapsed: number; ms: number; painted: Line[] }

export type HuTvMsg =
  /**
   * A tile landed `elapsed` ms ago, or for turn -1, a new hand is up to read. `call` is
   * what this phone has already pressed, and `out` means it has to sit out the hand.
   */
  | { t: 'hu-turn'; hand: number; of: number; turn: number; elapsed: number; ms: number; call?: Call; out: boolean }
  /** The hand is over. `outcome` is for this phone's call on the winning tile. */
  | { t: 'hu-end'; hand: number; answer: number; outcome?: Outcome; out: boolean }

export const isRoomCode = (s: string) => /^[A-Z]{4}$/.test(s)

/** crypto.randomUUID needs https, and local play is plain http. */
export function randomId(): string {
  return [...crypto.getRandomValues(new Uint8Array(12))]
    .map((b) => b.toString(36).padStart(2, '0'))
    .join('')
}
