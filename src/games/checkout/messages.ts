import type { Quat } from '../../shared/quat'

export type CheckoutPhoneMsg =
  /** How the phone is turned, from the way it was held at the start. */
  | { t: 'co-pose'; q: Quat }
  /** Item number `n` is this vegetable. */
  | { t: 'co-pick'; n: number; veg: number }

export type CheckoutTvMsg =
  /** Item number `n` is up. `beep` says that the one before it has just scanned, and `choices` that this one is a vegetable. */
  | { t: 'co-item'; n: number; beep?: boolean; choices?: number[] }

/** A line on the receipt: a product or, from 100, a vegetable, and its points. */
export type ReceiptLine = [what: number, points: number]
