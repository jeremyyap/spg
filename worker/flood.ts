/** Every game stays well below this. What the Fu and Check It Out send the most, up to 30 a second. */
const PER_SECOND = 60
/** A phone that joins sends its whole drawing at once, which is at most 1000 messages (`MAX_STROKES`). */
const BURST = 1200
/** The TV talks to everyone, so it may send this much more. */
export const TV_SHARE = 8

/** Everyone in a room together, however often they reconnect: as much as a full room of phones could send. */
export const ROOM_SHARE = 16
/** A network pays for its messages in packs of this many (`TRAFFIC` in `cloudflare.config.ts`). */
export const PACK = 500
/** What a connection may send to a room without a TV. Phones only send a few late messages when the TV goes. */
export const UNHEARD = 200

/** Notices a connection that sends far more than a game ever does. */
export class FloodGuard {
  /** The sender with the least left has sent the most lately. */
  left: number
  private last: number

  constructor(now: number, private readonly share = 1) {
    this.left = BURST * share
    this.last = now
  }

  /** Call this for every message. It returns false once there have been too many. */
  allows(now: number) {
    this.left = Math.min(BURST * this.share, this.left + ((now - this.last) / 1000) * PER_SECOND * this.share)
    this.last = now
    return --this.left >= 0
  }
}
