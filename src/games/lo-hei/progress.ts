import { ART, svg } from './art'
import { ingredient, INGREDIENTS, type IngredientId } from './ingredients'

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

const hex = (n: number) => `#${n.toString(16).padStart(6, '0')}`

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

/** A root goes down a grater, a stroke at a time, and shreds pile up under it. */
function grate(food: IngredientId, lean = 38): Progress {
  const id = `grate${ids++}`
  const colors = ingredient(food).pieces.colors.map(hex)
  const STROKES = 6
  const FLOOR = 66
  const shreds = Array.from({ length: 34 }, (_, n) => {
    const x = 50 + (scatter(n) - 0.5) * (62 - n * 0.7)
    const y = 95 - Math.floor(n / 9) * 4.5 - scatter(n + 9) * 3
    const turn = (scatter(n + 50) - 0.5) * 60
    const d = `M${x - 7} ${y}q7 ${(scatter(n + 70) - 0.5) * 9} 14 0`
    return `<g class="shred" visibility="hidden"><g transform="rotate(${turn} ${x} ${y})" fill="none"><path d="${d}" stroke-width="6.5"/><path d="${d}" stroke="${colors[n % 2]}" stroke-width="3.6"/></g></g>`
  }).join('')
  const holes = Array.from({ length: 7 }, (_, n) => `<path d="M${16 + n * 11.3} ${FLOOR + 5}h4" stroke-width="4" fill="none"/>`).join('')
  const root = svg(`<defs><clipPath id="${id}"><rect x="-20" y="-60" width="140" height="${FLOOR + 60}"/></clipPath></defs>${shreds}
    <g clip-path="url(#${id})"><g class="root">${ART[food]}</g></g>
    <g class="grater"><rect x="6" y="${FLOOR}" width="88" height="10" rx="4" fill="#c9d3d6"/>${holes}</g>`)
  const veg = root.querySelector('.root')!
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
      // It stands up to be grated, and only the top is left at the end.
      veg.setAttribute('transform', `translate(${side} ${on * -30 + p * 66}) rotate(${-lean * on} 50 50)`)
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

/** The skin of a halved grapefruit comes off as one strip, the way the finger goes round. */
function unwind(): Progress {
  const R = 37.5
  const point = (turn: number, r = R) => [50 - Math.sin(turn) * r, 52 - Math.cos(turn) * r]
  const root = svg(`<circle cx="50" cy="52" r="34" fill="#ffe9dc"/>
    ${[0, 45, 90, 135, 180, 225, 270, 315].map((a) => `<g transform="rotate(${a} 50 52)"><path class="wedge" d="M50 48L40 24c6-4 14-4 20 0z" fill="#f2647a" stroke="none"/></g>`).join('')}
    <g fill="none" stroke-linecap="butt"><path class="skin" stroke-width="11"/><path class="skin" stroke="#f79b3c" stroke-width="6"/></g>
    <g fill="none"><path class="strip" stroke-width="11"/><path class="strip" stroke="#f79b3c" stroke-width="6"/></g>`)
  const skin = root.querySelectorAll('.skin')
  const strip = root.querySelectorAll('.strip')
  const wedges = root.querySelectorAll('.wedge')
  return {
    root,
    draw(p) {
      const from = p * 2 * Math.PI
      const on: string[] = []
      for (let i = 0; i <= 60; i++) on.push(point(from + ((2 * Math.PI - from) * i) / 60).map((v) => v.toFixed(1)).join(' '))
      skin.forEach((e) => e.setAttribute('d', p < 0.99 ? `M${on.join('L')}${p ? '' : 'z'}` : ''))
      // The loose end leaves the fruit where the skin still holds, and curls up.
      const off: string[] = []
      if (p > 0.01) {
        let [x, y] = point(from)
        let way = Math.PI - from
        const long = Math.min(from * R, 62)
        for (let d = 0; d <= long; d += 2) {
          off.push(`${x.toFixed(1)} ${y.toFixed(1)}`)
          x += Math.cos(way + Math.PI) * 2
          y += Math.sin(way + Math.PI) * 2
          way -= 0.05 + d * 0.0022
        }
      }
      strip.forEach((e) => e.setAttribute('d', off.length > 1 && p < 0.99 ? `M${off.join('L')}` : ''))
      const apart = ease((p - 0.8) * 5) * 1.5
      wedges.forEach((w) => w.setAttribute('transform', `translate(0 ${-apart})`))
    },
  }
}

/** Six blows of a pestle, and the peanut goes from cracked to crushed. */
function pound(): Progress {
  const BLOWS = 6
  const bits = Array.from({ length: 34 }, (_, n) => {
    const wide = 40 * (1 - Math.floor(n / 12) * 0.25)
    const size = 4 + scatter(n + 90) * 3.4
    return {
      x: 50 + (((n * 0.618) % 1) - 0.5) * 2 * wide, y: 88 - Math.floor(n / 12) * 7 - scatter(n + 20) * 5, turn: scatter(n + 30) * 180,
      svg: `<g class="bit"><path d="M${-size} ${size * 0.5}Q${-size} ${-size} ${size * 0.2} ${-size}T${size} ${size * 0.6}z" fill="${['#c98f4e', '#e8bd80', '#a86f35'][n % 3]}" stroke-width="2"/></g>`,
    }
  })
  const root = svg(`<g class="nut">${ART.peanuts}<path class="cracks" fill="none" pathLength="100" stroke-dasharray="100" d="M24 28L36 34L34 46L50 48L52 62L66 60L72 74"/></g>${bits.map((b) => b.svg).join('')}
    <g class="pestle"><path d="M-8-44Q0-50 8-44L10-20Q18-14 17-5Q10 4 0 4T-17-5Q-18-14-10-20z" fill="#c9b8a4"/></g>`)
  const [nut, cracks, pestle] = ['.nut', '.cracks', '.pestle'].map((q) => root.querySelector(q)!)
  const pieces = [...root.querySelectorAll('.bit')]
  return {
    root,
    draw(p) {
      const blows = p * BLOWS
      const at = Math.min(BLOWS - 1, Math.floor(blows + 0.001))
      const part = clamp(blows - at)
      const landed = at + clamp((part - 0.5) * 2)
      const left = 1 - landed / BLOWS
      nut.setAttribute('visibility', left > 0.02 ? 'visible' : 'hidden')
      nut.setAttribute('transform', `translate(50 ${50 + (1 - left) * 30}) scale(${0.55 + left * 0.45} ${0.3 + left * 0.7}) translate(-50 -50)`)
      cracks.setAttribute('stroke-dashoffset', String(100 - Math.min(100, landed * 50)))
      bits.forEach((b, i) => {
        const o = ease((landed / BLOWS) * bits.length * 0.5 - i * 0.5 + 0.2)
        pieces[i].setAttribute('visibility', o && landed ? 'visible' : 'hidden')
        pieces[i].setAttribute('transform', `translate(${50 + (b.x - 50) * o} ${b.y - (1 - o) * 14}) rotate(${b.turn * o})`)
      })
      const top = 72 - left * 40
      pestle.setAttribute('transform', `translate(50 ${top - 26 + Math.sin(Math.PI * part) * 30})`)
      pestle.setAttribute('visibility', p > 0 && p < 0.999 ? 'visible' : 'hidden')
    },
  }
}

/**
 * The bottle empties into a pool that spreads over the plate behind it. Seen from
 * above, so that it looks right whichever way the phone is tipped.
 */
function pour(food: 'plum' | 'oil'): Progress {
  const id = `pour${ids++}`
  const [color, light] = ingredient(food).pieces.colors.map(hex)
  const glass = food === 'plum'
    ? 'M40 5h20v16c0 7 12 10 12 24v42c0 5-3 8-8 8H36c-5 0-8-3-8-8V45c0-14 12-17 12-24z'
    : 'M42 5h16v18c0 6 16 10 16 26v38c0 5-3 8-8 8H34c-5 0-8-3-8-8V49c0-16 16-20 16-26z'
  const front = food === 'plum'
    ? '<rect x="28" y="50" width="44" height="28" fill="#fff8e9"/><circle cx="50" cy="64" r="9" fill="#c23a6b"/><path d="M50 55c1-4 4-6 8-6" fill="none"/>'
    : '<path d="M37 60v18" stroke="#fff3b8" stroke-width="5"/>'
  const cap = food === 'plum' ? '<rect x="38" y="4" width="24" height="12" rx="2" fill="#fff8e9"/>' : '<rect x="40" y="4" width="20" height="11" rx="2" fill="#d7232b"/>'
  const full = food === 'plum' ? 4 : 50
  const root = svg(`<defs><clipPath id="${id}"><path d="${glass}"/></clipPath></defs><path class="pool" fill="${color}"/><path class="shine" fill="none" stroke="${light}" stroke-width="5"/>
    <path d="${glass}" fill="#f3f1e6"/><rect class="inside" clip-path="url(#${id})" x="20" width="60" height="100" fill="${color}" stroke="none"/><path d="${glass}" fill="none"/>${front}<g class="cap">${cap}</g>`)
  const [pool, shine, inside, lid] = ['.pool', '.shine', '.inside', '.cap'].map((q) => root.querySelector(q)!)
  return {
    root,
    draw(p) {
      inside.setAttribute('y', String(full + p * (96 - full)))
      lid.setAttribute('visibility', p > 0 ? 'hidden' : 'visible')
      const r = p ? 12 + ease(p) * 44 : 0
      const cy = 8 + ease(p) * 42
      const edge = Array.from({ length: 48 }, (_, i) => {
        const a = (i / 48) * 2 * Math.PI
        const wave = r * (1 + 0.06 * Math.sin(a * 5 + p * 3) + 0.04 * Math.sin(a * 3 - p * 5))
        return `${(50 + Math.cos(a) * wave).toFixed(1)} ${(cy + Math.sin(a) * wave).toFixed(1)}`
      })
      pool.setAttribute('d', p ? `M${edge.join('L')}z` : '')
      shine.setAttribute('d', p > 0.3 ? `M${50 - r * 0.8} ${cy - r * 0.15}A${r * 0.8} ${r * 0.8} 0 0 1 ${50 - r * 0.45} ${cy - r * 0.66}` : '')
    },
  }
}

/** Two squeezes flatten the lime, and the juice drips into a puddle. */
function squeeze(): Progress {
  const SQUEEZES = 2
  const drops = Array.from({ length: 8 }, (_, n) => ({ x: 30 + ((n * 0.618) % 1) * 40, late: (n % 4) * 0.13, squeeze: Math.floor(n / 4) }))
  const drop = '<path d="M0-8C5-1 5 5 0 5S-5-1 0-8z" fill="#d3ec6d" stroke-width="2.5"/>'
  const root = svg(`<ellipse class="juice" cx="50" cy="94" fill="#d3ec6d"/>${drops.map(() => `<g class="drop">${drop}</g>`).join('')}<g class="lime">${ART.lime}</g>`)
  const juice = root.querySelector('.juice')!
  const lime = root.querySelector('.lime')!
  const falling = [...root.querySelectorAll('.drop')]
  return {
    root,
    draw(p) {
      const at = Math.min(SQUEEZES - 1, Math.floor(p * SQUEEZES + 0.001))
      const part = clamp(p * SQUEEZES - at)
      const flat = 1 - p * 0.3 - Math.sin(Math.PI * part) * 0.2
      // Flattened on the slant that the fingers pinch along.
      lime.setAttribute('transform', `translate(50 ${50 - p * 10}) rotate(-45) scale(${flat} ${1 + (1 - flat) * 0.25}) rotate(45) translate(-50 -52)`)
      juice.setAttribute('visibility', p > 0.15 ? 'visible' : 'hidden')
      juice.setAttribute('rx', String(10 + p * 36))
      juice.setAttribute('ry', String(3 + p * 6))
      drops.forEach((d, i) => {
        const f = clamp((part - d.late) / 0.55)
        falling[i].setAttribute('visibility', d.squeeze === at && f > 0 && f < 1 ? 'visible' : 'hidden')
        falling[i].setAttribute('transform', `translate(${d.x} ${66 + f * f * 26})`)
      })
    },
  }
}

/** Two pulls tear the packet in half, and the crackers tumble out. */
function open(): Progress {
  const id = `open${ids++}`
  // The tear runs from the top left to the bottom right, across the way the fingers go.
  const TEAR = [[2, 2], [22, 14], [26, 30], [40, 34], [46, 50], [60, 54], [66, 70], [80, 76], [98, 98]].map((q) => q.join(' '))
  const bag = 'M18 16l8 5 8-5 8 5 8-5 8 5 8-5 8 5 8-5v72l-8-5-8 5-8-5-8 5-8-5-8 5-8-5-8 5z'
  const crackers = Array.from({ length: 15 }, (_, n) => ({ x: 50 + Math.cos(n * 2.4) * Math.sqrt(n + 0.5) * 10.5, y: 52 + Math.sin(n * 2.4) * Math.sqrt(n + 0.5) * 9.5, turn: scatter(n) * 180 }))
  const half = (side: string) => `<g class="half"><g clip-path="url(#${id}-${side})"><path d="${bag}" fill="#d7232b"/></g><path class="torn" d="M${TEAR.slice(1, -1).join('L')}" fill="none"/></g>`
  const root = svg(`<defs><clipPath id="${id}-a"><path d="M${TEAR.join('L')}L-20 120V-20z"/></clipPath><clipPath id="${id}-b"><path d="M${TEAR.join('L')}L120 120V-20H-20z"/></clipPath></defs>
    <g class="shut">${ART.crackers}</g><g class="apart">${half('a')}${half('b')}
    ${crackers.map((_, n) => `<g class="cracker"><rect x="-8" y="-6" width="16" height="12" rx="4" fill="${n % 3 ? '#f6c04d' : '#e9a52e'}" stroke-width="2.5"/></g>`).join('')}</g>`)
  const [shut, apart] = ['.shut', '.apart'].map((q) => root.querySelector(q)!)
  const halves = [...root.querySelectorAll('.half')]
  const loose = [...root.querySelectorAll('.cracker')]
  return {
    root,
    draw(p) {
      shut.setAttribute('visibility', p > 0 ? 'hidden' : 'visible')
      apart.setAttribute('visibility', p > 0 ? 'visible' : 'hidden')
      const gap = p * 21
      halves.forEach((h, i) => h.setAttribute('transform', `translate(${i ? gap : -gap} ${i ? -gap : gap}) rotate(${p * 7 * (i ? 1 : -1)} 50 50)`))
      crackers.forEach((c, i) => {
        const o = ease(p * 1.6 - (i / crackers.length) * 0.6)
        loose[i].setAttribute('transform', `translate(${50 + (c.x - 50) * (0.25 + o * 0.75)} ${50 + (c.y - 50) * (0.25 + o * 0.75)}) rotate(${c.turn * o}) scale(${0.4 + o * 0.6})`)
        // Nothing but a slit at first, so they come out one by one.
        loose[i].setAttribute('display', p * 1.5 > i / crackers.length ? 'inline' : 'none')
      })
    },
  }
}

type Prepared = { [K in IngredientId]: (typeof INGREDIENTS)[K] extends { action: string } ? K : never }[IngredientId]
const MAKERS: Record<Prepared, () => Progress> = {
  carrot: () => grate('carrot'),
  radish: () => grate('radish'),
  greenRadish: () => grate('greenRadish'),
  cucumber: () => grate('cucumber', 45),
  peanuts: pound,
  plum: () => pour('plum'),
  oil: () => pour('oil'),
  fish: slice,
  lime: squeeze,
  crackers: open,
  pomelo: peel,
  grapefruit: unwind,
  coriander: chop,
}

/** Only for ingredients that have an action. */
export function progressOf(id: IngredientId): Progress {
  const progress = MAKERS[id as Prepared]()
  progress.draw(0)
  return progress
}
