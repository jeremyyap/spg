import '../../shared/base.css'
import './try.css'
import * as THREE from 'three'
import { PinchReader } from '../../phone/moves/fingers'
import { TurnReader } from '../../phone/moves/turning'
import { Sensors, watchFingers } from '../../phone/sensors'
import { preventZoom } from '../../phone/zoom'
import { rand, wrap } from '../../shared/maths'
import { SEAT_COLORS } from '../../shared/palette'
import { Synth } from '../../shared/synth'
import { drag, FOCUS_RANGE, framed, judge, pinch, sharpAt, type View } from './rules'
import type { Box } from './models'
import { SHOTS, SnapScene } from './scene'

/**
 * A page to try the controls of Snap To It on a real phone: /snap.html. It isn't
 * part of the party game yet, so it has no TV, no clock that ends, and no points.
 */

/** Pressing the shutter shakes the phone, so the photo has the focus from just before. */
const BEFORE_TAP_MS = 120
/** How blurry the picture gets, in CSS pixels for each degree. */
const BLUR = 0.55
const SPLIT = 104

const ui = document.querySelector<HTMLElement>('#snap')!
const sound = new Synth()
const sensors = new Sensors()
const turn = new TurnReader({ tip: () => {}, back: () => {} })
preventZoom()

const canvas = document.createElement('canvas')
let renderer: THREE.WebGLRenderer | undefined

let byTurning = false
/** How the phone was held at the start. */
let upright: number | undefined
/** Without motion: how far the strip has been slid, in degrees. */
let slid = 0
sensors.onMotion = (m) => {
  turn.motion(m)
  upright ??= turn.angle
}
const within = (a: number) => Math.max(-FOCUS_RANGE * 1.4, Math.min(FOCUS_RANGE * 1.4, a))
const focusAt = (t: number) => within(byTurning ? wrap(turn.at(t) - (upright ?? 0)) : slid)

interface Play { scene: SnapScene; view: View; sharp: number; from: number; was: boolean; done: boolean }
let play: Play | undefined
let nth = 0
let els: { finder: HTMLElement; svg: SVGSVGElement; split: HTMLCanvasElement; time: HTMLElement; ridges?: HTMLElement } | undefined

function start() {
  ui.innerHTML = `
    <div class="start">
      <h1>Snap To It</h1>
      <ul>
        <li><b>Swipe</b><span>to move the landmark</span></li>
        <li><b>Pinch</b><span>to change its size</span></li>
        <li><b>Turn the phone</b><span>to focus, like a steering wheel</span></li>
        <li><b>Tap Snap</b><span>when it’s right</span></li>
      </ul>
      <p>Match the yellow frame to the white one. The circle shows whether it’s sharp: its two halves join up.</p>
      <button data-turn>Start</button>
      <button class="other" data-strip>Focus with a strip instead</button>
    </div>`
  ui.querySelector<HTMLElement>('[data-turn]')!.onclick = async () => {
    sound.unlock()
    turn.calibrate()
    upright = undefined
    byTurning = await sensors.start()
    begin(!byTurning)
  }
  ui.querySelector<HTMLElement>('[data-strip]')!.onclick = () => {
    sound.unlock()
    sensors.stop()
    byTurning = false
    begin(false)
  }
}

function begin(noMotion: boolean) {
  ui.innerHTML = `
    <header><h1></h1><time></time></header>
    <div class="finder"></div>
    ${byTurning ? '' : `<div class="ring"><i></i><span><b>${noMotion ? 'No motion here: slide to focus' : 'Slide to focus'}</b></span></div>`}
    <button class="shutter">Snap</button>`
  const finder = ui.querySelector<HTMLElement>('.finder')!
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  const split = document.createElement('canvas')
  split.className = 'split'
  finder.append(canvas, split, svg)
  els = { finder, svg, split, time: ui.querySelector('time')!, ridges: ui.querySelector<HTMLElement>('.ring i') ?? undefined }
  if (!renderer) {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true })
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
  }
  const ring = ui.querySelector<HTMLElement>('.ring')
  if (ring) {
    const slide = new PinchReader({ drag: (dx) => { slid = within(slid + dx * 70) }, pinch: () => {} })
    const send = (kind: 'down' | 'move' | 'up') => (e: PointerEvent) => {
      if (kind === 'down') {
        // The picture doesn't move with it.
        e.stopPropagation()
        ring.setPointerCapture(e.pointerId)
      }
      const unit = Math.min(innerWidth, innerHeight)
      slide.touch({ t: e.timeStamp, kind, id: e.pointerId, x: e.clientX / unit, y: e.clientY / unit })
    }
    ring.onpointerdown = send('down')
    ring.onpointermove = send('move')
    ring.onpointerup = ring.onpointercancel = send('up')
  }
  // Not a click, because that comes only when the finger is gone again.
  ui.querySelector<HTMLElement>('.shutter')!.onpointerdown = () => snap()
  next()
}

function next() {
  ui.querySelector('.result')?.remove()
  play?.scene.dispose()
  const shot = SHOTS[nth++ % SHOTS.length]
  const scene = new SnapScene(shot, SEAT_COLORS[nth % SEAT_COLORS.length].color)
  const side = Math.random() < 0.5 ? -1 : 1
  let view = pinch(shot.right, Math.random() < 0.5 ? rand(0.66, 0.78) : rand(1.3, 1.5))
  view = drag(view, side * rand(0.2, 0.34), rand(-0.28, 0.12))
  // Always somewhere else than now, but never too far for a wrist.
  const now = focusAt(performance.now())
  let sharp = 0
  for (let i = 0; i < 40; i++) {
    sharp = rand(-15, 15)
    if (Math.abs(sharpAt(sharp, view.distance, shot.right.distance) - now) > 8 && Math.abs(sharp - now) > 6) break
  }
  play = { scene, view, sharp, from: performance.now(), was: false, done: false }
  ui.querySelector('h1')!.textContent = shot.title
}

const fingers = new PinchReader({
  drag: (dx, dy) => { if (play && !play.done) play.view = drag(play.view, dx * unit(), dy * unit()) },
  pinch: (ratio) => { if (play && !play.done) play.view = pinch(play.view, ratio) },
})
/** From parts of the screen's short side to parts of the picture's width. */
const unit = () => Math.min(innerWidth, innerHeight) / (els?.finder.clientWidth || 1)
watchFingers((e) => fingers.touch(e))

const blurry = (p: Play, t: number) => focusAt(t) - sharpAt(p.sharp, p.view.distance, p.scene.shot.right.distance)

/** Only the corners, and a cross in the middle. */
function corners({ x, y, w, h }: Box, W: number) {
  const [l, r, t, b] = [(x - w / 2) * W, (x + w / 2) * W, (y - h / 2) * W, (y + h / 2) * W]
  const k = Math.min(r - l, b - t) * 0.2
  const [cx, cy] = [x * W, y * W]
  return `M${l} ${t + k}V${t}H${l + k}M${r - k} ${t}H${r}V${t + k}M${r} ${b - k}V${b}H${r - k}M${l + k} ${b}H${l}V${b - k}M${cx - 9} ${cy}H${cx + 9}M${cx} ${cy - 9}V${cy + 9}`
}

function draw(now: number) {
  requestAnimationFrame(draw)
  if (!play || !els || play.done || !renderer) return
  const W = els.finder.clientWidth
  const H = els.finder.clientHeight
  if (!W || !H) return
  const size = renderer.getSize(new THREE.Vector2())
  if (size.x !== W || size.y !== H) renderer.setSize(W, H, false)
  const aspect = W / H
  const { scene, view } = play
  scene.draw(renderer, view, aspect, now / 1000)

  const wrong = blurry(play, now)
  const px = Math.min(10, Math.max(0, Math.abs(wrong) - 1) * BLUR)
  canvas.style.filter = px > 0.1 ? `blur(${px.toFixed(1)}px)` : ''

  const want = scene.frame(scene.shot.right, aspect)
  const is = scene.frame(view, aspect)
  const [goal, own] = [corners(want, W), corners(is, W)]
  els.svg.setAttribute('viewBox', `0 0 ${W} ${H}`)
  els.svg.innerHTML = `<path class="under" d="${goal}${own}"/><path class="goal" d="${goal}"/><path class="is" d="${own}"/>`
  const right = framed(scene.error(view, aspect, 0))
  els.finder.classList.toggle('right', right)
  if (right && !play.was) sound.tone(1900, 1900, 0.07, 0.12)
  play.was = right

  // Like an old film camera: the two halves slide apart when it isn't sharp. It stays in a corner, out of the way of the joke.
  const { split } = els
  const dpr = renderer.getPixelRatio()
  if (split.width !== SPLIT * dpr) split.width = split.height = SPLIT * dpr
  splitPicture(split, is, W, H, dpr, wrong)
  els.time.textContent = ((now - play.from) / 1000).toFixed(1)
  if (els.ridges) els.ridges.style.transform = `translateX(${(slid * innerWidth) / 70}px)`
}

function splitPicture(split: HTMLCanvasElement, at: Box, W: number, H: number, dpr: number, wrong: number) {
  // It shows the landmark, wherever that is, so there is always something to line up.
  const x = Math.max(SPLIT / 2, Math.min(W - SPLIT / 2, at.x * W))
  const y = Math.max(SPLIT / 2, Math.min(H - SPLIT / 2, at.y * W))
  const c = split.getContext('2d')!
  const shift = Math.max(-34, Math.min(34, wrong * 2.4))
  const n = SPLIT * dpr
  for (const half of [0, 1]) {
    const s = half ? shift / 2 : -shift / 2
    c.drawImage(canvas, (x - SPLIT / 2 + s) * dpr, (y - SPLIT / 2 + (half * SPLIT) / 2) * dpr, n, n / 2, 0, (half * n) / 2, n, n / 2)
  }
  c.fillStyle = '#ffffffb0'
  c.fillRect(0, n / 2 - dpr / 2, n, dpr)
}

function snap() {
  if (!play || play.done || !els || !renderer) return
  play.done = true
  const now = performance.now()
  const aspect = els.finder.clientWidth / els.finder.clientHeight
  const wrong = blurry(play, now - (byTurning ? BEFORE_TAP_MS : 0))
  play.scene.draw(renderer, play.view, aspect, now / 1000)
  const image = canvas.toDataURL('image/jpeg', 0.85)
  const marks = judge(play.scene.error(play.view, aspect, wrong))
  const seconds = ((now - play.from) / 1000).toFixed(1)
  sound.hiss(5000, 2500, 0.05, 0.5)
  sound.hiss(3000, 1500, 0.07, 0.4, 0.09)

  const result = document.createElement('div')
  result.className = 'result'
  result.innerHTML = `
    <div class="photo"><div><img alt="Your photo"></div><b>${marks.total}</b></div>
    <div class="marks"><span><b>${marks.place}</b>Place</span><span><b>${marks.size}</b>Size</span><span><b>${marks.focus}</b>Focus</span></div>
    <span>${seconds} seconds</span>
    <button>Next photo</button>
    <button class="other">Back to the start</button>`
  const img = result.querySelector('img')!
  img.src = image
  // The photo is smaller than the viewfinder, so its blur is too.
  img.style.filter = `blur(${(Math.min(10, Math.max(0, Math.abs(wrong) - 1) * BLUR) * 0.62).toFixed(1)}px)`
  const [again, back] = result.querySelectorAll('button')
  again.onclick = next
  back.onclick = () => {
    play?.scene.dispose()
    play = els = undefined
    sensors.stop()
    slid = 0
    start()
  }
  const flash = document.createElement('div')
  flash.className = 'flash'
  els.finder.append(flash)
  // First the clean photo at full size, for the joke.
  els.svg.innerHTML = ''
  els.split.style.visibility = 'hidden'
  const finder = els.finder
  const split = els.split
  setTimeout(() => {
    flash.remove()
    split.style.visibility = ''
    if (finder.isConnected) ui.append(result)
  }, 900)
}

if (new URLSearchParams(location.search).has('debug')) Object.assign(window, { snapTest: { get play() { return play }, set slid(v: number) { slid = v }, focusAt } })

start()
requestAnimationFrame(draw)
