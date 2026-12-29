import { el } from '../../shared/dom'
import type { PaintPhoneMsg, PaintTvMsg, TvMsg } from '../../shared/protocol'
import { ordinal } from '../../shared/ranking'
import type { Synth } from '../../shared/synth'
import { isLine, LINE_COLORS, LINES, type Line } from './lines'
import { exact, EXAMPLE, points, TOO_SOON_MS } from './rules'
import { codes, mark, paintSign, sign, worth } from './sign'

export interface PhoneScreen {
  show(name: string, ...children: (Node | string)[]): void
  send(m: PaintPhoneMsg): void
  sound: Synth
}

/** How long the practice sign stays painted after the last tap. */
const DRY_MS = 1800

/** Six buttons, one for each line. Each can be tapped once, until they are cleared. */
class Pad {
  readonly root = el('div', { class: 'lines-pad' })
  private readonly buttons = new Map<Line, HTMLElement>()

  constructor(onTap: (line: Line) => boolean) {
    for (const line of LINES) {
      const { color, ink } = LINE_COLORS[line]
      const b = el('button', { style: `--line:${color};--on-line:${ink}` }, line)
      b.addEventListener('pointerdown', () => {
        if (!b.classList.contains('tapped') && onTap(line)) b.classList.add('tapped')
      })
      this.buttons.set(line, b)
      this.root.append(b)
    }
  }

  set(tapped: readonly Line[]) {
    this.buttons.forEach((b, line) => b.classList.toggle('tapped', tapped.includes(line)))
  }
}

/** Paint the Stop on the phone. It never shows the station, so that everyone looks at the TV. */
export class PaintPhone {
  private stopNumber = -1
  private startedAt = 0
  private until = 0
  private timer = 0
  private readonly count = el('span')
  private readonly time = el('i')
  private readonly pad = new Pad((line) => this.tap(line))
  private readonly screen = [
    el('div', { class: 'top' }, el('p', {}, el('b', {}, 'Paint the Stop'), this.count), el('div', {}, this.time)),
    this.pad.root,
    el('p', { class: 'small' }, 'Eyes on the TV. Paint doesn’t come off.'),
  ]

  constructor(private readonly host: PhoneScreen) {}

  stop() {
    window.clearTimeout(this.timer)
    this.until = 0
    this.pad.root.classList.add('shut')
  }

  on(m: PaintTvMsg) {
    this.stop()
    const now = performance.now()
    const left = m.ms - m.elapsed
    this.stopNumber = m.stop
    this.startedAt = now - m.elapsed
    this.until = this.startedAt + m.ms
    this.count.textContent = `${m.stop + 1} of ${m.of}`
    this.pad.set(m.painted)
    this.time.getAnimations().forEach((a) => a.cancel())
    this.time.animate([{ transform: `scaleX(${Math.max(0, left / m.ms)})` }, { transform: 'scaleX(0)' }], { duration: Math.max(0, left), fill: 'forwards' })
    if (left > 0) {
      this.pad.root.classList.remove('shut')
      this.timer = window.setTimeout(() => this.pad.root.classList.add('shut'), left)
    }
    if (!this.pad.root.isConnected || document.body.dataset.screen !== 'lines') this.host.show('lines', ...this.screen)
  }

  private tap(line: Line): boolean {
    const now = performance.now()
    const ms = now - this.startedAt
    if (now >= this.until || ms < TOO_SOON_MS) return false
    this.host.send({ t: 'pt-tap', stop: this.stopNumber, line, ms: Math.round(ms) })
    this.host.sound.tone(520, 340, 0.09, 0.25, 'triangle')
    return true
  }

  /** The buttons with a sign to try them on. The paint dries up, ready for another go. */
  practise(): HTMLElement {
    let tapped: Line[] = []
    let timer = 0
    const board = sign(EXAMPLE.name)
    const pad = new Pad((line) => {
      tapped.push(line)
      paintSign(board, tapped)
      this.host.sound.tone(520, 340, 0.09, 0.25, 'triangle')
      window.clearTimeout(timer)
      timer = window.setTimeout(() => {
        tapped = []
        paintSign(board, tapped)
        pad.set(tapped)
      }, DRY_MS)
      return true
    })
    return el('div', { class: 'try-paint' }, board, pad.root)
  }

  /** The result, with everything this player painted. `extra` goes below the button for the TV. */
  results(m: Extract<TvMsg, { t: 'final' }>, ...extra: Node[]) {
    const before = document.querySelector('.mine')?.scrollTop ?? 0
    const rows = (m.stops ?? []).map(([name, list, tapped]) => {
      const lines = tapped.split(' ').filter(isLine)
      const station = { name, codes: list.split(' ') }
      const right = exact(station, lines)
      return el('li', right ? {} : { class: 'missed' }, sign(name, lines), codes(station.codes), ...(right ? [] : [mark(false)]), worth(points(station, lines)))
    })
    const list = el('ol', { class: 'mine' }, ...rows)
    const button = el('button', { class: 'main show-tv' }, m.shown ? 'Hide from TV' : 'Show on TV')
    button.addEventListener('click', () => this.host.send({ t: 'pt-show', on: !m.shown }))
    this.host.show('stops',
      el('div', { class: 'placed' },
        el('p', { class: 'big' }, ordinal(m.rank)),
        el('p', {}, el('b', {}, `${m.score} ${m.score === 1 ? 'point' : 'points'}`), el('br'), `+${m.points} party ${m.points === 1 ? 'point' : 'points'}`)),
      list, el('div', { class: 'after' }, button, ...extra))
    list.scrollTop = before
  }
}
