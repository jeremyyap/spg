import { el } from '../shared/dom'

/**
 * The phone's side of the tutorial: the game's own practice, and a button to
 * say you're ready. You can keep practising after that.
 */
export class PhoneTutorial {
  private readonly button = el('button', { class: 'main ready' })
  readonly nodes: Node[]

  constructor(
    practice: HTMLElement,
    private isReady: boolean,
    onReady: () => void,
    /** For a phone held sideways: the button goes with the practice, away from the hands on each end. */
    inside = false,
  ) {
    this.nodes = inside ? [practice] : [practice, this.button]
    if (inside) practice.append(this.button)
    this.button.addEventListener('click', () => {
      if (this.isReady) return
      onReady()
      this.setReady()
    })
    if (isReady) this.setReady()
    else this.button.textContent = 'Ready'
  }

  setReady() {
    this.isReady = true
    this.button.textContent = 'Waiting for the others'
    this.button.classList.add('waiting')
  }
}
