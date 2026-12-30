import { el } from '../shared/dom'
import type { Seat } from './minigame'
import { face } from './players'
import type { SplitScene } from './split'

/**
 * What goes over a `SplitScene`: a frame around every player's part of the TV, with
 * their avatar, name and score in a corner.
 *
 * A game puts its own things in the frames with `add`, and places them from the
 * corners in its own CSS. `--c` and `--ink` are the player's colours, and `--w` is
 * the width of their part.
 */
export class PlayerLabels {
  readonly root = el('div', { class: 'labels' })
  private readonly labels: { root: HTMLElement; name: HTMLElement; score: HTMLElement }[]

  constructor(seats: readonly Seat[]) {
    this.labels = seats.map((s) => {
      const score = el('b')
      const name = el('div', { class: 'name' }, face(s), el('span', {}, s.name), score)
      const root = el('div', { class: 'label', style: `--c:${s.color};--ink:${s.ink}` }, name)
      this.root.append(root)
      return { root, name, score }
    })
  }

  /** Puts something of the game's own in player `i`'s frame. */
  add(i: number, ...content: Node[]) {
    this.labels[i].root.append(...content)
  }

  /** Shows a score next to the name, and returns it for a game that wants to make it jump. */
  score(i: number, score: number): HTMLElement {
    const b = this.labels[i].score
    b.textContent = String(score)
    return b
  }

  /** How tall the names are, in CSS pixels, for a scene that keeps clear of them. */
  get nameHeight() {
    return this.labels[0].name.offsetHeight
  }

  /**
   * Divides the screen between these two heights, and keeps the frames where the
   * scene has the places. Call it every frame.
   */
  fit(scene: Pick<SplitScene<never>, 'setArea' | 'rect'>, top: number, bottom: number) {
    scene.setArea({ x: 0, y: top, w: innerWidth, h: bottom - top })
    this.labels.forEach(({ root }, i) => {
      const r = scene.rect(i)
      root.style.transform = `translate(${r.x}px, ${r.y}px)`
      root.style.width = `${r.w}px`
      root.style.height = `${r.h}px`
      root.style.setProperty('--w', `${r.w}px`)
    })
  }

  /** Puts the name in the bottom corner instead of the top one. */
  lower(i: number, on: boolean) {
    this.labels[i].root.classList.toggle('lower', on)
  }
}
