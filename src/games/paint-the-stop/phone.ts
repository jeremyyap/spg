import { el } from '../../shared/dom'
import type { Final, PhoneGame, PhoneScreen } from '../../phone/game'
import { ButtonPad, TimedRound } from '../../phone/round'
import { ordinal } from '../../shared/ranking'
import { isLine, LINE_COLORS, LINES, type Line } from './lines'
import type { PaintedStop, PaintPhoneMsg, PaintTvMsg } from './messages'
import { exact, EXAMPLE, points } from './rules'
import { codes, mark, paintSign, sign, worth } from './sign'

/** How long the practice sign stays painted after the last tap. */
const DRY_MS = 1800

/** Six buttons, one for each line. Each can be tapped once, until they are cleared. */
const linesPad = (host: PhoneScreen<PaintPhoneMsg>, onTap: (line: Line) => boolean) =>
  new ButtonPad<Line>('lines-pad', LINES.map((l) => ({ value: l, text: l, props: { style: `--line:${LINE_COLORS[l].color};--on-line:${LINE_COLORS[l].ink}` } })), host.sound, onTap, true)

/** Whose Line Is It on the phone. It never shows the station, so that everyone looks at the TV. */
export class PaintPhone implements PhoneGame {
  private stopNumber = -1
  private readonly pad: ButtonPad<Line>
  private readonly round: TimedRound

  constructor(private readonly host: PhoneScreen) {
    this.pad = linesPad(host, (line) => this.tap(line))
    this.round = new TimedRound(host, 'lines', 'Whose Line Is It', this.pad, { below: [el('p', { class: 'small' }, 'Eyes on the TV. Paint doesn’t come off.')] })
  }

  lobby() {
    return 'Paint MRT stations in the colours of their lines. No shaking needed.'
  }

  stop() {
    this.round.stop()
  }

  on(m: PaintTvMsg) {
    this.stopNumber = m.stop
    this.pad.pick(...m.painted)
    this.round.open(`${m.stop + 1} of ${m.of}`, m)
  }

  private tap(line: Line): boolean {
    const ms = this.round.pressedAt()
    if (ms === undefined) return false
    this.host.send({ t: 'pt-tap', stop: this.stopNumber, line, ms: Math.round(ms) })
    return true
  }

  /** The buttons with a sign to try them on. The paint dries up, ready for another go. */
  practise(): HTMLElement {
    let tapped: Line[] = []
    let timer = 0
    const board = sign(EXAMPLE.name)
    const pad = linesPad(this.host, (line) => {
      tapped.push(line)
      paintSign(board, tapped)
      window.clearTimeout(timer)
      timer = window.setTimeout(() => {
        tapped = []
        paintSign(board, tapped)
        pad.pick(...tapped)
      }, DRY_MS)
      return true
    })
    return el('div', { class: 'try-paint' }, board, pad.root)
  }

  /** The result, with everything this player painted. `extra` goes below the button for the TV. */
  results(m: Final, ...extra: Node[]) {
    const before = document.querySelector('.mine')?.scrollTop ?? 0
    const rows = (m.mine as PaintedStop[]).map(([name, list, tapped]) => {
      const lines = tapped.split(' ').filter(isLine)
      const station = { name, codes: list.split(' ') }
      const right = exact(station, lines)
      return el('li', right ? {} : { class: 'missed' }, sign(name, lines), codes(station.codes), ...(right ? [] : [mark(false)]), worth(points(station, lines)))
    })
    const list = el('ol', { class: 'mine' }, ...rows)
    const button = el('button', { class: 'main show-tv' }, m.shown ? 'Hide from TV' : 'Show on TV')
    button.addEventListener('click', () => this.host.send({ t: 'show-mine', on: !m.shown }))
    this.host.show('stops',
      el('div', { class: 'placed' },
        el('p', { class: 'big' }, ordinal(m.rank)),
        el('p', {}, el('b', {}, `${m.score} ${m.score === 1 ? 'point' : 'points'}`), el('br'), `+${m.points} party ${m.points === 1 ? 'point' : 'points'}`)),
      list, el('div', { class: 'after' }, button, ...extra))
    list.scrollTop = before
  }
}
