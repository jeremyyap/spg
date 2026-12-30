import { el } from '../shared/dom'

/**
 * A few words that jump up and go away again, such as "Perfect! +3". Add `root` to
 * the game's own screen. `look` is a class name for the game's own CSS, which says
 * where it goes and gives each kind its colours.
 */
export class PopUp {
  readonly root: HTMLElement

  /** It stays for `ms`, and drifts away by `drift` of its own height, down or, below 0, up. */
  constructor(private readonly look: string, private readonly ms = 1300, private readonly drift = 0) {
    this.root = el('div', { class: look })
  }

  /** Takes it away early, when something else needs the space. */
  hide() {
    this.root.getAnimations().forEach((a) => a.cancel())
    this.root.textContent = ''
  }

  show(text: string, kind: string) {
    this.root.textContent = text
    this.root.className = `${this.look} ${kind}`
    this.root.getAnimations().forEach((a) => a.cancel())
    this.root.animate([
      { transform: 'scale(.6)', opacity: 0 },
      { transform: 'scale(1.08)', opacity: 1, offset: 0.12 },
      { transform: 'none', opacity: 1, offset: 0.8 },
      { transform: `translateY(${this.drift * 100}%)`, opacity: 0 },
    ], { duration: this.ms, fill: 'forwards' })
  }
}
