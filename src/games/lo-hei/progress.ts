import type { IngredientId } from './ingredients'
import { ART, svg } from './art'

/** A picture of an ingredient that changes while it is prepared. */
export interface Progress {
  root: SVGElement
  /** How far along it is, from 0 to 1. */
  draw(p: number): void
}

const clamp = (x: number) => Math.min(1, Math.max(0, x))
const ease = (x: number) => 1 - (1 - clamp(x)) ** 3
/** The same scatter every time, from 0 to 1. */
const scatter = (n: number) => Math.abs(Math.sin(n * 127.1 + 3.7) * 43758.5) % 1

let ids = 0

/** The right half of the pomelo's outline, as three curves from the top to the bottom. */
const HALF = [
  [[50, 8], [62, 8], [64, 18], [74, 28]],
  [[74, 28], [86, 40], [92, 50], [90, 64]],
  [[90, 64], [87, 82], [70, 94], [50, 94]],
].flatMap(([a, b, c, d]) => Array.from({ length: 9 }, (_, i) => {
  const t = i / 8
  const at = (k: number) => a[k] * (1 - t) ** 3 + 3 * b[k] * t * (1 - t) ** 2 + 3 * c[k] * t * t * (1 - t) + d[k] * t ** 3
  return [at(0), at(1)]
}))

/** The pomelo's rind opens in six segments, the way you really peel one. */
function peel(): Progress {
  const EDGES = [-1, -0.72, -0.36, 0, 0.36, 0.72, 1]
  const ORDER = [0, 5, 1, 4, 2, 3]
  const FALL = [-98, -70, -42, 42, 70, 98]
  const line = (u: number) => HALF.map(([x, y]) => `${(50 + u * (x - 50)).toFixed(1)} ${y.toFixed(1)}`)
  const petal = (n: number) => `M${line(EDGES[n]).join('L')}L${line(EDGES[n + 1]).reverse().join('L')}z`
  const closed = FALL.map((_, n) => `<path class="closed" d="${petal(n)}" fill="#cddc5b"/>`).join('')
  // Lying open, a segment is a short petal with the white inside facing up.
  const opened = FALL.map(() => `<g class="opened"><path d="M0 0C-19-10-17-40 0-54C17-40 19-10 0 0z" fill="#cddc5b"/><path d="M0-5C-11-13-11-36 0-46C11-36 11-13 0-5z" fill="#fffdf0" stroke="none"/></g>`).join('')
  const root = svg(`<g class="whole">${ART.pomelo}</g><g class="peeled">${opened}
    <ellipse cx="50" cy="56" rx="33" ry="35" fill="#ffe08f"/><path d="M50 22C28 34 26 74 47 90M50 22C72 34 74 74 53 90M50 22V90" fill="none" stroke="#fff6d8" stroke-width="4"/>
    ${closed}<path class="leaf" d="M50 12c4-10 16-12 24-8-4 9-14 13-24 8z" fill="#4fa53d"/></g>`)
  const [whole, peeled, leaf] = ['.whole', '.peeled', '.leaf'].map((q) => root.querySelector(q)!)
  const on = [...root.querySelectorAll('.closed')]
  const off = [...root.querySelectorAll('.opened')]
  const show = (e: Element, yes: boolean) => e.setAttribute('visibility', yes ? 'visible' : 'hidden')
  return {
    root,
    draw(p) {
      show(whole, p <= 0)
      show(peeled, p > 0)
      show(leaf, p > 0 && p < 0.72)
      ORDER.forEach((n, i) => {
        const o = ease(p * ORDER.length - i)
        const open = o > 0.4
        show(on[n], p > 0 && !open)
        show(off[n], open)
        const turn = FALL[n] * o
        on[n].setAttribute('transform', `rotate(${turn * 0.6} 50 92)`)
        off[n].setAttribute('transform', `translate(50 90) rotate(${turn})`)
      })
    },
  }
}

const KNIFE = `<g class="knife" stroke-width="2.5"><path d="M-4-36H4V-7L-1 0H-4z" fill="#dfe6e8"/><rect x="-5" y="-54" width="10" height="19" rx="3" fill="#7a4a24"/></g>`

/** Six chops along the coriander turn it into a heap of small bits. */
function chop(): Progress {
  const id = `chop${ids++}`
  const CUTS = 6
  const STEP = 100 / CUTS
  // The leaves lie on the left, so those bits are darker and there are more of them.
  const bits = Array.from({ length: CUTS }, (_, cut) => Array.from({ length: cut < 3 ? 10 : 5 }, (_, i) => {
    const n = cut * 10 + i
    const x = 50 + (cut * STEP + scatter(n) * STEP - 50) * 0.92
    const tall = cut < 3 ? 60 : 26
    const y = 54 + (((n * 0.618) % 1) - 0.5) * tall
    const size = 4.5 + scatter(n + 90) * 3
    const color = cut < 3 ? (n % 2 ? '#3f9a42' : '#58b356') : '#2f7a33'
    return { cut, x, y, turn: scatter(n + 30) * 180, svg: `<g class="bit"><path d="M${-size} ${-size * 0.4}L${-size * 0.2} ${-size}L${size} ${-size * 0.3}L${size * 0.4} ${size * 0.9}L${-size * 0.7} ${size * 0.7}z" fill="${color}" stroke-width="2"/></g>` }
  })).flat()
  const root = svg(`<defs><clipPath id="${id}"><rect y="-30" width="160" height="160"/></clipPath></defs>
    <g clip-path="url(#${id})"><g class="sprig">${ART.coriander}</g></g>${bits.map((b) => b.svg).join('')}${KNIFE}`)
  const [sprig, clip, knife] = ['.sprig', 'clipPath rect', '.knife'].map((q) => root.querySelector(q)!)
  const pieces = [...root.querySelectorAll('.bit')]
  return {
    root,
    draw(p) {
      const chops = p * CUTS
      const at = Math.min(CUTS - 1, Math.floor(chops + 0.001))
      const part = clamp(chops - at)
      const cut = part > 0.5 ? at + 1 : at
      sprig.setAttribute('transform', `rotate(${-90 * ease(chops * 2.5)} 50 50)`)
      clip.setAttribute('x', String(cut ? cut * STEP : -30))
      bits.forEach((b, i) => {
        const o = ease((chops - b.cut - 0.5) * 2)
        pieces[i].setAttribute('visibility', o ? 'visible' : 'hidden')
        pieces[i].setAttribute('transform', `translate(${b.x} ${50 + (b.y - 50) * (0.6 + o * 0.4)}) rotate(${b.turn * o}) scale(${0.5 + o * 0.5})`)
      })
      knife.setAttribute('transform', `translate(${(at + 1) * STEP} ${52 + Math.sin(Math.PI * part) * 42})`)
      knife.setAttribute('visibility', p > 0 && p < 0.999 ? 'visible' : 'hidden')
    },
  }
}

/** The carrot goes down a grater, a stroke at a time, and shreds pile up under it. */
function grate(): Progress {
  const id = `grate${ids++}`
  const STROKES = 6
  const FLOOR = 66
  const shreds = Array.from({ length: 34 }, (_, n) => {
    const x = 50 + (scatter(n) - 0.5) * (62 - n * 0.7)
    const y = 95 - Math.floor(n / 9) * 4.5 - scatter(n + 9) * 3
    const turn = (scatter(n + 50) - 0.5) * 60
    const d = `M${x - 7} ${y}q7 ${(scatter(n + 70) - 0.5) * 9} 14 0`
    return `<g class="shred" visibility="hidden"><g transform="rotate(${turn} ${x} ${y})" fill="none"><path d="${d}" stroke-width="6.5"/><path d="${d}" stroke="${n % 2 ? '#f0701c' : '#ff9440'}" stroke-width="3.6"/></g></g>`
  }).join('')
  const holes = Array.from({ length: 7 }, (_, n) => `<path d="M${16 + n * 11.3} ${FLOOR + 5}h4" stroke-width="4" fill="none"/>`).join('')
  const root = svg(`<defs><clipPath id="${id}"><rect x="-20" y="-60" width="140" height="${FLOOR + 60}"/></clipPath></defs>${shreds}
    <g clip-path="url(#${id})"><g class="carrot">${ART.carrot}</g></g>
    <g class="grater"><rect x="6" y="${FLOOR}" width="88" height="10" rx="4" fill="#c9d3d6"/>${holes}</g>`)
  const carrot = root.querySelector('.carrot')!
  const grater = root.querySelector('.grater')!
  const clip = root.querySelector('clipPath rect')!
  const bits = [...root.querySelectorAll('.shred')]
  return {
    root,
    draw(p) {
      const on = ease(p * 12)
      const side = Math.sin(p * STROKES * Math.PI) * 17
      grater.setAttribute('visibility', p > 0 ? 'visible' : 'hidden')
      clip.setAttribute('height', String(p > 0 ? FLOOR + 60 : 200))
      // It stands up to be grated, and only the leaves are left at the end.
      carrot.setAttribute('transform', `translate(${side} ${on * -30 + p * 66}) rotate(${-38 * on} 50 50)`)
      bits.forEach((b, i) => b.setAttribute('visibility', i < p * bits.length - 1 ? 'visible' : 'hidden'))
    },
  }
}

/** Each cut frees one more slice of fish, and the slices fan out. */
function slice(): Progress {
  const id = `slice${ids++}`
  const CUTS = 3
  const TOP = 24
  const TALL = 56 / (CUTS + 1)
  const parts = [0, 1, 2, 3]
  const root = svg(`<defs>${parts.map((n) => `<clipPath id="${id}-${n}"><rect x="-10" y="${n ? TOP + n * TALL : -10}" width="120" height="${n === 0 ? TOP + TALL + 10.7 : n === CUTS ? 60 : TALL + 0.7}"/></clipPath>`).join('')}</defs>
    ${parts.map((n) => `<g class="part"><g clip-path="url(#${id}-${n})">${ART.fish}</g><path class="cut" fill="none"/></g>`).join('')}
    <path class="blade" stroke="#fff" stroke-width="5" fill="none"/>`)
  const slabs = [...root.querySelectorAll('.part')]
  const lines = [...root.querySelectorAll('.cut')]
  const blade = root.querySelector('.blade')!
  // Where each cut meets the outline of the fish.
  const ends = [[18, 90], [10, 90], [9, 81]]
  return {
    root,
    draw(p) {
      const cuts = p * CUTS
      parts.forEach((n) => {
        const above = clamp(cuts - n)
        const opened = parts.slice(0, CUTS).map((c) => ease((cuts - c - 0.35) / 0.65))
        // Everything above a cut moves up and everything under it down.
        const dy = opened.reduce((sum, o, c) => sum + (c < n ? o : -o) * 4.5, 0)
        const dx = ease((above - 0.35) / 0.65) * (n % 2 ? -5 : 5)
        slabs[n].setAttribute('transform', `translate(${n === CUTS ? 0 : dx} ${dy})`)
        const edge = (c: number, y: number) => `M${ends[c][0]} ${y}H${ends[c][1]}`
        lines[n].setAttribute('d', (n < CUTS && opened[n] ? edge(n, TOP + (n + 1) * TALL) : '') + (n && opened[n - 1] ? edge(n - 1, TOP + n * TALL) : ''))
      })
      const c = Math.min(CUTS - 1, Math.floor(cuts))
      const f = clamp((cuts - c) / 0.4)
      blade.setAttribute('d', f > 0 && f < 1 ? `M${-4 + f * 30} ${TOP + (c + 1) * TALL}H${f * 108}` : '')
    },
  }
}

const MAKERS: Partial<Record<IngredientId, () => Progress>> = { pomelo: peel, coriander: chop, carrot: grate, fish: slice }

export function progressOf(id: IngredientId): Progress | undefined {
  const progress = MAKERS[id]?.()
  progress?.draw(0)
  return progress
}

