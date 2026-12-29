import type { Line } from './lines'

export type PaintPhoneMsg =
  /** A line was tapped at stop number `stop`, `ms` after it came up. */
  | { t: 'pt-tap'; stop: number; line: Line; ms: number }

/** A new stop came up `elapsed` ms ago. A phone that comes back halfway hears what it has already painted. */
export type PaintTvMsg = { t: 'pt-stop'; stop: number; of: number; elapsed: number; ms: number; painted: Line[] }

/** A stop, its codes and the lines painted on it, each separated by spaces. It is short because the relay turns down long messages. */
export type PaintedStop = [name: string, codes: string, painted: string]
