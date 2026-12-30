/** A picture from the inside of an `<svg>`, with a dark outline. Only for text that is part of the game, never for what someone typed. */
export const svg = (body: string, box = '0 0 100 100') => {
  const holder = document.createElement('div')
  holder.innerHTML = `<svg viewBox="${box}" aria-hidden="true" stroke="#1c1a1f" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">${body}</svg>`
  return holder.firstElementChild as SVGElement
}
