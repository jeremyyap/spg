import './players.css'
import { avatarCanvas, drawAvatar, type Look } from '../shared/avatar'
import { el } from '../shared/dom'
import type { Seat } from './minigame'

/** A small avatar with an edge in the player's colour. Its size comes from the CSS, with `--face`. */
export function face(look: Look): HTMLElement {
  // Sharp enough for the largest one on a 4K TV.
  const c = avatarCanvas(256)
  drawAvatar(c, look)
  c.className = 'face'
  c.style.borderColor = look.color
  return c
}

/** Up from behind the card, a little too far, and back down onto its edge. */
const JUMP = [{ translate: '0 105%', easing: 'ease-out' }, { translate: '0 -28%', offset: 0.55, easing: 'ease-in-out' }, { translate: '0 0' }]

/**
 * A row of cards along the bottom of the TV, one for each player, for games where
 * everyone looks at the same thing. A card has the player's name, and above it
 * their avatar and a score or whatever else the game puts there. Things can jump up from behind it.
 *
 * Add `root` to the game's own screen. A game that wants its cards to look different
 * passes a class name, and changes them in its own CSS as `.players.that-name`.
 */
export class PlayerCards {
  readonly root: HTMLElement
  private readonly cards: { body: HTMLElement; pop: HTMLElement }[]

  constructor(seats: readonly Seat[], look = '') {
    this.root = el('ul', { class: `players ${look}`.trim() })
    this.cards = seats.map((s) => {
      const body = el('div', { class: 'body' })
      const pop = el('div', { class: 'riser' })
      this.root.append(el('li', { style: `--c:${s.color}` }, pop, face(s), body, el('span', { class: 'who' }, s.name)))
      return { body, pop }
    })
  }

  /** Puts a number above the name of player `i`. */
  score(i: number, score: number) {
    this.fill(i, el('b', { class: 'score' }, String(score)))
  }

  /** Puts anything else there instead, or nothing. */
  fill(i: number, ...content: Node[]) {
    this.cards[i].body.replaceChildren(...content)
  }

  /** A few words that jump up, such as "+3". The same words again stay where they are, and no words take them away. */
  label(i: number, text = '', kind: 'right' | 'wrong' = 'right') {
    if (this.cards[i].pop.textContent === text) return
    if (text) this.pop(i, el('span', { class: `tag ${kind}` }, text))
    else this.pop(i)
  }

  /** Anything else that jumps up, or nothing. Without `jump` it is there at once. */
  pop(i: number, content?: Node, jump = true) {
    const { pop } = this.cards[i]
    pop.replaceChildren(...(content ? [content] : []))
    if (content && jump) pop.animate(JUMP, { duration: 340 })
  }
}
