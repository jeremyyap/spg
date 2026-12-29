import type { Move } from './rules'

export type BakKwaPhoneMsg =
  /** The phone has started to turn over, with the same times as a move, or went back without doing so. */
  | { t: 'bk-moving'; step: number; on: true; ms: number; clear: number; ago: number }
  | { t: 'bk-moving'; step: number; on: false }
  /**
   * A flip or lift. The phone felt the first of it `ms` after the side numbered
   * `step` landed, and it was plain to see at `clear`, which was `ago` ms ago.
   */
  | { t: 'bk-move'; step: number; move: Move; ms: number; clear: number; ago: number }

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
