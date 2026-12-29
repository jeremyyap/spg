export type FuPhoneMsg =
  /** How far the phone is turned, like a steering wheel, in degrees clockwise from anywhere. */
  | { t: 'fu-turn'; a: number }
  /**
   * The phone is edge-on to its player, or back again. `dir` is where the screen went,
   * in degrees anticlockwise from the player's right.
   */
  | { t: 'fu-tip'; n: number; on: true; dir: number }
  | { t: 'fu-tip'; n: number; on: false }
  /** Sticks paper number `n`, turned the way the phone was just before the tap. */
  | { t: 'fu-stick'; n: number; a: number }
  /** Throws it away. `dir` is as for a tip. */
  | { t: 'fu-swipe'; n: number; dir: number }

export type FuTvMsg =
  /** Paper number `n` is up in `wait` ms. Until then the phone does nothing. */
  | { t: 'fu-paper'; n: number; wait: number }
  | { t: 'fu-rest' }
