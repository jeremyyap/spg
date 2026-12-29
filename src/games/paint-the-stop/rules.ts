import { PLAY_SECONDS } from '../../shared/format'
import { LINES, type Line } from './lines'
import { GROUPS, linesOf, type Station } from './stations'

/** How long there is to paint a stop, and how long the answer stays up. Every stop gets the same, because a longer one would give away an interchange. */
export const PAINT_MS = 2200
export const REVEAL_MS = 800
/** How many stops come from each group. */
export const FROM_GROUP = [7, 7, 6]
export const STOPS = FROM_GROUP.reduce((a, b) => a + b)
/** The group that each stop of a game comes from. */
export const GROUP_OF = FROM_GROUP.flatMap((count, group) => Array<number>(count).fill(group))
/** Taps this soon after a new stop were meant for the last one. */
export const TOO_SOON_MS = 200
/** The stop in the tutorial. The island has no MRT, so it gives no answer away. Two lines, in army green and brown. */
export const EXAMPLE: { name: string; lines: Line[] } = { name: 'Pulau Tekong', lines: ['EW', 'TE'] }

if (STOPS * (PAINT_MS + REVEAL_MS) !== PLAY_SECONDS * 1000) throw new Error('The stops have to fill the minute')

function pick<T>(list: readonly T[], count: number, random: () => number): T[] {
  const left = [...list]
  return Array.from({ length: count }, () => left.splice(Math.floor(random() * left.length), 1)[0])
}

/**
 * The stops of one game: some from each group, purely at random, so some games have
 * no interchanges. It leaves out the names in `used`
 * and adds the new ones to it. A group that has run out starts again.
 */
export function drawStops(used: Set<string>, random = Math.random): Station[] {
  const pools = GROUPS.map((group, g) => {
    const fresh = group.filter((s) => !used.has(s.name))
    if (fresh.length >= FROM_GROUP[g]) return fresh
    group.forEach((s) => used.delete(s.name))
    return group
  })
  const stops = pools.flatMap((pool, g) => pick(pool, FROM_GROUP[g], random))
  stops.forEach((s) => used.add(s.name))
  return stops
}

/** A point for each right line and one off for each wrong one, but never below 0. Exactly right earns one more. */
export function points(station: Station, painted: readonly Line[]): number {
  const lines = linesOf(station)
  const right = painted.filter((l) => lines.includes(l)).length
  const wrong = painted.length - right
  return Math.max(0, right - wrong) + (exact(station, painted) ? 1 : 0)
}

/** Every line and nothing else. */
export function exact(station: Station, painted: readonly Line[]): boolean {
  const lines = linesOf(station)
  return painted.length === lines.length && painted.every((l) => lines.includes(l))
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
  let ms = 600
  return painted.map((line) => ({ line, ms: (ms += random() * 450) }))
}
