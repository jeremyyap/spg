import type { PhoneMsg } from '../shared/protocol'

export interface Seat {
  id: string
  name: string
  color: string
  ink: string
  bot: boolean
}

export interface Result { score: number; tieBreak: number }

/** A game in progress. It draws its own screen text and calls back when it is over. */
export interface Minigame {
  onPhone(id: string, m: PhoneMsg): void
  /** Brings a phone that has just reconnected back into the game. */
  resume(id: string): void
  /** Called every frame. */
  update(): void
  destroy(): void
}
