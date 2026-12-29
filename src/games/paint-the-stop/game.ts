import { el } from '../../shared/dom'
import { PLAY_SECONDS } from '../../shared/format'
import type { PaintTvMsg, PaintedStop, PhoneMsg } from '../../shared/protocol'
import type { Minigame, Result, Review, Seat } from '../../tv/minigame'
import type { Sound } from '../../tv/sound'
import type { TutorialInfo } from '../../tv/tutorial'
import { isLine, LINE_COLORS, LINES, type Line } from './lines'
import { botTaps, drawStops, EXAMPLE, PAINT_MS, PER_GROUP, points, result, REVEAL_MS, STOPS, type Tap } from './rules'
import { codes, paintSign, sign, worth } from './sign'
import { linesOf, type Station } from './stations'

/** Stops from earlier games on this page, so that playing again brings new ones. */
const used = new Set<string>()

const painted = (taps: Tap[]): Line[] => taps.map((t) => t.line)

/** Fifteen stops, four seconds each. Everyone paints the same one at the same time. */
export class PaintTheStop implements Minigame {
  private readonly stops = drawStops(used)
  /** For each seat, what it did at each stop. */
  private readonly taps: Tap[][][]
  private readonly since = performance.now()
  private stop = -1
  private revealed = false
  private beeped = 0
  private done = false

  private readonly clock = el('b', { class: 'clock' })
  private readonly count = el('p', { class: 'count' })
  private readonly time = el('i')
  private readonly main = el('section', { class: 'paint' })
  private readonly cards: HTMLElement[]
  private readonly hud: HTMLElement
  private sign = sign('')

  constructor(
    private readonly seats: Seat[], private readonly sound: Sound, root: HTMLElement,
    private readonly send: (id: string, m: PaintTvMsg) => void,
    private readonly onDone: (results: Result[], review: Review) => void,
  ) {
    this.taps = seats.map(() => this.stops.map(() => []))
    this.cards = seats.map(() => el('li'))
    this.hud = el('div', { class: 'hud' },
      el('header', { class: 'bar' }, el('b', { class: 'phase' }, 'Paint the Stop'), this.clock),
      this.main, el('ul', { class: 'painters' }, ...this.cards))
    root.append(this.hud)
    sound.gong()
    this.update()
  }

  onPhone(id: string, m: PhoneMsg) {
    if (m.t !== 'pt-tap') return
    // A tap in time can arrive just after the answer is up, but not after the next stop.
    const i = this.seats.findIndex((s) => s.id === id)
    if (i < 0 || this.done || m.stop !== this.stop || !isLine(m.line) || !Number.isFinite(m.ms) || m.ms > PAINT_MS) return
    const taps = this.taps[i][this.stop]
    if (taps.some((t) => t.line === m.line)) return
    taps.push({ line: m.line, ms: Math.max(0, m.ms) })
    if (this.revealed) this.fillCard(i)
  }

  resume(id: string) {
    const i = this.seats.findIndex((s) => s.id === id)
    if (i >= 0 && !this.done) this.tell(i)
  }

  private tell(i: number) {
    const elapsed = performance.now() - this.since - this.stop * (PAINT_MS + REVEAL_MS)
    this.send(this.seats[i].id, {
      t: 'pt-stop', stop: this.stop, of: STOPS, elapsed: Math.round(elapsed), ms: PAINT_MS, painted: painted(this.taps[i][this.stop]),
    })
  }

  update() {
    if (this.done) return
    const t = performance.now() - this.since
    const stop = Math.floor(t / (PAINT_MS + REVEAL_MS))
    if (stop >= STOPS) return this.finish()
    if (stop !== this.stop) this.show(stop)
    const at = t - stop * (PAINT_MS + REVEAL_MS)
    this.time.style.transform = `scaleX(${Math.max(0, 1 - at / PAINT_MS)})`
    if (at >= PAINT_MS && !this.revealed) this.reveal()
    const n = Math.ceil(PLAY_SECONDS - t / 1000)
    this.clock.textContent = String(n)
    if (n !== this.beeped && n <= 5) this.sound.tick()
    this.beeped = n
  }

  private show(stop: number) {
    this.stop = stop
    this.revealed = false
    const { name } = this.stops[stop]
    this.sign = sign(name)
    this.count.textContent = `Station ${stop + 1} of ${STOPS}`
    this.main.replaceChildren(this.count, this.sign, el('div', { class: 'left' }, this.time))
    this.sign.animate([{ transform: 'translateX(12%)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 180, easing: 'ease-out' })
    this.cards.forEach((c, i) => c.replaceChildren(el('span', {}, this.seats[i].name)))
    this.sound.prompt()
    this.seats.forEach((s, i) => {
      if (s.bot) this.taps[i][stop] = botTaps(this.stops[stop], Math.floor(stop / PER_GROUP))
      else this.tell(i)
    })
  }

  private reveal() {
    this.revealed = true
    const s = this.stops[this.stop]
    paintSign(this.sign, linesOf(s))
    this.sign.animate([{ transform: 'scale(1.04)' }, { transform: 'none' }], { duration: 220, easing: 'ease-out' })
    this.main.replaceChildren(this.count, this.sign, codes(s.codes))
    this.seats.forEach((_, i) => this.fillCard(i))
    this.sound.slap(0)
    // Two people being right shouldn't be louder than one.
    const best = this.seats.findIndex((_, i) => points(s, painted(this.taps[i][this.stop])) > s.codes.length)
    if (best >= 0) this.sound.perfect(best)
  }

  private fillCard(i: number) {
    const lines = painted(this.taps[i][this.stop])
    this.cards[i].replaceChildren(sign('', lines), worth(points(this.stops[this.stop], lines)), el('span', {}, this.seats[i].name))
  }

  private finish() {
    this.done = true
    this.sound.gong()
    const { stops, taps, seats } = this
    const results = taps.map((t) => result(stops, t))
    this.onDone(results, {
      stops: (i) => stops.map((s, n): PaintedStop => [s.name, s.codes.join(' '), painted(taps[i][n]).join(' ')]),
      panel: (i) => panel(seats[i].name, results[i].score, stops, taps[i]),
      empty: (winner) => el('section', { class: 'beside empty' },
        sign(seats[winner].name, LINES),
        ...(seats.some((s) => !s.bot) ? [el('p', {}, 'Tap “Show on TV” on your phone to put your stations here.')] : [])),
    })
  }

  destroy() {
    this.hud.remove()
  }
}

/** Everything one player painted, next to the ranking. */
const panel = (name: string, score: number, stops: Station[], taps: Tap[][]) =>
  el('section', { class: 'beside' },
    el('header', {}, el('span', {}, `${name}’s stations`), el('span', {}, `${score} ${score === 1 ? 'point' : 'points'}`)),
    el('ol', {}, ...stops.map((s, n) => {
      const lines = painted(taps[n])
      return el('li', {}, sign(s.name, lines), el('div', {}, codes(s.codes), worth(points(s, lines))))
    })))

export function paintTutorial(): TutorialInfo {
  const right = linesOf(EXAMPLE)
  const sums: Line[][] = [right, right.slice(0, 1), [...right, 'DT']]
  return {
    title: 'Paint the Stop',
    goal: 'Paint each station in the colours of its lines. Most points wins.',
    steps: [
      { title: 'Look up', text: 'The TV shows a station without its colours.', art: el('div', { class: 'example' }, sign(EXAMPLE.name)) },
      {
        title: 'Paint',
        text: 'Tap every line that stops there. Some stations have two or three.',
        art: el('div', { class: 'example' }, el('div', { class: 'lines' }, ...LINES.map((l) =>
          el('i', { style: `background:${LINE_COLORS[l].color};color:${LINE_COLORS[l].ink}` }, l)))),
      },
      {
        title: 'Score',
        text: 'Wrong lines cost a point, and paint doesn’t come off. Exactly right earns one extra.',
        art: el('div', { class: 'example sums' }, ...sums.flatMap((lines) => [sign(EXAMPLE.name, lines), worth(points(EXAMPLE, lines))])),
      },
    ],
  }
}
