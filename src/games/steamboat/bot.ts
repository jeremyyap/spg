import type { Steamboat } from './rules'

const between = (a: number, b: number) => a + Math.random() * (b - a)

/** A team of only bots takes it a little easier, because it never has to shout. */
export const ALL_BOTS_SLOW = 1.3

/**
 * Plays one seat: for a bot, or for someone whose phone has dropped off. It can't hear
 * anyone, so it knows what its team wants, but is as slow to answer as if it had to listen.
 */
export class Bot {
  /** When it gets round to each thing it has noticed. Thinking twice isn't allowed. */
  private readonly plans = new Map<string, number>()

  /** `slow` stretches how long it takes over everything. */
  constructor(private readonly i: number, private readonly slow = 1) {}

  /** Whether it is time for something that was first seen now or earlier. */
  private due(key: string, now: number, from: number, to: number) {
    let at = this.plans.get(key)
    if (at === undefined) this.plans.set(key, (at = now + between(from, to) * this.slow))
    return now >= at
  }

  update(game: Steamboat, now: number) {
    const { i } = this
    const me = game.players[i]
    const m = game.move
    if (m && !m.did.has(i) && this.due(`move ${m.n}`, now, 900, 2300)) game.did(i, m.n, now)
    if (now < me.busyUntil) return

    for (const piece of game.pot) {
      if (!piece || now < piece.floatsAt) continue
      if (piece.food === me.want) {
        if (this.due(`eat ${piece.n}`, now, 800, 2600)) return game.scoop(i, piece.n, now)
      } else if (now >= piece.guardedUntil && !game.wantedBy(me.team, piece.food)) {
        // Most of the time it doesn't notice, but a full pot has to be cleared.
        const full = !game.pot.includes(undefined)
        const key = `${full ? 'clear' : 'toss'} ${piece.n}`
        if (!full && !this.plans.has(key) && Math.random() > 0.18) this.plans.set(key, Infinity)
        if (this.due(key, now, 300, 1800)) return game.scoop(i, piece.n, now)
      }
    }
    if (now < me.nextCookAt) return
    for (const mate of game.players) {
      if (mate.team !== me.team || !me.plate.includes(mate.want) || game.find(mate.want)) continue
      if (this.due(`cook ${mate.want} ${mate.since}`, now, 1700, 3800)) {
        this.plans.delete(`cook ${mate.want} ${mate.since}`)
        return game.cook(i, mate.want, now)
      }
    }
  }
}
