import type { Call, Outcome } from './rules'

/** A press while tile number `turn` of a hand was up. */
export type HuPhoneMsg = { t: 'hu-call'; hand: number; turn: number; call: Call }

export type HuTvMsg =
  /**
   * A tile landed `elapsed` ms ago, or for turn -1, a new hand is up to read. `call` is
   * what this phone has already pressed.
   */
  | { t: 'hu-turn'; hand: number; of: number; turn: number; elapsed: number; ms: number; call?: Call }
  /** The hand is over. `outcome` is for this phone's call on the winning tile. */
  | { t: 'hu-end'; hand: number; answer: number; outcome?: Outcome }
