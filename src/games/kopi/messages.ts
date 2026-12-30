import type { Code } from './drinks'

/** The phone runs on its own, so that nothing waits for the network, and tells the TV what it does. */
export type KopiPhoneMsg =
  /** Takes another order. `at` is the number of the tray's first order, and `held` how many it has now. */
  | { t: 'ko-more'; at: number; held: number }
  /** No more orders for this tray. */
  | { t: 'ko-make'; at: number }
  /** Drink number `k` of the tray is done, counting from 0. The last one serves the tray. */
  | { t: 'ko-drink'; at: number; k: number; drink: Code }

/**
 * All the orders this player will get, and where they are, for a phone that starts or comes
 * back. `first` is who the first customer is, so that the phone and the TV show the same people.
 */
export type KopiTvMsg = { t: 'ko-orders'; orders: Code[]; at: number; held: number; making: boolean; done: number; first: number }

/** For the results: each tray, as what was made and what was wanted. */
export type TrayMade = [made: Code[], wanted: Code[]]
