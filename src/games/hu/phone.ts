import { GAMES } from '../../shared/games'
import { el } from '../../shared/dom'
import type { PhoneGame, PhoneScreen } from '../../phone/game'
import { ButtonPad, TimedRound } from '../../phone/round'
import { tile } from './art'
import { LIMIT } from './doubles'
import type { HuPhoneMsg, HuTvMsg } from './messages'
import { button, type Call, CALLS, deal, type Deal, finished, type HandType, isTriplet, isWrong, judge, type Outcome } from './rules'
import type { Tile } from './tiles'

/** Slower than the game, because people read what comes back. */
const PRACTICE = { read: 3000, turn: 3000, answer: 4500 }
/** The hands to practise on, over and over: easy ones, and every other one with a Kong. */
const LESSONS: { type: HandType; winAt: number; kong: boolean }[] = [
  { type: 'dragon', winAt: 2, kong: false },
  { type: 'half-flush', winAt: 3, kong: true },
  { type: 'triplets', winAt: 2, kong: true },
  { type: 'ping-hu', winAt: 2, kong: false },
]

const buttonText = (c: Call) => (c === 'kong' ? 'Kong' : c === LIMIT ? '5+' : String(c))

/** Five numbers and Kong. Only one press counts for each tile. */
const huPad = (host: PhoneScreen<HuPhoneMsg>, onPress: (call: Call) => boolean) =>
  new ButtonPad<Call>('hu-pad', CALLS.map((c) => ({ value: c, text: buttonText(c), props: { class: c === 'kong' ? 'kong' : '' } })), host.sound, onPress)

/** Waiting for Hu on the phone. It never shows the tiles in the game, so that everyone looks at the TV. */
export class HuPhone implements PhoneGame {
  private at = { hand: -1, turn: -1 }
  private practice = 0
  private readonly status = el('p', { class: 'hu-status' })
  private readonly pad: ButtonPad<Call>
  private readonly round: TimedRound

  constructor(private readonly host: PhoneScreen<HuPhoneMsg>) {
    this.pad = huPad(host, (call) => this.press(call))
    this.round = new TimedRound(host, 'hu', GAMES.hu.name, this.pad, { above: [this.status] })
  }

  lobby() {
    return 'Wait for the mahjong tile that completes the hand. No shaking needed.'
  }

  stop() {
    window.clearTimeout(this.practice)
    this.round.stop()
  }

  on(m: HuTvMsg) {
    if (m.t === 'hu-end') {
      this.round.close()
      const answer = m.answer === LIMIT ? '5 or more' : m.answer
      this.status.textContent = m.outcome === 'exact' ? `+3. It was ${answer}.`
        : m.outcome === 'hu' ? `+2. It was ${answer}.`
        : m.outcome ? `No Kong. It was ${answer}.`
        : `Missed. It was ${answer}.`
      return
    }
    this.at = { hand: m.hand, turn: m.turn }
    this.status.textContent = m.turn < 0 ? 'Read the hand on the TV' : 'Doubles for Hu, Kong, or wait'
    this.pad.pick(...(m.call ? [m.call] : []))
    const count = `Hand ${m.hand + 1} of ${m.of}`
    if (m.turn < 0) this.round.close(count)
    else this.round.open(count, m)
  }

  private press(call: Call): boolean {
    if (this.round.pressedAt() === undefined) return false
    this.host.send({ t: 'hu-call', hand: this.at.hand, turn: this.at.turn, call })
    return true
  }

  /** Small hands on the phone itself, already in their groups, with tiles that land one by one. */
  practise(): HTMLElement {
    window.clearTimeout(this.practice)
    const rack = el('div', { class: 'practice-hand' })
    const landed = el('div', { class: 'landed' })
    const says = el('p', { class: 'hu-status' })
    let d: Deal
    let rest: Tile[][]
    let lesson = -1
    let turn = -1
    let outcome: Outcome | undefined

    const pad = huPad(this.host, (call) => {
      const x = d.turns[turn]
      outcome = judge(x, call)
      says.textContent = outcome === 'kong' ? 'Kong! +2'
        : outcome === 'false-kong' ? 'Not a Kong. No points.'
        : isWrong(outcome) ? 'Not a Hu. No points.'
        : outcome === 'exact' ? 'Hu, and the doubles are right! +3' : `Hu! +2. The doubles were ${button(d.worth)}.`
      return true
    })
    const later = (step: () => void, ms: number) => {
      this.practice = window.setTimeout(step, ms)
    }
    const next = () => {
      lesson = (lesson + 1) % LESSONS.length
      const { type, winAt, kong } = LESSONS[lesson]
      d = deal(type, winAt, { kong })
      turn = -1
      rest = unfinished(d)
      rack.replaceChildren(...rest.map((g) => el('div', { class: 'group' }, ...g.map((t) => tile(t)))))
      landed.replaceChildren()
      says.textContent = 'Which tile completes it?'
      pad.pick()
      pad.shut(true)
      later(land, PRACTICE.read)
    }
    const land = () => {
      const waited = turn >= 0 && !outcome && judge(d.turns[turn]) === 'wait'
      turn++
      outcome = undefined
      const before = d.turns[turn - 1]
      if (before && 'tile' in before && before.kong) {
        // The four of them leave the hand, as on the TV.
        const four = el('div', { class: 'group aside' }, ...[0, 1, 2, 3].map(() => tile(before.tile)))
        rack.children[rest.findIndex((g) => isTriplet(g, before.tile))].remove()
        rack.append(four)
      }
      const x = d.turns[turn]
      landed.replaceChildren(tile('tile' in x ? x.tile : x.animal))
      landed.animate([{ transform: 'translateY(-40%)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 160, easing: 'ease-out' })
      says.textContent = `${waited ? '+2 for waiting. ' : ''}Doubles for Hu, Kong, or wait?`
      pad.pick()
      pad.shut(false)
      later(turn < d.turns.length - 1 ? land : explain, PRACTICE.turn)
    }
    const explain = () => {
      pad.shut(true)
      const why = d.worth.parts.map(([name, n]) => `${name} ${n}`).join(', ')
      if (!outcome || isWrong(outcome)) says.textContent = `That was a Hu. ${why}.`
      else says.textContent = `${outcome === 'exact' ? '+3' : '+2'}. ${why}.`
      later(next, PRACTICE.answer)
    }
    next()
    return el('div', { class: 'try-hu' }, rack, landed, says, pad.root)
  }
}

/** The groups of a hand, with the winning tile taken out of the one that it completes. */
function unfinished(d: Deal): Tile[][] {
  const groups = d.worth.groups.map((g) => [...g])
  const { win } = finished(d)
  const short = groups[win.group]
  short.splice(win.at, 1)
  return [...groups.filter((g) => g !== short), short]
}
