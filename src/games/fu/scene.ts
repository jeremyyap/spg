import * as THREE from 'three'
import { beginFrame, cell, damp, fillPlace, type PartyScene, type Rect } from '../../tv/stage'
import { paintBack, paintFront } from './art'
import { MISPRINTS, type Misprint, type Paper } from './rules'

/** Half the paper's width, from corner to corner. The door is about 1 wide. */
const HALF = 0.4
/** How much of the door is in view, up and down. */
const VIEW = 1.1
const CAMERA_Z = 2.3
/** The mirror hangs on the wall behind the player. */
const MIRROR_Z = CAMERA_Z + 0.9
/** Where the paper is while it is held, and once it is stuck. */
const HELD_Z = 0.28
const STUCK_Z = 0.035
/** From one door to the next. */
const NEXT_DOOR = 2.9
const DOORS = ['#8a5532', '#2f6b57', '#e9dcc0', '#35557f', '#5b3a2a', '#a8472f', '#c9a15f']
const SAMPLE = '#0f8a84'

const DEG = Math.PI / 180
const clamp = (x: number) => Math.max(0, Math.min(1, x))
const smooth = (t: number) => t * t * (3 - 2 * t)

function paint(size: number, draw: (c: CanvasRenderingContext2D, n: number) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  draw(canvas.getContext('2d')!, size)
  const t = new THREE.CanvasTexture(canvas)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

// ---- Shapes and pictures that every door shares ----

function diamond() {
  const s = new THREE.Shape([[0, 1], [-1, 0], [0, -1], [1, 0]].map(([x, y]) => new THREE.Vector2(x * HALF, y * HALF)))
  const g = new THREE.ShapeGeometry(s)
  const at = g.getAttribute('position')
  const uv = g.getAttribute('uv')
  for (let i = 0; i < at.count; i++) uv.setXY(i, at.getX(i) / HALF / 2 + 0.5, at.getY(i) / HALF / 2 + 0.5)
  return g
}

/** A round lantern, slightly squashed, with a rib every few degrees. */
function lanternShape() {
  const g = new THREE.SphereGeometry(0.17, 48, 24)
  const at = g.getAttribute('position')
  for (let i = 0; i < at.count; i++) {
    const a = Math.atan2(at.getZ(i), at.getX(i))
    const k = 1 - 0.05 * Math.abs(Math.sin(a * 8)) ** 6
    at.setXYZ(i, at.getX(i) * k, at.getY(i) * 0.84, at.getZ(i) * k)
  }
  g.computeVertexNormals()
  return g
}

/** The wall behind the player, with a hole where the mirror is. */
function mirrorWall() {
  const { w, h } = MIRROR
  const wall = new THREE.Shape([[-30, -9], [30, -9], [30, 9], [-30, 9]].map(([x, y]) => new THREE.Vector2(x, y)))
  wall.holes.push(new THREE.Path([[-w, -h], [-w, h], [w, h], [w, -h]].map(([x, y]) => new THREE.Vector2(x, y))))
  return new THREE.ShapeGeometry(wall)
}

/** Half the size of the glass. It is small because it is near, and shows the whole paper. */
const MIRROR = { w: 0.112, h: 0.106 }

function frameShape() {
  const { w, h } = MIRROR
  const e = 0.017
  const s = new THREE.Shape([[-w - e, -h - e], [w + e, -h - e], [w + e, h + e], [-w - e, h + e]].map(([x, y]) => new THREE.Vector2(x, y)))
  s.holes.push(new THREE.Path([[-w, -h], [-w, h], [w, h], [w, -h]].map(([x, y]) => new THREE.Vector2(x, y))))
  return new THREE.ExtrudeGeometry(s, { depth: 0.006, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 2 })
}

function build() {
  const fronts = new Map<Misprint | undefined, THREE.Texture>()
  for (const m of [undefined, ...MISPRINTS]) fronts.set(m, paint(1024, (c, n) => paintFront(c, n, m)))
  return {
    fronts,
    back: paint(512, paintBack),
    diamond: diamond(),
    lantern: lanternShape(),
    cap: new THREE.CylinderGeometry(0.07, 0.085, 0.035, 24),
    cord: new THREE.CylinderGeometry(0.006, 0.006, 1.6, 6),
    tassel: new THREE.CylinderGeometry(0.012, 0.03, 0.17, 12),
    mirrorWall: mirrorWall(),
    frame: frameShape(),
    glass: new THREE.PlaneGeometry(MIRROR.w * 2, MIRROR.h * 2),
    box: new THREE.BoxGeometry(1, 1, 1),
    knob: new THREE.SphereGeometry(0.035, 20, 14),
    wall: new THREE.PlaneGeometry(40, 9),
    plate: paint(256, (c, n) => {
      c.fillStyle = '#1d3f8f'
      c.fillRect(0, 0, n, n)
      // Drawn tall, because the plate is wide.
      c.scale(1, 1.7)
      c.fillStyle = '#ffffff'
      c.font = `800 ${n * 0.3}px 'Archivo Variable', sans-serif`
      c.textAlign = 'center'
      c.fillText('#08-88', n / 2, n * 0.4, n * 0.86)
    }),
    shine: paint(256, (c, n) => {
      c.fillStyle = '#dff2ff14'
      c.fillRect(0, 0, n, n)
      c.fillStyle = '#ffffff40'
      for (const [x, w] of [[0.08, 0.1], [0.22, 0.035]]) {
        c.beginPath()
        c.moveTo(n * (x + 0.3), 0)
        c.lineTo(n * (x + 0.3 + w), 0)
        c.lineTo(n * (x + w - 0.1), n)
        c.lineTo(n * (x - 0.1), n)
        c.fill()
      }
    }),
  }
}
let made: ReturnType<typeof build> | undefined
const shared = () => (made ??= build())

const tipAxis = new THREE.Vector3()
const Z = new THREE.Vector3(0, 0, 1)
const turned = new THREE.Quaternion()

/** One paper. It only ever shows one face, turned so that a paper seems to flip. */
class Sheet {
  readonly group = new THREE.Group()
  private readonly material = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide })
  private readonly mesh = new THREE.Mesh(shared().diamond, this.material)
  misprint?: Misprint
  back = false
  /** How far it is from hanging right, in degrees clockwise. */
  off = 0
  /** How far a flip has got, from 0 to 1, and which way it goes. */
  flip = 0
  dir = 0

  constructor() {
    this.mesh.castShadow = this.mesh.receiveShadow = true
    this.group.add(this.mesh)
  }

  show(paper: Pick<Paper, 'misprint' | 'back'>) {
    this.misprint = paper.misprint
    this.back = paper.back
    this.flip = 0
  }

  copy(from: Sheet) {
    this.show(from)
    this.off = from.off
    this.group.position.copy(from.group.position)
    this.group.scale.copy(from.group.scale)
    this.pose()
  }

  pose() {
    const over = this.flip > 0.5
    const back = this.back !== over
    this.material.map = back ? shared().back : shared().fronts.get(this.misprint)!
    this.mesh.quaternion.setFromAxisAngle(Z, -this.off * DEG)
    const a = this.dir * DEG
    tipAxis.set(-Math.sin(a), Math.cos(a), 0)
    this.mesh.quaternion.premultiply(turned.setFromAxisAngle(tipAxis, Math.PI * (over ? this.flip - 1 : this.flip)))
  }

  dispose() {
    this.material.dispose()
  }
}

/** A front door in its frame, with whatever is stuck on it. */
class Door {
  readonly group = new THREE.Group()
  readonly sheet = new Sheet()
  private readonly slab: THREE.MeshPhongMaterial
  private readonly own: THREE.Material[] = []

  constructor() {
    const s = shared()
    const material = (color: string, shininess = 20) => {
      const m = new THREE.MeshPhongMaterial({ color, shininess, specular: 0x333333 })
      this.own.push(m)
      return m
    }
    const box = (m: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number) => {
      const o = new THREE.Mesh(s.box, m)
      o.scale.set(w, h, d)
      o.position.set(x, y, z)
      o.castShadow = o.receiveShadow = true
      this.group.add(o)
    }
    this.slab = material(DOORS[0])
    const trim = material('#f4eee0')
    const brass = material('#d9a53a', 90)
    // Its front is at 0, where the paper goes.
    box(this.slab, 1.06, 2.3, 0.06, 0, -0.3, -0.03)
    for (const x of [-0.6, 0.6]) box(trim, 0.14, 2.45, 0.1, x, -0.3, 0)
    box(trim, 1.34, 0.14, 0.1, 0, 0.92, 0)
    // Panels on both sides of the paper, so that anyone can see what is straight.
    for (const x of [-0.45, 0.45]) box(this.slab, 0.05, 2.1, 0.03, x, -0.3, 0.005)
    for (const y of [0.66, -0.52]) box(this.slab, 0.86, 0.05, 0.03, 0, y, 0.005)
    box(brass, 0.05, 0.2, 0.02, 0.475, -0.36, 0.015)
    const knob = new THREE.Mesh(s.knob, brass)
    knob.position.set(0.475, -0.33, 0.06)
    // A doorbell, and the number of the flat.
    box(trim, 0.09, 0.13, 0.03, 0.84, -0.1, -0.03)
    const plate = material('#ffffff')
    plate.map = s.plate
    box(plate, 0.22, 0.13, 0.02, 0.86, 0.32, -0.04)
    this.group.add(knob, this.sheet.group)
    this.sheet.group.visible = false
  }

  paint(n: number) {
    this.slab.color.set(DOORS[n % DOORS.length])
  }

  dispose() {
    this.own.forEach((m) => m.dispose())
    this.sheet.dispose()
  }
}

/** One player's corridor. The paper in hand stays in front of them, and the doors pass by. */
class Place {
  /** Everything that a mirror would show. */
  readonly group = new THREE.Group()
  private door = new Door()
  private oldDoor = new Door()
  readonly hand = new Sheet()
  private readonly thrown = new Sheet()
  private readonly lantern = new THREE.Group()
  private readonly own: THREE.Material[] = []
  private time = 0
  private doors = 0
  /** Since the doors began to move, the hand's paper came up and the last one was thrown, in seconds. */
  private slid = 9
  private risen = 9
  private flown = 9
  private flight = 0
  private lanternOn = 0
  private wantLantern = false
  private swing = 0
  private wantMirror = false
  /** From 0, the door, to 1, the mirror. */
  mirror = 0
  /** What the hand is turning towards. */
  aim = 0
  private flipTo = 0
  readonly rect: Rect = { x: 0, y: 0, w: 0, h: 0 }
  placed = false

  constructor(readonly color: string) {
    const s = shared()
    const lambert = (color: THREE.ColorRepresentation, emissive = 0) => {
      const m = new THREE.MeshLambertMaterial({ color })
      if (emissive) m.emissive.set(color).multiplyScalar(emissive)
      this.own.push(m)
      return m
    }
    const wall = new THREE.Mesh(s.wall, lambert(color))
    wall.position.z = -0.05
    wall.receiveShadow = true

    const red = lambert('#e8391f', 0.35)
    const gold = lambert('#f3b62e', 0.15)
    const add = (g: THREE.BufferGeometry, m: THREE.Material, y: number) => {
      const o = new THREE.Mesh(g, m)
      o.position.y = y
      o.castShadow = true
      this.lantern.add(o)
    }
    // It hangs from high above, and swings around that point.
    add(s.lantern, red, -1.2)
    add(s.cap, gold, -1.05)
    add(s.cap, gold, -1.35)
    add(s.tassel, gold, -1.45)
    add(s.cord, gold, -0.25)
    this.lantern.position.set(0, 1.2, 0.72)
    this.group.add(wall, this.door.group, this.oldDoor.group, this.hand.group, this.thrown.group, this.lantern)
    this.oldDoor.group.visible = this.thrown.group.visible = false
    this.hand.group.visible = false
  }

  /** The next paper comes up. */
  deal(paper: Paper, off: number) {
    this.hand.show(paper)
    this.hand.off = this.aim = off
    this.hand.group.visible = true
    this.flipTo = 0
    this.risen = 0
    this.wantLantern = paper.lantern
    this.wantMirror = paper.mirror
  }

  /** Puts away what is only for one paper. */
  clear() {
    this.wantLantern = this.wantMirror = false
    this.hand.group.visible = false
  }

  /** The phone tips, and the paper with it. */
  tip(dir: number) {
    if (this.flipTo) this.land()
    this.hand.dir = dir
    this.flipTo = 0.46
  }

  /** The phone is back, so the other side shows. */
  untip() {
    this.flipTo = 1
  }

  private land() {
    if (this.flipTo === 1) this.hand.back = !this.hand.back
    this.flipTo = this.hand.flip = 0
  }

  stick(off: number) {
    this.land()
    const { sheet } = this.door
    this.hand.off = off
    this.hand.pose()
    sheet.copy(this.hand)
    sheet.group.visible = true
    this.hand.group.visible = false
  }

  toss(dir: number) {
    this.land()
    this.hand.pose()
    this.thrown.copy(this.hand)
    this.thrown.group.visible = true
    this.hand.group.visible = false
    this.flown = 0
    this.flight = dir * DEG
  }

  /** On to the neighbours. */
  walk() {
    ;[this.door, this.oldDoor] = [this.oldDoor, this.door]
    this.door.paint(++this.doors)
    this.door.sheet.group.visible = false
    this.door.group.visible = this.oldDoor.group.visible = true
    this.slid = 0
  }

  /** A door that is finished, for the title and the winner. */
  finish() {
    this.clear()
    this.mirror = 0
    this.hand.show({ back: false })
    this.stick(0)
    this.door.sheet.group.position.set(0, 0, STUCK_Z)
    this.door.sheet.group.scale.setScalar(1)
    this.oldDoor.group.visible = this.thrown.group.visible = false
    this.door.group.position.x = 0
    this.slid = 9
  }

  update(dt: number) {
    this.time += dt
    this.slid += dt
    this.risen += dt
    this.flown += dt

    const slide = smooth(clamp(this.slid / 0.36))
    this.door.group.position.x = NEXT_DOOR * (1 - slide)
    this.oldDoor.group.position.x = -NEXT_DOOR * slide
    if (slide === 1) this.oldDoor.group.visible = false

    const { hand } = this
    let gap = this.aim - hand.off
    gap -= Math.round(gap / 360) * 360
    hand.off += gap * (1 - Math.exp(-28 * dt))
    if (this.flipTo) {
      hand.flip = Math.min(this.flipTo, hand.flip + dt * 5.5)
      if (hand.flip === 1) this.land()
    }
    hand.pose()
    const up = 1 - (1 - clamp(this.risen / 0.2)) ** 3
    hand.group.position.set(0, -1.1 * (1 - up), HELD_Z + 0.25 * (1 - up))

    const { sheet } = this.door
    if (sheet.group.visible) sheet.group.position.z = damp(sheet.group.position.z, STUCK_Z, 26, dt)

    if (this.thrown.group.visible) {
      const t = this.flown
      this.thrown.group.position.set(Math.cos(this.flight) * t * 5, Math.sin(this.flight) * t * 5, HELD_Z + t * 0.5)
      this.thrown.off += dt * 700
      this.thrown.pose()
      if (t > 0.45) this.thrown.group.visible = false
    }

    // Everyone's lantern starts from the same side, so that nobody gets a better look.
    if (this.wantLantern && this.lanternOn < 0.02) this.swing = 0
    this.swing += dt
    this.lanternOn = damp(this.lanternOn, this.wantLantern ? 1 : 0, 9, dt)
    this.lantern.visible = this.lanternOn > 0.02
    this.lantern.position.y = 1.2 + (1 - this.lanternOn) * 1.4
    this.lantern.rotation.z = Math.cos(this.swing * 2.3) * 0.2

    const step = dt / 0.42
    this.mirror = clamp(this.mirror + (this.wantMirror ? step : -step))
  }

  dispose() {
    for (const o of [this.door, this.oldDoor, this.hand, this.thrown, ...this.own]) o.dispose()
  }
}

/** Draws every door in its own part of the screen. */
export class FuScene implements PartyScene {
  private readonly scene = new THREE.Scene()
  /** What the mirror shows is this again, with its front to the back. */
  private readonly world = new THREE.Group()
  private readonly behind = new THREE.Group()
  private readonly behindColor = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide })
  private readonly camera = new THREE.PerspectiveCamera(28, 1, 0.05, 60)
  private places: Place[] = []
  private area: Rect = { x: 0, y: 0, w: 1, h: 1 }
  /** How much is covered at the top and bottom of every place, in CSS pixels. */
  private covered = { top: 0, bottom: 0 }
  private winner = -1
  private sample = false

  constructor(private readonly renderer: THREE.WebGLRenderer) {
    const s = shared()
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0xd9c9b4, 2.2))
    const sun = new THREE.DirectionalLight(0xfff3dc, 1.7)
    sun.position.set(-1.6, 2.6, 4)
    sun.castShadow = true
    sun.shadow.mapSize.set(1024, 1024)
    Object.assign(sun.shadow.camera, { left: -1.8, right: 1.8, top: 1.8, bottom: -1.8, near: 0.5, far: 9 })
    sun.shadow.normalBias = 0.01
    // Both the light and what it shines at, so that the mirror has the shadows on the right side.
    this.world.add(sun, sun.target)
    this.scene.add(this.world)

    const wall = new THREE.Mesh(s.mirrorWall, this.behindColor)
    const frame = new THREE.Mesh(s.frame, new THREE.MeshPhongMaterial({ color: 0xe0a92e, emissive: 0x6b4708, shininess: 80, specular: 0xffffff }))
    frame.position.z = 0.002
    const glass = new THREE.Mesh(s.glass, new THREE.MeshBasicMaterial({ map: s.shine, transparent: true }))
    this.behind.add(wall, frame, glass)
    this.behind.rotation.y = Math.PI
    this.behind.position.z = MIRROR_Z
    this.scene.add(this.behind)
  }

  setPlaces(colors: string[]) {
    for (const p of this.places) {
      this.world.remove(p.group)
      p.dispose()
    }
    this.winner = -1
    this.sample = false
    this.places = colors.map((c) => {
      const p = new Place(c)
      this.world.add(p.group)
      return p
    })
  }

  showSample() {
    this.setPlaces([SAMPLE])
    this.places[0].finish()
    this.sample = true
  }

  setArea(area: Rect) {
    this.area = area
  }

  setCovered(top: number, bottom: number) {
    this.covered = { top, bottom }
  }

  place(i: number) {
    return this.places[i]
  }

  rect(i: number) {
    return this.places[i].rect
  }

  showWinner(i: number) {
    this.winner = i
    this.places[i].finish()
  }

  update(dt: number) {
    const { W, H } = beginFrame(this.renderer)
    const order = this.places.map((_, i) => i).sort((a, b) => Number(a === this.winner) - Number(b === this.winner))
    for (const i of order) {
      const p = this.places[i]
      const won = i === this.winner
      const to = won ? { x: 0, y: 0, w: W, h: H } : cell(this.area, this.places.length, i)
      for (const k of ['x', 'y', 'w', 'h'] as const) p.rect[k] = damp(p.rect[k], to[k], p.placed ? 6 : 1e6, dt)
      p.placed = true
      p.update(dt)
      for (const q of this.places) q.group.visible = q === p
      this.draw(p, H, won)
    }
  }

  private draw({ rect: r, mirror, color }: Place, screenH: number, won: boolean) {
    const x = Math.round(r.x)
    const y = Math.round(r.y)
    const w = Math.max(1, Math.round(r.x + r.w) - x)
    const h = Math.max(1, Math.round(r.y + r.h) - y)
    this.renderer.setViewport(x, screenH - y - h, w, h)
    fillPlace(this.renderer, r, color)
    this.behindColor.color.set(color).multiplyScalar(0.8)

    const { camera } = this
    const turn = smooth(mirror)
    // The mirror doubles the way to the door, so look closer to see the paper just as large.
    const far = CAMERA_Z + 2 * (MIRROR_Z - CAMERA_Z) * turn
    const { top, bottom } = this.covered
    const free = Math.max(h / 2, h - top - bottom)
    const high = won || this.sample ? 1.75 : Math.max((VIEW * h) / free, (0.92 * VIEW * h) / w)
    camera.fov = (2 * Math.atan(high / 2 / far)) / DEG
    camera.aspect = w / h
    camera.position.set(0, 0, CAMERA_Z)
    camera.rotation.set(0, Math.PI * turn, 0)
    // The results are on the left.
    if (won) camera.setViewOffset(w, h, -w * 0.2, 0, w, h)
    else camera.setViewOffset(w, h, 0, (bottom - top) / 2, w, h)
    camera.updateProjectionMatrix()

    if (turn > 0) {
      this.behind.visible = false
      this.world.scale.z = -1
      this.world.position.z = 2 * MIRROR_Z
      this.renderer.render(this.scene, camera)
      this.renderer.clearDepth()
      this.world.scale.z = 1
      this.world.position.z = 0
    }
    this.behind.visible = turn > 0
    this.renderer.render(this.scene, camera)
  }
}
