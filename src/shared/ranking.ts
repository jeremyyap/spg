export interface Standing {
  /** 1 for first place. Players who can't be separated share a rank. */
  rank: number
  /** What the game is worth on the party scoreboard. */
  points: number
}

const PARTY_POINTS = [5, 3, 2]

/**
 * Ranks players by score, then by tie-break. Every minigame ends here, so that
 * each one has a winner and pays the same party points.
 */
export function rank(results: { score: number; tieBreak: number; team?: unknown }[]): Standing[] {
  return results.map((r) => {
    const better = results.filter((o) => o.score > r.score || (o.score === r.score && o.tieBreak > r.tieBreak))
    // A whole team takes up one place.
    const ahead = new Set(better.map((o) => o.team ?? o)).size
    return { rank: ahead + 1, points: PARTY_POINTS[ahead] ?? 1 }
  })
}

export const ordinal = (n: number) => `${n}${['st', 'nd', 'rd'][n - 1] ?? 'th'}`
