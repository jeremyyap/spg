import { el } from '../shared/dom'

/**
 * The phone's side of the tutorial: the game's own practice, and a button to
 * say you're ready. You can keep practising after that.
 */
export class PhoneTutorial {
  private readonly button = el('button', { class: 'main ready' })
  readonly nodes: Node[]

  constructor(
    practice: Node,
    private isReady: boolean,
    onReady: () => void,
    /** For a game whose practice comes first: the button stays away until `allowReady`. */
    held = false,
  ) {
    this.nodes = [practice, this.button]
    this.button.hidden = held && !isReady
    this.button.addEventListener('click', () => {
      if (this.isReady) return
      onReady()
      this.setReady()
    })
    if (isReady) this.setReady()
    else this.button.textContent = 'Ready'
  }

  allowReady() {
    this.button.hidden = false
  }

  setReady() {
    this.isReady = true
    this.button.hidden = false
    this.button.textContent = 'Waiting for the others'
    this.button.classList.add('waiting')
  }
}
