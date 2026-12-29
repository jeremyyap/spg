import type { Motion, Touch } from '../games/lo-hei/gestures'
import type { GameTvMsg, PhoneMsg, TvMsg } from '../shared/protocol'
import type { Synth } from '../shared/synth'

/** What a game gets from the phone's page. `M` is what this game sends to the TV. */
export interface PhoneScreen<M = PhoneMsg> {
  /** Shows a screen. `name` ends up on the page as `data-screen`, for CSS. */
  show(name: string, ...children: (Node | string)[]): void
  send(m: M): void
  /** Whether this phone shares its motion. If not, touch has to stand in. */
  canMove(): boolean
  /** Whether it can also feel itself turning. */
  canFlip(): boolean
  sound: Synth
}

export type Final = Extract<TvMsg, { t: 'final' }>

/** The phone's side of a minigame. One is made for each game when the page loads, and only one is on at a time. */
export interface PhoneGame {
  /** A line for the lobby, or something to practise on there. */
  lobby(): string | HTMLElement
  /** What to try during the tutorial. */
  practise(): HTMLElement
  /** A message from this game on the TV. */
  on(m: GameTvMsg): void
  /** Something else takes over the phone. */
  stop(): void

  /** Offers the touch version in the lobby. */
  readonly usesMotion?: boolean
  /** Puts the Ready button inside the practice, for a phone held sideways. */
  readonly readyInside?: boolean
  /** Its own screen for the countdown. */
  getReady?(clock: HTMLElement): HTMLElement
  motion?(m: Motion): void
  touch?(t: Touch): void
  /** The player has switched to touch. */
  motionOff?(): void
  /** Its own results, for a game that sends `mine`. `extra` is the buttons for what comes next. */
  results?(m: Final, ...extra: Node[]): void
}
