export interface Standing {
  /** 1 for first place. Players who can't be separated share a rank. */
  rank: number
  /** What the game is worth in a series. */
  points: number
}

/**
 * Ranks players by score, then by tie-break. Every minigame ends here, so that
 * each one has a winner and pays the same points: with eight players, 8 for the
 * first and 1 for the last. Players who share a rank all get the higher points.
 *
 * A player with `extra` is a bot that only evens up the teams, and takes no points.
 */
export function rank(results: { score: number; tieBreak: number; team?: unknown; extra?: boolean }[]): Standing[] {
  const counted = results.filter((r) => !r.extra)
  return results.map((r) => {
    const beats = (o: (typeof results)[0]) => o.score > r.score || (o.score === r.score && o.tieBreak > r.tieBreak)
    // A whole team takes up one place.
    const ahead = new Set(results.filter(beats).map((o) => o.team ?? o)).size
    return { rank: ahead + 1, points: r.extra ? 0 : counted.length - counted.filter(beats).length }
  })
}

export const ordinal = (n: number) => `${n}${['st', 'nd', 'rd'][n - 1] ?? 'th'}`
