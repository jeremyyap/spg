import type { Quat } from '../../shared/quat'
import type { Extra } from './products'

export type CheckoutPhoneMsg =
  /** How the phone is turned, from the way it was held at the start. */
  | { t: 'co-pose'; q: Quat }
  /** Item number `n` is this vegetable. */
  | { t: 'co-pick'; n: number; veg: number }
  /** How much of item `n`'s extra move is done, from 0 to 1. */
  | { t: 'co-work'; n: number; part: number }

export type CheckoutTvMsg =
  /**
   * What to do now with item number `n`. `beep` says that a barcode has just scanned, `choices`
   * that this one is a vegetable, and `work` that it needs one of the extra moves first.
   */
  | { t: 'co-item'; n: number; beep?: boolean; choices?: number[]; work?: Extra }
