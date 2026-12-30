import { PLAY_SECONDS } from '../shared/format'
import type { LookUp } from '../shared/protocol'
import type { GameBar } from './clock'
import type { Seat } from './minigame'
import type { Sound } from './sound'

export interface MinuteSteps {
  /** Every frame, until time is up. */
  play(): void
  /** Time is up. The title already says so. */
  end?(): void
  /** Nothing more can count. The phones already say "Look up". */
  rest?(): void
  /** On to the results. */
  done(): void
}

/**
 * The minute that a game plays: the clock, "Time's up", a short while in which late
 * messages still count, and a moment to look at how it ended. It begins as soon
 * as it is made, and runs on real time and not on frames, so that a slow TV
 * changes nothing.
 *
 * A game that has its own stages, or shows an answer at the end, can do without.
 */
export class Minute {
  private readonly startedAt = performance.now()
  /** When time was up. */
  endedAt = Infinity
  private stage: 'play' | 'last' | 'rest' | 'done' = 'play'

  constructor(
    private readonly bar: GameBar,
    private readonly sound: Sound,
    private readonly seats: readonly Seat[],
    private readonly send: (id: string, m: LookUp) => void,
    private readonly steps: MinuteSteps,
    /** How long after the end a message may arrive, and when the results come. */
    private readonly after: { late: number; results: number },
  ) {
    sound.gong()
  }

  /** How long ago it began, in ms. */
  get ms() {
    return performance.now() - this.startedAt
  }

  get playing() {
    return this.stage === 'play'
  }

  /** Whether a message from a phone still counts. */
  get open() {
    return this.playing || performance.now() - this.endedAt < this.after.late
  }

  /** Call this every frame. It returns false once the results have taken over the screen. */
  update(): boolean {
    if (this.stage === 'play') {
      this.bar.count(PLAY_SECONDS - this.ms / 1000)
      if (this.ms <= PLAY_SECONDS * 1000) this.steps.play()
      else {
        this.stage = 'last'
        this.endedAt = performance.now()
        this.bar.title('Time’s up')
        this.sound.gong()
        this.steps.end?.()
      }
      return true
    }
    const ms = performance.now() - this.endedAt
    if (this.stage === 'last' && ms > this.after.late) {
      this.stage = 'rest'
      for (const s of this.seats) if (!s.bot) this.send(s.id, { t: 'look-up' })
      this.steps.rest?.()
    }
    if (this.stage === 'rest' && ms > this.after.results) {
      this.stage = 'done'
      this.steps.done()
    }
    return this.stage !== 'done'
  }
}
