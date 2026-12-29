import type { PaintedStop, PhoneMsg } from '../shared/protocol'

export interface Seat {
  id: string
  name: string
  color: string
  ink: string
  bot: boolean
}

export interface Result { score: number; tieBreak: number }

/** For a game with something to look back on: what goes next to the ranking, and on each phone. */
export interface Review {
  stops?(i: number): PaintedStop[]
  /** What player `i` did, when they ask for it on their phone. */
  panel?(i: number): HTMLElement
  /** Until someone asks for theirs, or all the time. */
  empty(winner: number): HTMLElement
}

/** A game in progress. It draws its own screen text and calls back when it is over. */
export interface Minigame {
  onPhone(id: string, m: PhoneMsg): void
  /** Brings a phone that has just reconnected back into the game. */
  resume(id: string): void
  /** Called every frame. */
  update(): void
  destroy(): void
}
