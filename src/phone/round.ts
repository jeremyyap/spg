import { el } from '../shared/dom'
import type { Synth } from '../shared/synth'

/** What a game gets from the phone's page. `M` is what this game sends to the TV. */
export interface PhoneScreen<M> {
  show(name: string, ...children: (Node | string)[]): void
  send(m: M): void
  sound: Synth
}

/** Presses this soon after a new turn were meant for the last one. */
export const TOO_SOON_MS = 200

/** One button. `props` can give it a class or a style of its own. */
export interface PadButton<T> { value: T; text: string; props?: Record<string, string> }

/**
 * Big buttons that share the space left on the phone. A pad takes one press until
 * it is cleared, or with `many`, one press on each button.
 *
 * `look` is a class name for the game's own CSS. There, `.picked` is a button that has
 * been pressed, `.full` is a pad that takes no more presses, and `.shut` one that is closed.
 */
export class ButtonPad<T extends string | number> {
  readonly root: HTMLElement
  private readonly buttons = new Map<T, HTMLElement>()

  /** `onPress` says whether the press counts. */
  constructor(look: string, buttons: readonly PadButton<T>[], sound: Synth, onPress: (value: T) => boolean, private readonly many = false) {
    this.root = el('div', { class: `pad ${look}` })
    for (const { value, text, props } of buttons) {
      const b = el('button', props, text)
      // Not 'click', which waits for the finger to lift.
      b.addEventListener('pointerdown', () => {
        const { classList } = this.root
        if (classList.contains('shut') || classList.contains('full') || b.classList.contains('picked') || !onPress(value)) return
        sound.tone(520, 340, 0.09, 0.25, 'triangle')
        b.classList.add('picked')
        classList.toggle('full', !many)
      })
      this.buttons.set(value, b)
      this.root.append(b)
    }
  }

  /** Marks exactly these buttons as pressed, or clears the pad. */
  pick(...values: T[]) {
    this.root.classList.toggle('full', !this.many && values.length > 0)
    this.buttons.forEach((b, v) => b.classList.toggle('picked', values.includes(v)))
  }

  shut(on: boolean) {
    this.root.classList.toggle('shut', on)
  }
}

/**
 * The phone's screen for a game of short turns, where everyone looks at the TV and
 * presses in time: the name of the game, which turn it is, a bar that runs down and a
 * pad. The pad opens and closes with each turn.
 *
 * The TV says how long ago a turn began, so a phone that comes back halfway only has
 * to be told about it again.
 */
export class TimedRound {
  private startedAt = 0
  private until = 0
  private timer = 0
  private readonly count = el('span')
  private readonly time = el('i', { style: 'transform: scaleX(0)' })
  private readonly content: Node[]

  constructor(
    private readonly host: Pick<PhoneScreen<never>, 'show'>,
    /** The name of the screen, for the game's own CSS. */
    private readonly screen: string,
    title: string,
    private readonly pad: Pick<ButtonPad<never>, 'root' | 'shut'>,
    /** What goes above and below the pad. */
    { above = [], below = [] }: { above?: Node[]; below?: Node[] } = {},
  ) {
    this.content = [
      el('div', { class: 'round-top' }, el('p', {}, el('b', {}, title), this.count), el('div', {}, this.time)),
      ...above, pad.root, ...below,
    ]
  }

  /** A turn of `ms` began `elapsed` ms ago. */
  open(count: string, { elapsed, ms }: { elapsed: number; ms: number }) {
    this.close(count)
    const left = ms - elapsed
    if (left <= 0) return
    this.startedAt = performance.now() - elapsed
    this.until = this.startedAt + ms
    this.time.animate([{ transform: `scaleX(${left / ms})` }, { transform: 'scaleX(0)' }], { duration: left, fill: 'forwards' })
    this.pad.shut(false)
    this.timer = window.setTimeout(() => this.pad.shut(true), left)
  }

  /** Shows the screen with nothing to press, between turns. */
  close(count?: string) {
    this.stop()
    this.time.getAnimations().forEach((a) => a.cancel())
    if (count !== undefined) this.count.textContent = count
    if (!this.pad.root.isConnected || document.body.dataset.screen !== this.screen) this.host.show(this.screen, ...this.content)
  }

  /** For when something else takes over the phone. */
  stop() {
    window.clearTimeout(this.timer)
    this.until = 0
    this.pad.shut(true)
  }

  /** How long after the start of the turn it is now, if a press counts at this moment. */
  pressedAt(): number | undefined {
    const now = performance.now()
    const ms = now - this.startedAt
    return now >= this.until || ms < TOO_SOON_MS ? undefined : ms
  }
}
