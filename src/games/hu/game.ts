import { el } from '../../shared/dom'
import { PLAY_SECONDS } from '../../shared/format'
import type { HuTvMsg, PhoneMsg } from '../../shared/protocol'
import type { Minigame, Result, Review, Seat } from '../../tv/minigame'
import type { Sound } from '../../tv/sound'
import type { TutorialInfo } from '../../tv/tutorial'
import { tile } from './art'
import { LIMIT, type Worth } from './doubles'
import {
  botCalls, button, type Call, type Deal, dealGame, finished, HANDS, isCall, isWrong, type Outcome, outcomes, POINTS, READ_MS, result, REVEAL_MS, TURN_MS,
} from './rules'
import type { HuScene } from './scene'

/** A call made in time can arrive this long after its tile has gone. */
const GRACE_MS = 600

interface Part {
  hand: number
  kind: 'read' | 'turn' | 'reveal'
  /** For a turn, which one. */
  turn: number
  at: number
  ms: number
}

/** The whole minute, planned before it starts. */
export function timeline(deals: readonly Deal[]): Part[] {
  const parts: Part[] = []
  let at = 0
  const add = (hand: number, kind: Part['kind'], turn: number, ms: number) => {
    parts.push({ hand, kind, turn, at, ms })
    at += ms
  }
  deals.forEach((d, h) => {
    add(h, 'read', -1, READ_MS)
    d.turns.forEach((_, t) => add(h, 'turn', t, TURN_MS))
    add(h, 'reveal', d.turns.length, REVEAL_MS)
  })
  return parts
}

export const labelOf = (o: Outcome) =>
  ({ 'hu': '+2', 'exact': '+3', 'kong': 'Kong +2', 'wait': '+2', 'false-hu': 'False Hu', 'no-tai': 'No tai!', 'false-kong': 'Not a Kong' })[o]
export const answerText = (w: Worth) => (button(w) === LIMIT ? '5+' : String(button(w)))

/** Six hands, the same for everyone. Everyone presses how many doubles the winning tile makes, when it lands. */
export class Hu implements Minigame {
  private readonly deals = dealGame()
  private readonly parts = timeline(this.deals)
  /** For each seat and hand, what it pressed on each turn. */
  private readonly calls: (Call | undefined)[][][]
  private readonly since = performance.now()
  private now = -1
  private beeped = 0
  private done = false

  private readonly clock = el('b', { class: 'clock' })
  private readonly count = el('p', { class: 'count' })
  private readonly time = el('i')
  /** Seconds until the first tile, where it is going to land. */
  private readonly reading = el('b', { class: 'reading' })
  private readonly answer = el('div', { class: 'answer' })
  private readonly cards: { root: HTMLElement; score: HTMLElement; note: HTMLElement }[]
  private readonly hud: HTMLElement

  constructor(
    private readonly seats: Seat[], private readonly scene: HuScene, private readonly sound: Sound, root: HTMLElement,
    private readonly send: (id: string, m: HuTvMsg) => void,
    private readonly onDone: (results: Result[], review: Review) => void,
  ) {
    this.calls = seats.map((s) => this.deals.map((d) => (s.bot ? botCalls(d) : d.turns.map(() => undefined))))
    this.cards = seats.map((s) => {
      const score = el('b', {}, '0')
      const note = el('span', { class: 'note' })
      return { root: el('li', { style: `--c:${s.color}` }, note, score, el('span', {}, s.name)), score, note }
    })
    this.hud = el('div', { class: 'hud hu' },
      el('header', { class: 'bar' }, el('b', { class: 'phase' }, 'Hu!'), this.clock),
      this.count, el('div', { class: 'left' }, this.time), this.reading, this.answer,
      el('ul', { class: 'callers' }, ...this.cards.map((c) => c.root)))
    root.append(this.hud)
    sound.gong()
    this.update()
  }

  onPhone(id: string, m: PhoneMsg) {
    if (m.t !== 'hu-call' || this.done || !isCall(m.call)) return
    const i = this.seats.findIndex((s) => s.id === id)
    const n = this.parts.findIndex((p) => p.kind === 'turn' && p.hand === m.hand && p.turn === m.turn)
    if (i < 0 || n < 0 || n > this.now) return
    const part = this.parts[n]
    if (performance.now() - this.since > part.at + part.ms + GRACE_MS) return
    const calls = this.calls[i][m.hand]
    if (calls[m.turn]) return
    calls[m.turn] = m.call
    // Nobody finds out who pressed until the tile's time is up.
    if (n < this.now) this.settle(i, part)
  }

  resume(id: string) {
    const i = this.seats.findIndex((s) => s.id === id)
    if (i >= 0 && !this.done) this.tell(i)
  }

  private tell(i: number) {
    const part = this.parts[this.now]
    const { hand, kind, turn, at, ms } = part
    const calls = this.calls[i][hand]
    if (kind === 'reveal') {
      const last = outcomes(this.deals[hand], calls)[turn - 1]
      return this.send(this.seats[i].id, { t: 'hu-end', hand, answer: button(this.deals[hand].worth), ...(last && { outcome: last }) })
    }
    this.send(this.seats[i].id, {
      t: 'hu-turn', hand, of: HANDS, turn, elapsed: Math.round(performance.now() - this.since - at), ms,
      ...(calls[turn] && { call: calls[turn] }),
    })
  }

  update() {
    if (this.done) return
    const t = performance.now() - this.since
    if (t >= PLAY_SECONDS * 1000) return this.finish()
    while (this.now + 1 < this.parts.length && this.parts[this.now + 1].at <= t) this.enter(this.now + 1)
    const part = this.parts[this.now]
    this.time.style.transform = `scaleX(${Math.max(0, 1 - (t - part.at) / part.ms)})`
    if (part.kind === 'read') this.reading.textContent = String(Math.ceil((part.at + part.ms - t) / 1000))
    const n = Math.ceil(PLAY_SECONDS - t / 1000)
    this.clock.textContent = String(n)
    if (n !== this.beeped && n <= 5) this.sound.tick()
    this.beeped = n
  }

  private enter(n: number) {
    const before = this.parts[n - 1]
    this.now = n
    const { hand, kind, turn } = this.parts[n]
    this.hud.dataset.part = kind
    const d = this.deals[hand]
    if (kind === 'read') {
      this.scene.deal(d.hand, d.animals)
      this.count.textContent = `Hand ${hand + 1} of ${HANDS}`
      this.answer.replaceChildren()
      this.cards.forEach((c) => this.note(c.note))
      this.sound.shuffle()
    } else if (kind === 'turn') {
      const x = d.turns[turn]
      const last = d.turns[turn - 1]
      this.scene.passOn(!!last && 'tile' in last && last.kong)
      this.scene.land('animal' in x ? x.animal : x.tile)
      this.sound.clack()
    } else {
      this.scene.reveal(finished(d))
      this.showAnswer(d.worth)
    }
    if (before?.kind === 'turn') this.seats.forEach((_, i) => this.settle(i, before))
    if (kind === 'reveal') {
      const best = this.seats.findIndex((_, i) => {
        const o = outcomes(d, this.calls[i][hand])[turn - 1]
        return o && !isWrong(o)
      })
      if (d.worth.special) this.sound.sparkle()
      // Two people being right shouldn't be louder than one.
      if (best >= 0) this.sound.perfect(best)
      else this.sound.drum()
    }
    this.seats.forEach((s, i) => s.bot || this.tell(i))
  }

  /** Shows what a player's call on a turn that is over came to. */
  private settle(i: number, { hand, turn }: Part) {
    const o = outcomes(this.deals[hand], this.calls[i][hand])[turn]
    const card = this.cards[i]
    // By now this may already be the next hand.
    card.score.textContent = String(this.scoreSoFar(i))
    if (hand !== this.parts[this.now].hand) return
    if (!o) return this.note(card.note)
    this.note(card.note, labelOf(o), isWrong(o) ? 'wrong' : 'right')
  }

  /** Only what everyone can already see. */
  private scoreSoFar(i: number) {
    let sum = 0
    const part = this.parts[this.now]
    this.deals.forEach((d, h) => outcomes(d, this.calls[i][h]).forEach((o, t) => {
      if (o && (h < part.hand || (h === part.hand && t < part.turn))) sum += POINTS[o]
    }))
    return sum
  }

  private note(note: HTMLElement, text = '', kind = '') {
    if (note.textContent === text) return
    note.textContent = text
    note.className = `note ${kind}`
    if (text) note.animate([{ translate: '0 105%', easing: 'ease-out' }, { translate: '0 -22%', offset: 0.55, easing: 'ease-in-out' }, { translate: '0 0' }], { duration: 300 })
  }

  private showAnswer(w: Worth) {
    const sum = el('p', {}, ...w.parts.map(([name, d]) => el('span', {}, name, el('b', {}, String(d)))))
    this.answer.replaceChildren(
      el('b', { class: 'total' }, answerText(w)),
      el('div', {}, el('h2', {}, w.special ? `${w.special}!` : 'Hu!'), ...(w.parts.length ? [sum] : [])))
    this.answer.animate([{ transform: 'translateX(-50%) scale(.85)', opacity: 0 }, { transform: 'translateX(-50%)', opacity: 1 }], { duration: 180, easing: 'ease-out' })
  }

  private finish() {
    this.done = true
    this.sound.gong()
    this.onDone(this.calls.map((c) => result(this.deals, c)), { empty: () => recap(this.deals) })
  }

  destroy() {
    this.hud.remove()
  }
}

/** Every hand of the game, next to the ranking: what it was worth, the tiles that came, and how it ended up. */
export const recap = (deals: Deal[]) => el('section', { class: 'recap' },
  el('header', {}, el('h2', {}, 'How each hand won'), el('span', {}, 'Tiles drawn')),
  el('ol', {}, ...deals.map((d) => {
    const { groups, win } = finished(d)
    const drawn = d.turns.map((t, i) => {
      if ('animal' in t) return tile(t.animal)
      if (i === d.turns.length - 1) return tile(t.tile, 'won')
      const note = t.kong ? 'Kong' : t.worth ? 'No tai' : ''
      return note ? el('span', {}, tile(t.tile), note) : tile(t.tile)
    })
    return el('li', {},
      el('div', { class: 'why' },
        ...(d.worth.special ? [el('b', {}, d.worth.special)] : d.worth.parts.map(([name, n]) => el('span', {}, name, el('b', {}, String(n))))),
        ...(d.animals.length ? [el('div', { class: 'group' }, ...d.animals.map((a) => tile(a)))] : []),
        el('div', { class: 'drawn' }, ...drawn)),
      el('div', { class: 'tiles' }, ...groups.map((g, i) => el('div', { class: 'group' }, ...g.map((t, n) => tile(t, i === win.group && n === win.at ? 'won' : ''))))),
      el('b', { class: 'total' }, answerText(d.worth)))
  })))

const group = (tiles: number[], ...extra: string[]) => el('div', { class: 'group' }, ...tiles.map((t) => tile(t)), ...extra.map((c) => el('i', { class: c }, '?')))

export function huTutorial(): TutorialInfo {
  const list: [string, string][] = [
    ['Dragon set', '1 each'], ['Animal', '1 each'], ['All triplets', '2'], ['One suit and honours', '2'], ['One suit only', '4'], ['Ping hu: all runs', '4'],
  ]
  return {
    title: 'Hu!',
    goal: 'When the winning tile lands, press how many doubles the hand is worth.',
    steps: [
      {
        title: 'Read it',
        text: 'Four sets of three and a pair win. This one needs a 3 or a 6.',
        art: el('div', { class: 'example-hand' }, group([0, 1, 2]), group([13, 13, 13]), group([31, 31, 31]), group([24, 24]), group([21, 22], 'missing')),
      },
      {
        title: 'Hu!',
        text: 'No doubles, no Hu. With an animal, ping hu is only 1.',
        art: el('dl', { class: 'worths' }, ...list.flatMap(([k, v]) => [el('dt', {}, k), el('dd', {}, v)])),
      },
      {
        title: 'Kong!',
        text: 'For a fourth of a kind that doesn’t win. Neither? Wait, for 2 points.',
        art: el('div', { class: 'example-hand' }, group([13, 13, 13]), group([13])),
      },
    ],
  }
}
