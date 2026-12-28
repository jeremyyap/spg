/** Which way the slice, and so the phone, turns over. */
export type Flip = 'away' | 'towards' | 'left' | 'right'
/** A lift takes a finished slice off the grill. */
export type Move = Flip | 'lift'
export const OPPOSITE: Partial<Record<Move, Move>> = { away: 'towards', towards: 'away', left: 'right', right: 'left' }
export type Kind = 'plain' | 'thin' | 'thick' | 'sugary'

/** How long after a move the phone ignores everything, so hands can find their place. */
export const REGRIP_MS = 1000
/** How long the meat is in the air after each move. */
export const FLIP_MS = 400
export const SERVE_MS = 900

/**
 * When a side reaches each stage, in ms after it lands on the grill. Before
 * `early` it is raw. No side is perfect before the hands are back in place.
 */
export interface Timing { early: number; perfect: number; late: number; burnt: number }
/** The soonest that each kind cooks. */
export const TIMING: Record<Kind, Timing> = {
  plain: { early: 550, perfect: 800, late: 1450, burnt: 1950 },
  thin: { early: 600, perfect: 750, late: 1300, burnt: 1750 },
  thick: { early: 900, perfect: 1250, late: 2050, burnt: 2650 },
  sugary: { early: 550, perfect: 800, late: 1200, burnt: 1650 },
}
/** Every side also waits up to this much longer, so that nobody can count on when the glow comes. */
export const VARY: Record<Kind, number> = { plain: 500, thin: 300, thick: 700, sugary: 500 }
/**
 * When the meat changes colour before the glow. The wait comes after these, and how
 * many there are differs, so a change says little about when the glow comes.
 */
export const CHANGES: Record<Kind, number[]> = { plain: [600], thin: [], thick: [600, 1000], sugary: [600] }

/** `waits` has one for every flip and one for the lift. */
export interface Slice { kind: Kind; flips: Flip[]; waits: number[] }

/** The times for one side, with its own wait. */
export function timing(kind: Kind, wait: number): Timing {
  const t = TIMING[kind]
  return { early: t.early + wait, perfect: t.perfect + wait, late: t.late + wait, burnt: t.burnt + wait }
}

/** More than anyone can get through, however fast they flip. */
const SLICES = 60
const MAX_FLIPS = 3
/** The first slices only turn away and towards. */
const EASY_SLICES = 2

const LONG_WAY: Flip[] = ['away', 'towards']
const SIDEWAYS: Flip[] = ['left', 'right']

/** What everyone grills, in the order they get it. */
export function sliceList(random = Math.random): Slice[] {
  const pick = <T>(list: readonly T[]) => list[Math.floor(random() * list.length)]
  let before: Flip[] = []
  let bag: Kind[] = []
  return Array.from({ length: SLICES }, (_, n) => {
    if (!bag.length) bag = ['plain', 'plain', 'thin', 'thick', 'sugary']
    const kind = n ? bag.splice(Math.floor(random() * bag.length), 1)[0] : bag.shift()!
    const flips = Array.from({ length: 1 + Math.floor(random() * MAX_FLIPS) }, (_, i) => {
      // The first slice after the easy ones always shows the new kind of flip.
      const from = n < EASY_SLICES ? LONG_WAY : n === EASY_SLICES && !i ? SIDEWAYS : [...LONG_WAY, ...SIDEWAYS]
      // Never the same way three times in a row.
      const stuck = before.length > 1 && before[0] === before[1]
      const next = pick(stuck ? from.filter((f) => f !== before[0]) : from)
      before = [next, ...before].slice(0, 2)
      return next
    })
    const waits = Array.from({ length: flips.length + 1 }, () => Math.round(random() * VARY[kind]))
    return { kind, flips, waits }
  })
}

/** The first practice slice takes every flip once, and never hurries. */
export const PRACTICE: Slice = { kind: 'plain', flips: ['away', 'towards', 'left', 'right'], waits: Array(5).fill(VARY.plain) }

export type Verdict = 'raw' | 'early' | 'perfect' | 'late' | 'burnt'
const VERDICTS: Verdict[] = ['raw', 'early', 'perfect', 'late', 'burnt']
const POINTS: Record<Verdict, number> = { raw: 0, early: 1, perfect: 2, late: 1, burnt: 0 }

/** What a side looks like: its stage, and how often it changed colour before the glow. */
export interface Cooked { stage: number; changes: number }

/** How cooked a side is: 0 raw, 1 early, 2 perfect, 3 late and 4 burnt, and everything in between. */
export function stage({ early, perfect, late, burnt }: Timing, ms: number): number {
  const at = [0, early, perfect, late, burnt]
  if (ms >= burnt) return 4
  const n = Math.max(0, at.findLastIndex((t) => ms >= t))
  return n + Math.max(0, ms - at[n]) / (at[n + 1] - at[n])
}

/**
 * When a move counts from. The player goes by what the TV shows, and the phone
 * can be wrong in two ways: hands tip early while they wait, and its clock runs
 * behind when the connection is slow (by up to `lag` ms). So the move counts from
 * the better of its first sign and when it was clear, on either clock.
 */
export function beganAt(t: Timing, first: number, clear: number, lag: number): number {
  const { perfect, late } = t
  const best = [first, clear].map((from) => (from >= perfect ? from : Math.min(perfect, from + lag)))
  const worth = (ms: number) => POINTS[judge(t, ms, true).verdict]
  return best.find((ms) => ms >= perfect && ms < late) ?? (worth(best[1]) > worth(best[0]) ? best[1] : best[0])
}

/** A wrong move scores nothing. */
export function judge(t: Timing, ms: number, correct: boolean): { verdict: Verdict; points: number } {
  const verdict = VERDICTS[Math.floor(stage(t, ms))]
  return { verdict, points: correct ? POINTS[verdict] : 0 }
}
