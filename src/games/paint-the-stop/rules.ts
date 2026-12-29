import { PLAY_SECONDS } from '../../shared/format'
import { LINES, type Line } from './lines'
import { GROUPS, linesOf, type Station } from './stations'

/** How long there is to paint a stop, and how long the answer stays up. Every stop gets the same, because a longer one would give away an interchange. */
export const PAINT_MS = 3000
export const REVEAL_MS = 1000
export const PER_GROUP = 5
export const STOPS = PER_GROUP * GROUPS.length
/** Taps this soon after a new stop were meant for the last one. */
export const TOO_SOON_MS = 200
/** With fewer than this, nobody gets caught out. */
export const MIN_INTERCHANGES = 2
/** The stop in the tutorial, which gives its answer away. */
export const EXAMPLE: Station = { name: 'Bishan', codes: ['NS17', 'CC15'] }

if (STOPS * (PAINT_MS + REVEAL_MS) !== PLAY_SECONDS * 1000) throw new Error('The stops have to fill the minute')

export const isInterchange = (s: Station) => s.codes.length > 1

function pick<T>(list: readonly T[], count: number, random: () => number): T[] {
  const left = [...list]
  return Array.from({ length: count }, () => left.splice(Math.floor(random() * left.length), 1)[0])
}

/**
 * The stops of one game, five from each group. It leaves out the names in `used`
 * and adds the new ones to it. A group that has run out starts again.
 */
export function drawStops(used: Set<string>, random = Math.random): Station[] {
  const pools = GROUPS.map((group) => {
    const known = group.filter((s) => s.name !== EXAMPLE.name)
    const fresh = known.filter((s) => !used.has(s.name))
    if (fresh.length >= PER_GROUP) return fresh
    known.forEach((s) => used.delete(s.name))
    return known
  })
  const enough = Math.min(MIN_INTERCHANGES, pools.flat().filter(isInterchange).length)
  let stops: Station[]
  do stops = pools.flatMap((pool) => pick(pool, PER_GROUP, random))
  while (stops.filter(isInterchange).length < enough)
  stops.forEach((s) => used.add(s.name))
  return stops
}

/** A point for each right line and one off for each wrong one, but never below 0. Exactly right earns one more. */
export function points(station: Station, painted: readonly Line[]): number {
  const lines = linesOf(station)
  const right = painted.filter((l) => lines.includes(l)).length
  const wrong = painted.length - right
  return Math.max(0, right - wrong) + (right === lines.length && !wrong ? 1 : 0)
}

/** What one player did at one stop, in the order they did it. */
export interface Tap { line: Line; ms: number }

/** The total, and for a tie, who was faster on the right lines. */
export function result(stops: readonly Station[], taps: readonly Tap[][]): { score: number; tieBreak: number } {
  const right = stops.flatMap((s, i) => taps[i].filter((t) => linesOf(s).includes(t.line)))
  return {
    score: stops.reduce((sum, s, i) => sum + points(s, taps[i].map((t) => t.line)), 0),
    tieBreak: right.length ? -right.reduce((sum, t) => sum + t.ms, 0) / right.length : -Infinity,
  }
}

/** How often a bot knows a stop, by group, and how often it remembers each further line. */
const BOT_KNOWS = [0.8, 0.55, 0.35]
const BOT_REMEMBERS = 0.6

export function botTaps(station: Station, group: number, random = Math.random): Tap[] {
  const lines = linesOf(station)
  const painted = random() < BOT_KNOWS[group]
    ? lines.filter((_, i) => !i || random() < BOT_REMEMBERS)
    : [LINES[Math.floor(random() * LINES.length)]]
  let ms = 900
  return painted.map((line) => ({ line, ms: (ms += random() * 600) }))
}
