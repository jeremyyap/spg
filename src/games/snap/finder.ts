import * as THREE from 'three'
import type { PhoneScreen } from '../../phone/game'
import { PinchReader } from '../../phone/moves/fingers'
import type { Motion, Touch } from '../../phone/moves/input'
import { TurnReader } from '../../phone/moves/turning'
import { savedAvatar } from '../../phone/draw'
import { avatarCanvas, drawAvatar } from '../../shared/avatar'
import { el } from '../../shared/dom'
import { wrap } from '../../shared/maths'
import { svg } from '../../shared/svg'
import type { Aim, SnapPhoneMsg } from './messages'
import { drag, errorOf, FOCUS_RANGE, framed, LOOK_MS, type Photo, pinch, Roll, sharpAt, type Shot, verdict, type View, WIDTH } from './rules'
import { SCENES } from './shots'
import { type Player, printOf, Stage, widthFor } from './stage'

/** Pressing the shutter shakes the phone, so the photo has the focus from just before. */
const BEFORE_TAP_MS = 120
/** How blurry the picture gets, in CSS pixels for each degree. The TV has its own in scene.ts. */
const BLUR = 0.55
const SPLIT = 104
/** The TV sees the camera move this often. */
const TELL_MS = 80
/** How far the strip has to slide for one degree of focus, in parts of the screen's short side. */
const SLIDE = 1 / 70
const softness = (blur: number) => Math.min(10, Math.max(0, Math.abs(blur) - 1) * BLUR)

let renderer: THREE.WebGLRenderer | undefined
let stage: Stage | undefined
const canvas = document.createElement('canvas')

/** Makes the first scenes, which takes a moment. */
export function warmUp() {
  renderer ??= new THREE.WebGLRenderer({ canvas, antialias: true })
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
  stage ??= new Stage()
  stage.prepare(0)
}

interface Now { n: number; shot: Shot; view: View; from: number; matched: boolean; told: number; taken?: number }

/** The camera that the phone turns into. */
export class Finder {
  readonly root: HTMLElement
  private readonly roll: Roll
  private readonly picture = el('div', { class: 'sn-picture' })
  private readonly marks = svg('<path class="under"/><path class="goal"/><path class="is"/>')
  private readonly split = document.createElement('canvas')
  private readonly title = el('b')
  private readonly clock = el('time')
  private readonly hint = el('p', { class: 'sn-hint' })
  private readonly ridges = el('i')
  private readonly turn = new TurnReader({ tip: () => {}, back: () => {} })
  private readonly fingers: PinchReader
  /** How the phone was held at the start. */
  private upright?: number
  /** Without motion: how far the strip has been slid, in degrees. */
  private slid = 0
  private now?: Now
  private frame = 0
  private readonly endsAt: number
  private readonly player: Player

  constructor(private readonly host: PhoneScreen<SnapPhoneMsg>, { seed, left }: { seed: number; left?: number }, private readonly practice: boolean,
    /** Small pictures of the photos, for the player's own results. */
    private readonly album: Map<number, string>) {
    warmUp()
    this.roll = new Roll(seed, practice)
    this.endsAt = performance.now() + (left ?? Infinity)
    const style = getComputedStyle(document.body)
    const color = style.getPropertyValue('--c').trim() || '#d7232b'
    const face = avatarCanvas(256)
    drawAvatar(face, { avatar: savedAvatar(), color, ink: style.getPropertyValue('--on-c').trim() || '#fff' })
    this.player = { color, print: printOf(face) }
    this.fingers = new PinchReader({
      drag: (dx, dy) => this.aim((v) => drag(v, dx * this.unit, dy * this.unit)),
      pinch: (ratio) => this.aim((v) => pinch(v, ratio)),
    })
    this.split.className = 'sn-split'
    this.picture.append(canvas, this.split, this.marks)
    const shutter = el('button', { class: 'sn-shutter' }, 'Snap')
    // Not a click, because that comes only when the finger is gone again.
    shutter.addEventListener('pointerdown', () => this.snap())
    this.root = el('div', { class: practice ? 'sn-finder practice' : 'sn-finder' },
      practice ? this.hint : el('header', {}, this.title, this.clock),
      this.picture, ...(host.canMove() ? [] : [this.strip()]), shutter)
  }

  begin(n: number) {
    const shot = this.roll.shot(n)
    stage!.prepare(shot.scene)
    this.title.textContent = SCENES[shot.scene].title
    this.picture.querySelector('.sn-verdict')?.remove()
    this.picture.classList.remove('taken')
    this.now = { n, shot, view: shot.start, from: performance.now(), matched: false, told: 0 }
    if (!this.frame) this.draw()
  }

  stop() {
    cancelAnimationFrame(this.frame)
    this.frame = 0
    this.now = undefined
    this.player.print.dispose()
  }

  motion(m: Motion) {
    this.turn.motion(m)
    this.upright ??= this.turn.angle
  }

  touch(t: Touch) {
    this.fingers.touch(t)
  }

  /** From parts of the screen's short side to what `drag` wants, so that the landmark stays under the finger. */
  private get unit() {
    const { clientWidth: W, clientHeight: H } = this.picture
    return W && H ? (Math.min(innerWidth, innerHeight) / W) * (widthFor(W / H) / WIDTH) : 1
  }

  private aim(change: (v: View) => View) {
    if (this.now && !this.now.taken) this.now.view = change(this.now.view)
  }

  /** For a phone that doesn't share its motion. */
  private strip() {
    const ring = el('div', { class: 'sn-ring' }, this.ridges, el('b', {}, 'Slide to focus'))
    const slide = new PinchReader({ drag: (dx) => { this.slid = within(this.slid + dx / SLIDE) }, pinch: () => {} })
    const send = (kind: Touch['kind']) => (e: PointerEvent) => {
      if (kind === 'down') {
        // The landmark doesn't move with it.
        e.stopPropagation()
        ring.setPointerCapture(e.pointerId)
      }
      const unit = Math.min(innerWidth, innerHeight)
      slide.touch({ t: e.timeStamp, kind, id: e.pointerId, x: e.clientX / unit, y: e.clientY / unit })
    }
    ring.onpointerdown = send('down')
    ring.onpointermove = send('move')
    ring.onpointerup = ring.onpointercancel = send('up')
    return ring
  }

  /** How far out of focus, in degrees. Plus is too far clockwise. */
  private blur({ shot, view }: Now, t: number) {
    const angle = this.host.canMove() ? wrap(this.turn.at(t) - (this.upright ?? 0)) : this.slid
    return within(angle) - sharpAt(shot.sharp, view.distance, SCENES[shot.scene].right.distance)
  }

  private snap() {
    const { now } = this
    const t = performance.now()
    if (!now || now.taken || t > this.endsAt) return
    now.taken = t
    const photo: Photo = { view: now.view, blur: this.blur(now, t - (this.host.canMove() ? BEFORE_TAP_MS : 0)), ms: t - now.from }
    this.send('snap-photo', now, photo)
    const { sound } = this.host
    sound.hiss(5000, 2500, 0.05, 0.5)
    sound.hiss(3000, 1500, 0.07, 0.4, 0.09)
    this.render(now, photo.ms, photo.blur)
    if (!this.practice) this.keep(now.n, photo.blur)
    const v = verdict(now.shot, photo)
    this.picture.classList.add('taken')
    this.picture.append(el('div', { class: `sn-verdict ${v.points === 3 ? 'perfect' : ''}` },
      el('b', {}, `+${v.points}`), el('span', {}, v.bomber ? `Photobombed${v.before ? ` −${v.before - v.points}` : ''}` : v.says)))
    if (v.points === 3) sound.tone(1320, 1320, 0.12, 0.2, 'sine', 0.12)
    // The next scene gets made while everyone looks at this one.
    setTimeout(() => stage!.prepare(this.roll.shot(now.n + 1).scene), 60)
    setTimeout(() => this.now === now && this.begin(now.n + 1), LOOK_MS)
  }

  /** A small picture for later. It has to happen right after drawing. */
  private keep(n: number, blur: number) {
    const small = document.createElement('canvas')
    small.width = 150
    small.height = 190
    const g = small.getContext('2d')!
    const w = canvas.width
    const h = Math.min(canvas.height, (w * 190) / 150)
    // A little smaller first is a blur that works in every browser.
    const k = 1 + softness(blur) * 0.9
    const tiny = document.createElement('canvas')
    tiny.width = Math.round(150 / k)
    tiny.height = Math.round(190 / k)
    tiny.getContext('2d')!.drawImage(canvas, 0, (canvas.height - h) / 2, w, h, 0, 0, tiny.width, tiny.height)
    g.imageSmoothingQuality = 'high'
    g.drawImage(tiny, 0, 0, 150, 190)
    this.album.set(n, small.toDataURL('image/jpeg', 0.8))
  }

  private send(t: 'snap-view' | 'snap-photo', { n }: Now, { view, blur, ms }: Photo) {
    const round = (x: number, k: number) => Math.round(x * k) / k
    const v = [round(view.yaw, 1e4), round(view.pitch, 1e4), round(view.distance, 1e4)] as Aim
    this.host.send({ t, n, v, f: round(blur, 10), ms: Math.round(ms) })
  }

  private render(now: Now, ms: number, blur: number) {
    const W = this.picture.clientWidth
    const H = this.picture.clientHeight
    if (!W || !H) return
    const size = renderer!.getSize(new THREE.Vector2())
    if (size.x !== W || size.y !== H) renderer!.setSize(W, H, false)
    stage!.draw(renderer!, now.shot, now.view, ms, this.player, W / H)
    const px = softness(blur)
    canvas.style.filter = px > 0.1 ? `blur(${px.toFixed(1)}px)` : ''
  }

  private draw = () => {
    this.frame = requestAnimationFrame(this.draw)
    const { now } = this
    const t = performance.now()
    this.clock.textContent = String(Math.max(0, Math.ceil((this.endsAt - t) / 1000)))
    if (!now || now.taken) return
    const ms = t - now.from
    const blur = this.blur(now, t)
    this.render(now, ms, blur)
    const W = this.picture.clientWidth
    const H = this.picture.clientHeight
    if (!W || !H) return

    const { shot, view } = now
    const want = stage!.frame(shot.scene, SCENES[shot.scene].right, W / H)
    const is = stage!.frame(shot.scene, view, W / H)
    const [goal, own] = [corners(want, W), corners(is, W)]
    this.marks.setAttribute('viewBox', `0 0 ${W} ${H}`)
    ;[goal + own, goal, own].forEach((d, i) => this.marks.children[i].setAttribute('d', d))
    const e = errorOf(shot, { view, blur, ms })
    const matched = framed(e)
    this.picture.classList.toggle('right', matched)
    if (matched && !now.matched) this.host.sound.tone(1900, 1900, 0.07, 0.12)
    now.matched = matched
    this.drawSplit(is, W, H, blur)
    this.ridges.style.transform = `translateX(${this.slid * SLIDE * Math.min(innerWidth, innerHeight)}px)`

    if (this.practice) {
      const first = now.n === 2 && 'Now with photobombers: wait for a gap'
      const say = e.off > 0.06 ? 'Swipe to bring the yellow frame to the white one'
        : Math.abs(Math.log(e.size)) > 0.06 ? 'Pinch or spread until the frames are the same size'
        : Math.abs(blur) > 1.8 ? (this.host.canMove() ? 'Turn your phone like a steering wheel to focus' : 'Slide the strip to focus')
        : 'Snap!'
      const text = first && ms < 2500 ? first : say
      if (this.hint.textContent !== text) this.hint.textContent = text
    }
    if (t - now.told > TELL_MS) {
      now.told = t
      this.send('snap-view', now, { view, blur, ms })
    }
  }

  /** Like an old film camera: a circle that shows the landmark in two halves, which slide apart when it isn't sharp. It stays in a corner, out of the way of the joke. */
  private drawSplit(at: { x: number; y: number }, W: number, H: number, blur: number) {
    const dpr = renderer!.getPixelRatio()
    const n = SPLIT * dpr
    if (this.split.width !== n) this.split.width = this.split.height = n
    const keep = (x: number, size: number) => Math.max(SPLIT / 2, Math.min(size - SPLIT / 2, x))
    const x = keep(at.x * W, W)
    const y = keep(at.y * W, H)
    const c = this.split.getContext('2d')!
    const shift = Math.max(-34, Math.min(34, blur * 2.4))
    for (const half of [0, 1]) {
      const s = half ? shift / 2 : -shift / 2
      c.drawImage(canvas, (x - SPLIT / 2 + s) * dpr, (y - SPLIT / 2 + (half * SPLIT) / 2) * dpr, n, n / 2, 0, (half * n) / 2, n, n / 2)
    }
    c.fillStyle = '#ffffffb0'
    c.fillRect(0, n / 2 - dpr / 2, n, dpr)
  }
}

const within = (a: number) => Math.max(-FOCUS_RANGE * 1.4, Math.min(FOCUS_RANGE * 1.4, a))

/** Only the corners, and a cross in the middle. */
function corners({ x, y, w, h }: { x: number; y: number; w: number; h: number }, W: number) {
  const [l, r, t, b] = [(x - w / 2) * W, (x + w / 2) * W, (y - h / 2) * W, (y + h / 2) * W]
  const k = Math.min(r - l, b - t) * 0.2
  const [cx, cy] = [x * W, y * W]
  return `M${l} ${t + k}V${t}H${l + k}M${r - k} ${t}H${r}V${t + k}M${r} ${b - k}V${b}H${r - k}M${l + k} ${b}H${l}V${b - k}M${cx - 9} ${cy}H${cx + 9}M${cx} ${cy - 9}V${cy + 9}`
}
