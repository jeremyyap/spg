import './beside.css'
import { el } from '../shared/dom'

/**
 * What one player did, next to the ranking: the `panel` of a `Review`. The space is about
 * 56 hundredths of the screen wide, and it is centred from top to bottom. For the `empty`
 * of a review, use a section with the classes `beside empty`.
 */
export const beside = (title: string, score: number, ...content: Node[]) =>
  el('section', { class: 'beside' },
    el('header', {}, el('span', {}, title), el('span', {}, `${score} ${score === 1 ? 'point' : 'points'}`)), ...content)
