/** What a phone sends to the TV. The relay adds 'bye' when a phone drops off. */
export type PhoneMsg =
  | { t: 'hello' }
  | { t: 'rename' }
  | { t: 'start' }
  | { t: 'toss'; round: number; height: number }
  | { t: 'bye' }

/** What the TV sends to a phone. The relay itself sends 'tv-here' and 'tv-gone'. */
export type TvMsg =
  | { t: 'tv-here' }
  | { t: 'tv-gone' }
  | { t: 'full' }
  | { t: 'lobby'; name: string; color: string; ink: string; lead: boolean }
  | { t: 'next-game' }
  | { t: 'wait'; name: string; color: string; ink: string }
  | { t: 'go'; round: number; ms: number }
  | { t: 'result'; score: number; over: boolean }
  | { t: 'final'; rank: number; total: number; points: number; lead: boolean }

export const isRoomCode = (s: string) => /^[A-Z]{4}$/.test(s)

/** crypto.randomUUID needs https, and local play is plain http. */
export function randomId(): string {
  return [...crypto.getRandomValues(new Uint8Array(12))]
    .map((b) => b.toString(36).padStart(2, '0'))
    .join('')
}
