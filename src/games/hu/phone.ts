import { el } from '../../shared/dom'
import type { HuPhoneMsg, HuTvMsg } from '../../shared/protocol'
import type { Synth } from '../../shared/synth'
import { tile } from './art'
import { LIMIT } from './doubles'
import { button, type Call, CALLS, deal, type Deal, type HandType, isTriplet, isWrong, judge, type Outcome, TOO_SOON_MS } from './rules'
import type { Tile } from './tiles'

export interface PhoneScreen {
  show(name: string, ...children: (Node | string)[]): void
  send(m: HuPhoneMsg): void
  sound: Synth
}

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
class Pad {
  readonly root = el('div', { class: 'hu-pad' })
  private readonly buttons = new Map<Call, HTMLElement>()

  constructor(onTap: (call: Call) => boolean) {
    for (const call of CALLS) {
      const b = el('button', { class: call === 'kong' ? 'kong' : '' }, buttonText(call))
      b.addEventListener('pointerdown', () => {
        if (!this.root.classList.contains('shut') && !this.root.classList.contains('chosen') && onTap(call)) this.choose(call)
      })
      this.buttons.set(call, b)
      this.root.append(b)
    }
  }

  choose(call?: Call) {
    this.root.classList.toggle('chosen', !!call)
    this.buttons.forEach((b, c) => b.classList.toggle('mine', c === call))
  }

  shut(on: boolean) {
    this.root.classList.toggle('shut', on)
  }
}

/** Hu! on the phone. It never shows the tiles in the game, so that everyone looks at the TV. */
export class HuPhone {
  private at = { hand: -1, turn: -1 }
  private startedAt = 0
  private until = 0
  private timer = 0
  private practice = 0
  private readonly count = el('span')
  private readonly time = el('i')
  private readonly status = el('p', { class: 'hu-status' })
  private readonly pad = new Pad((call) => this.tap(call))
  private readonly screen = [
    el('div', { class: 'top' }, el('p', {}, el('b', {}, 'Hu!'), this.count), el('div', {}, this.time)),
    this.status,
    this.pad.root,
  ]

  constructor(private readonly host: PhoneScreen) {}

  stop() {
    window.clearTimeout(this.timer)
    window.clearTimeout(this.practice)
    this.until = 0
    this.pad.shut(true)
  }

  on(m: HuTvMsg) {
    window.clearTimeout(this.timer)
    if (!this.pad.root.isConnected || document.body.dataset.screen !== 'hu') this.host.show('hu', ...this.screen)
    if (m.t === 'hu-end') {
      this.until = 0
      this.pad.shut(true)
      this.time.getAnimations().forEach((a) => a.cancel())
      this.time.style.transform = 'scaleX(0)'
      const answer = m.answer === LIMIT ? '5 or more' : m.answer
      this.status.textContent = m.outcome === 'exact' ? `+3. It was ${answer}.`
        : m.outcome === 'hu' ? `+2. It was ${answer}.`
        : m.outcome ? `No Kong. It was ${answer}.`
        : `Missed. It was ${answer}.`
      return
    }
    const left = m.ms - m.elapsed
    const open = m.turn >= 0 && left > 0
    this.at = { hand: m.hand, turn: m.turn }
    this.startedAt = performance.now() - m.elapsed
    this.until = open ? this.startedAt + m.ms : 0
    this.count.textContent = `Hand ${m.hand + 1} of ${m.of}`
    this.status.textContent = m.turn < 0 ? 'Read the hand on the TV' : 'Doubles for Hu, Kong, or wait'
    this.pad.choose(m.call)
    this.pad.shut(!open)
    this.time.getAnimations().forEach((a) => a.cancel())
    if (m.turn >= 0)
      this.time.animate([{ transform: `scaleX(${Math.max(0, left / m.ms)})` }, { transform: 'scaleX(0)' }], { duration: Math.max(0, left), fill: 'forwards' })
    else this.time.style.transform = 'scaleX(0)'
    if (open) this.timer = window.setTimeout(() => this.pad.shut(true), left)
  }

  private tap(call: Call): boolean {
    const now = performance.now()
    if (now >= this.until || now - this.startedAt < TOO_SOON_MS) return false
    this.host.send({ t: 'hu-call', hand: this.at.hand, turn: this.at.turn, call })
    this.host.sound.tone(520, 340, 0.09, 0.25, 'triangle')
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

    const pad = new Pad((call) => {
      const x = d.turns[turn]
      outcome = judge(x, call)
      this.host.sound.tone(520, 340, 0.09, 0.25, 'triangle')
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
      pad.choose()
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
      pad.choose()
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
  const last = d.turns[d.turns.length - 1]
  const win = 'tile' in last ? last.tile : -1
  const groups = d.worth.groups.map((g) => [...g])
  const short = groups.findLast((g) => g.includes(win))!
  short.splice(short.indexOf(win), 1)
  return [...groups.filter((g) => g !== short), short]
}
