/** The ways a paper can be printed wrong. */
export const MISPRINTS = ['mirrored', 'crossed', 'dotless', 'half'] as const
export type Misprint = (typeof MISPRINTS)[number]

export interface Paper {
  /**
   * How far the phone has to be turned for this paper to hang right, in degrees
   * clockwise from how it was held at the start of the game.
   */
  target: number
  /** A lantern swings in front of it. */
  lantern: boolean
  /** It comes blank side up, and has to be turned over. */
  back: boolean
  misprint?: Misprint
  /** The player sees the door in a mirror, so the paper seems to turn the wrong way. */
  mirror: boolean
}

/** The last paper with at most one twist. */
export const SINGLE_UNTIL = 6
/** The first paper in the mirror, on its own. After this one, anything goes. */
export const FIRST_MIRROR = 13
/** More than anyone can get through, even by throwing everything away. */
const PAPERS = 200
/** Nobody has to turn their wrists further than this. */
const MAX_TURN = 90
/** Neighbours are at least this far apart, so that every paper needs a turn. */
const MIN_TURN = 40
/** One in this many later papers is a misprint. */
const MISPRINT_EVERY = 8
const LANTERNS = 0.4
const BACKS = 0.4
const MIRRORS = 0.35

type Twists = Omit<Paper, 'target'>
const PLAIN: Twists = { lantern: false, back: false, mirror: false }

/** What everyone gets, in the same order. */
export function paperList(random = Math.random): Paper[] {
  const below = (n: number) => Math.floor(random() * n)
  const shuffle = <T>(list: T[]) => {
    for (let i = list.length - 1; i > 0; i--) {
      const j = below(i + 1)
      ;[list[i], list[j]] = [list[j], list[i]]
    }
    return list
  }
  let bag: Misprint[] = []
  const misprint = () => {
    if (!bag.length) bag = shuffle([...MISPRINTS])
    return bag.pop()!
  }
  const mix = (mirrors: number): Twists => ({ lantern: random() < LANTERNS, back: random() < BACKS, mirror: random() < mirrors })

  const lantern = { ...PLAIN, lantern: true }
  const back = { ...PLAIN, back: true }
  const list: Twists[] = [PLAIN, ...shuffle([PLAIN, lantern, back, below(2) ? lantern : back, { ...PLAIN, misprint: misprint() }])]

  // Two of these have two twists for certain, so that this part is always harder than the first.
  const both = { ...PLAIN, lantern: true, back: true }
  const wrong = { ...mix(0), misprint: misprint() }
  if (!wrong.back) wrong.lantern = true
  list.push(...shuffle([both, wrong, mix(0), mix(0), mix(0), mix(0)]))

  list.push({ ...PLAIN, mirror: true })
  while (list.length < PAPERS) {
    const batch = Array.from({ length: MISPRINT_EVERY }, () => mix(MIRRORS))
    // A mirror makes a misprint look right, and the right ones look wrong.
    Object.assign(batch[below(MISPRINT_EVERY)], { misprint: misprint(), mirror: false })
    list.push(...batch)
  }

  let before = 0
  return list.map((twists) => {
    let target
    do target = below(MAX_TURN * 2 + 1) - MAX_TURN
    while (Math.abs(target - before) < MIN_TURN)
    before = target
    return { ...twists, target }
  })
}

/** The same angle, from -180 up to 180. */
export const wrap = (a: number) => ((((a + 180) % 360) + 360) % 360) - 180

/** How far off a paper may be for each number of points, in degrees. */
export const STRAIGHT = 5
export const BIT_CROOKED = 14
export const CROOKED = 35
const RIGHT_WAY_UP = 145

export interface Verdict { points: number; says: string }

/** `off` is how far the paper is from hanging right, and `back` whether its blank side still shows. */
export function judgeStick(paper: Paper, off: number, back: boolean): Verdict {
  if (back) return { points: 0, says: 'Blank side!' }
  if (paper.misprint) return { points: 0, says: 'Misprint!' }
  const a = Math.abs(wrap(off))
  if (a <= STRAIGHT) return { points: 3, says: 'Straight!' }
  if (a <= BIT_CROOKED) return { points: 2, says: 'A bit crooked' }
  if (a <= CROOKED) return { points: 1, says: 'Crooked' }
  return { points: 0, says: a > RIGHT_WAY_UP ? 'Right way up!' : 'Sideways!' }
}

export const judgeSwipe = (paper: Paper): Verdict =>
  paper.misprint ? { points: 1, says: 'Good riddance!' } : { points: 0, says: 'That was a good one!' }
