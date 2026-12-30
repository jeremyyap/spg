import type { WebGLRenderer } from 'three'
import type { Stroke } from '../shared/avatar'
import type { LookUp, PhoneMsg, TvMsg } from '../shared/protocol'
import type { Sound } from './sound'
import type { PartyScene } from './stage'
import type { TutorialInfo } from './tutorial'

export interface Seat {
  id: string
  name: string
  color: string
  ink: string
  bot: boolean
  /** What they drew. `face()` in players.ts makes a picture of it. */
  avatar: readonly Stroke[]
}

export interface Result {
  score: number
  tieBreak: number
  /** For a game of teams: which one this player was in. Everyone in it needs the same score. */
  team?: { name: string }
}

/** For a game with something to look back on: what goes next to the ranking, and on each phone. */
export interface Review {
  /** What player `i` did, for the game's own results on their phone. */
  mine?(i: number): unknown
  /** The same on the TV, when they ask for it on their phone with 'show-mine'. */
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

/** Sends to one phone: this game's own messages, or that it should look up. */
export type Send<M> = (id: string, m: M | LookUp) => void

/** What a minigame gets to work with. `S` is its own scene. */
export interface Table<S extends PartyScene> {
  seats: Seat[]
  scene: S
  sound: Sound
  send(id: string, m: TvMsg): void
}

/** Everything the TV needs to know about a minigame. Each one has its own in `tv.ts`. */
export interface TvGame<S extends PartyScene = PartyScene> {
  /** Three short lines for the lobby. */
  rules: string[]
  /** Who wins when the scores are equal, for the results. */
  tie: string
  /** For a game that needs a certain number at the table: how many, with bots, when `people` play and the TV wants `atLeast` so many. */
  tableFor?(people: number, atLeast?: number): number
  scene(renderer: WebGLRenderer): S
  tutorial(table: Table<S>): TutorialInfo
  /** Starts the minute. It draws in `root`, and calls `onDone` once. */
  play(table: Table<S>, root: HTMLElement, onDone: (results: Result[], review?: Review) => void): Minigame
}
