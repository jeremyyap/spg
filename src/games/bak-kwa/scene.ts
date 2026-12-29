import * as THREE from 'three'
import { beginFrame, cell, damp, type PartyScene, type Rect } from '../../tv/stage'
import { FLIP_MS, SERVE_MS, type Cooked, type Kind, type Move } from './rules'

/** Where the meat lies, on top of the bars. */
const GRILL_Y = 0.62
const PLATE = new THREE.Vector3(2.35, 0, -1.15)
const SMOKE = 12
const FLAMES = 9
/** Heights of the word under a grill and of the name above it, in hundredths of the screen's width. See tv.css. */
const CARD = 3.9
const NAME = 4
/** Whether an arrow could run into the name above it. */
export const isNarrow = (r: Rect, u: number) => r.w < u * 40
/** Where the slice lies. The camera looks here while there is something to do. */
const MEAT = new THREE.Vector3(0, GRILL_Y + 0.1, 0)

/** Fewer players get bigger words. The usual size fits eight. `u` is a hundredth of the screen's width. */
export const cardScale = (r: Rect, u: number) => Math.max(1, Math.min(1.7, r.w / (u * 26), r.h / (u * 22)))
/** Slices on the plate. Any more would leave the picture. */
const MAX_STACK = 22

const LOOK: Record<Kind, { size: number; thick: number; shine: number }> = {
  plain: { size: 1, thick: 0.2, shine: 40 },
  thin: { size: 1.1, thick: 0.08, shine: 40 },
  thick: { size: 0.86, thick: 0.46, shine: 40 },
  sugary: { size: 0.98, thick: 0.2, shine: 160 },
}

const color = (hex: number) => new THREE.Color(hex)
const RAW = color(0xf5aca4)
const PINK = color(0xdf6a58)
const DEEP = color(0xd23f30)
const PERFECT = color(0xc4170f)
const LATE = color(0x5a1c12)
const BURNT = color(0x17110f)

/** What a side looks like before the glow, after no, one or two changes. */
const BEFORE_GLOW = [RAW, PINK, DEEP]
const PERFECT_SIDE: Cooked = { stage: 2, changes: 0 }
const RAW_SIDE: Cooked = { stage: 0, changes: 0 }

const rand = (a: number, b: number) => a + Math.random() * (b - a)
const clamp = (x: number) => Math.max(0, Math.min(1, x))
const smooth = (t: number) => t * t * (3 - 2 * t)

function cookedColor({ stage, changes }: Cooked, out = new THREE.Color()) {
  if (stage < 2) return out.copy(BEFORE_GLOW[changes])
  // Perfect stays the same all the way through, then it turns quickly.
  if (stage < 3) return out.copy(PERFECT)
  return out.lerpColors(LATE, BURNT, smooth(clamp(stage - 3)))
}

/** The middle of a finished side. From perfect on, the picture has its own colours, and this only darkens them. */
const TOASTED = color(0xffffff)
const DARK = color(0x7d5f58)
const CHARRED = color(0x2b2524)
function finish(m: THREE.MeshPhongMaterial, side: Cooked) {
  const { stage } = side
  const done = stage >= 2
  m.map = done ? shared().cooked : shared().meat
  m.bumpMap = shared().cooked
  m.bumpScale = done ? 2.5 : 0
  if (!done) cookedColor(side, m.color)
  else if (stage < 3) m.color.copy(TOASTED)
  else m.color.lerpColors(DARK, CHARRED, smooth(clamp(stage - 3)))
}

/**
 * How a side looks past perfect while it is still on the grill. The TV hears of a
 * flip a moment after it began, so the glow fades first and the meat turns dark
 * only later. Otherwise it would go black under a flip that was in time.
 */
const DARK_FROM = 3.5
const DARK_BY = 3.75
const fading = (stage: number) => clamp((stage - 3) / (DARK_FROM - 3))
function grillColor(cooked: Cooked, out: THREE.Color) {
  const { stage } = cooked
  if (stage < 3) return cookedColor(cooked, out)
  return cookedColor(cooked, out).lerp(PERFECT, 1 - smooth(clamp((stage - DARK_FROM) / (DARK_BY - DARK_FROM))))
}

// ---- Shapes and pictures that every grill shares ----

function paint(size: number, draw: (c: CanvasRenderingContext2D, n: number) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  draw(canvas.getContext('2d')!, size)
  const t = new THREE.CanvasTexture(canvas)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

/** Minced meat pressed flat: light, so that the material's colour can tint it. */
const meatTexture = () => paint(512, (c, n) => {
  c.fillStyle = '#e4dcd8'
  c.fillRect(0, 0, n, n)
  for (let i = 0; i < 2600; i++) {
    c.fillStyle = ['#ffffff66', '#fff1e055', '#7a4a3a44', '#8f5a4a33', '#5a302444'][i % 5]
    c.beginPath()
    c.ellipse(rand(0, n), rand(0, n), rand(3, 15), rand(2, 6), rand(0, 3), 0, 7)
    c.fill()
  }
  // Where it lay on the bars.
  for (let i = 0; i < 6; i++) {
    c.fillStyle = '#2a0f0a38'
    c.fillRect(0, (i + 0.42) * (n / 6), n, n / 26)
  }
})

/** The rough edge all round. It is light, because its colour tells how done the side underneath is. */
const edgeTexture = () => {
  const t = paint(512, (c, n) => {
    c.fillStyle = '#ece4e0'
    c.fillRect(0, 0, n, n)
    const colors = ['#ffffffaa', '#8a5a4a77', '#ffffff88', '#5e342899', '#a9786866']
    for (let i = 0; i < 1500; i++) {
      const [x, y, long, wide, a] = [rand(0, n), rand(0, n), rand(4, 20), rand(3, 9), rand(0, 3)]
      c.fillStyle = colors[i % colors.length]
      // Drawn again past each side, so that the picture repeats without a seam.
      for (const dx of [-n, 0, n]) for (const dy of [-n, 0, n]) {
        c.beginPath()
        c.ellipse(x + dx, y + dy, long, wide, a, 0, 7)
        c.fill()
      }
    }
  })
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  return t
}

/** A cooked side in its own colours: glossy red, with bubbles, bits of fat and char where it touched the bars. */
const cookedTexture = () => paint(512, (c, n) => {
  c.fillStyle = '#a81a10'
  c.fillRect(0, 0, n, n)
  const spots = (count: number, colors: string[], long: number, wide: number) => {
    for (let i = 0; i < count; i++) {
      c.fillStyle = colors[i % colors.length]
      c.beginPath()
      c.ellipse(rand(0, n), rand(0, n), rand(long * 0.3, long), rand(wide * 0.3, wide), rand(0, 3), 0, 7)
      c.fill()
    }
  }
  spots(420, ['#d8351a66', '#7a0f0a66', '#c9281677', '#8c120b66'], 30, 18)
  c.filter = 'blur(5px)'
  for (let i = 0; i < 6; i++) {
    // Each bar left a broken line.
    for (let x = rand(-40, 20); x < n; x += rand(50, 120)) {
      c.fillStyle = '#2a0806b0'
      c.fillRect(x, (i + 0.4) * (n / 6) + rand(-3, 3), rand(30, 95), n / 24)
    }
  }
  spots(26, ['#1e060499', '#33090688'], 26, 15)
  c.filter = 'none'
  spots(520, ['#4d0a0799', '#ef6a2c88', '#5e0d0899', '#ff9a5277'], 8, 4)
  spots(110, ['#ffc48a99', '#ffdcae88'], 6, 2.5)
  // Darker towards the edge.
  c.filter = 'blur(16px)'
  c.strokeStyle = '#2a0705aa'
  c.lineWidth = 34
  c.strokeRect(0, 0, n, n)
})

const coalTexture = () => paint(512, (c, n) => {
  c.fillStyle = '#1b0f0c'
  c.fillRect(0, 0, n, n)
  for (let i = 0; i < 230; i++) {
    const [x, y, r] = [rand(0, n), rand(0, n), rand(14, 34)]
    const g = c.createRadialGradient(x, y, 1, x, y, r)
    const hot = Math.random()
    g.addColorStop(0, hot > 0.6 ? '#ffb347' : hot > 0.25 ? '#ff5a1f' : '#6e2413')
    g.addColorStop(0.55, hot > 0.4 ? '#c92f0c' : '#4a1a10')
    g.addColorStop(1, '#1b0f0c00')
    c.fillStyle = g
    c.beginPath()
    c.arc(x, y, r, 0, 7)
    c.fill()
  }
})

const softTexture = (stops: [number, string][]) => paint(128, (c, n) => {
  const g = c.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2)
  stops.forEach(([at, color]) => g.addColorStop(at, color))
  c.fillStyle = g
  c.fillRect(0, 0, n, n)
})

const flameTexture = () => paint(128, (c, n) => {
  const tongue = (w: number, top: number, color: string) => {
    c.fillStyle = color
    c.beginPath()
    c.moveTo(n / 2, top)
    c.bezierCurveTo(n / 2 + w * 0.3, n * 0.45, n / 2 + w, n * 0.55, n / 2 + w * 0.8, n * 0.82)
    c.bezierCurveTo(n / 2 + w * 0.5, n, n / 2 - w * 0.5, n, n / 2 - w * 0.8, n * 0.82)
    c.bezierCurveTo(n / 2 - w, n * 0.55, n / 2 - w * 0.1, n * 0.5, n / 2, top)
    c.fill()
  }
  c.filter = 'blur(2px)'
  tongue(46, 4, '#f03a12')
  tongue(32, 34, '#ff8a1c')
  tongue(17, 66, '#ffe27a')
})

/** A square that somebody cut by hand. */
function sliceShape(scale: number) {
  const s = new THREE.Shape()
  const corners = 160
  for (let i = 0; i <= corners; i++) {
    const a = ((i % corners) / corners) * Math.PI * 2
    // Between a circle and a square, with a torn edge.
    const square = 1 / (Math.abs(Math.cos(a)) ** 7 + Math.abs(Math.sin(a)) ** 7) ** (1 / 7)
    const r = (square + Math.sin(a * 5 + 1) * 0.014 + Math.sin(a * 11) * 0.012 + Math.sin(a * 19 + 2) * 0.012 + Math.sin(a * 31 + 0.5) * 0.009 + Math.sin(a * 47 + 4) * 0.006) * scale
    if (i) s.lineTo(Math.cos(a) * r, Math.sin(a) * r)
    else s.moveTo(Math.cos(a) * r, Math.sin(a) * r)
  }
  return s
}

/** Flat shapes have to say how the picture lies on them. */
function flat(shape: THREE.Shape) {
  const g = new THREE.ShapeGeometry(shape)
  const at = g.getAttribute('position')
  const uv = g.getAttribute('uv')
  for (let i = 0; i < at.count; i++) uv.setXY(i, at.getX(i) / 2 + 0.5, at.getY(i) / 2 + 0.5)
  return g.rotateX(-Math.PI / 2)
}

/** Spreads the picture once over the top of a slice on the plate. */
const onTop: THREE.UVGenerator = {
  generateTopUV: (_, at, ...corners) => corners.map((i) => new THREE.Vector2(at[i * 3] / 1.12 + 0.5, at[i * 3 + 1] / 1.12 + 0.5)),
  generateSideWallUV: (_, at, ...corners) => {
    const [a, b] = corners
    const along = Math.abs(at[a * 3] - at[b * 3]) > Math.abs(at[a * 3 + 1] - at[b * 3 + 1]) ? 0 : 1
    return corners.map((i) => new THREE.Vector2(at[i * 3 + along], at[i * 3 + 2]))
  },
}

function build() {
  const ring = sliceShape(1)
  ring.holes.push(new THREE.Path(sliceShape(0.84).getPoints()))
  const wall = new THREE.ExtrudeGeometry(sliceShape(1), { depth: 1, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, -0.5, 0)
  return {
    wall,
    face: flat(sliceShape(0.85)),
    rim: flat(ring),
    crumb: new THREE.IcosahedronGeometry(0.026, 0),
    plane: new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    bar: new THREE.CylinderGeometry(0.035, 0.035, 2.72, 8).rotateX(Math.PI / 2),
    stacked: new THREE.ExtrudeGeometry(sliceShape(0.56), { depth: 0.075, bevelEnabled: false, UVGenerator: onTop }).rotateX(-Math.PI / 2),
    plate: new THREE.LatheGeometry([[0, 0.02], [0.6, 0.02], [0.98, 0.14], [0.98, 0.18], [0.62, 0.08], [0, 0.08]].map(([x, y]) => new THREE.Vector2(x, y)), 48),
    meat: meatTexture(),
    cooked: cookedTexture(),
    edge: edgeTexture(),
    coal: coalTexture(),
    glow: softTexture([[0, '#ffd64a'], [0.6, '#ffb000'], [0.78, '#ff900066'], [1, '#ff800000']]),
    smoke: softTexture([[0, '#ffffffcc'], [0.5, '#ffffff55'], [1, '#ffffff00']]),
    flame: flameTexture(),
  }
}
let made: ReturnType<typeof build> | undefined
const shared = () => (made ??= build())

/** The ring that shows the timing, in practice only. */
const ringMaterial = () => new THREE.ShaderMaterial({
  transparent: true,
  depthTest: false,
  uniforms: { at: { value: 0 }, from: { value: 0.5 }, to: { value: 0.7 } },
  vertexShader: 'varying vec2 p; void main() { p = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: /* glsl */ `
    uniform float at, from, to;
    varying vec2 p;
    void main() {
      float turn = fract(atan(p.x, -p.y) / 6.28318 + 1.0);
      bool good = turn > from && turn < to;
      vec3 color = good ? vec3(1.0, 0.75, 0.05) : vec3(0.16, 0.13, 0.14);
      if (turn < at) color = good ? vec3(1.0, 0.95, 0.6) : vec3(1.0, 0.97, 0.91);
      if (abs(turn - at) < 0.012) color = vec3(0.84, 0.14, 0.17);
      gl_FragColor = vec4(color, 0.95);
      #include <colorspace_fragment>
    }`,
})

const AXIS: Record<Exclude<Move, 'lift'>, THREE.Vector3> = {
  away: new THREE.Vector3(-1, 0, 0),
  towards: new THREE.Vector3(1, 0, 0),
  right: new THREE.Vector3(0, 0, -1),
  left: new THREE.Vector3(0, 0, 1),
}
const UP = new THREE.Vector3(0, 1, 0)
const turn = new THREE.Quaternion()
const probe = new THREE.Vector3()

/** One slice of bak kwa. Its edge shows how cooked the side underneath is. */
class Meat {
  readonly group = new THREE.Group()
  /** The turning part, kept apart from where the slice is. */
  private readonly body = new THREE.Group()
  private readonly edge = new THREE.MeshPhongMaterial({ map: shared().edge, bumpMap: shared().edge, bumpScale: 4, emissiveMap: shared().edge, color: RAW, shininess: 60, specular: 0x553333 })
  private readonly faces: THREE.MeshPhongMaterial[] = []
  private readonly wall: THREE.Mesh
  private readonly crumbs: THREE.InstancedMesh
  private readonly lying = new THREE.Quaternion()
  thick = 0.2
  worst = PERFECT_SIDE

  constructor() {
    const s = shared()
    this.wall = new THREE.Mesh(s.wall, this.edge)
    this.body.add(this.wall)
    for (const side of [1, -1]) {
      const m = new THREE.MeshPhongMaterial({ map: s.meat, bumpMap: s.cooked, bumpScale: 0, specular: 0x664444 })
      this.faces.push(m)
      const cap = new THREE.Group()
      cap.add(new THREE.Mesh(s.face, m), new THREE.Mesh(s.rim, this.edge))
      if (side < 0) cap.rotation.x = Math.PI
      cap.userData.side = side
      this.body.add(cap)
    }
    this.crumbs = new THREE.InstancedMesh(s.crumb, new THREE.MeshPhongMaterial({ color: 0xfff3cf, shininess: 200, specular: 0xffffff }), 90)
    this.body.add(this.crumbs)
    this.body.traverse((o) => (o.castShadow = o.receiveShadow = true))
    this.group.add(this.body)
  }

  reset(kind: Kind) {
    const look = LOOK[kind]
    this.thick = look.thick
    this.worst = PERFECT_SIDE
    this.body.scale.set(look.size, 1, look.size)
    this.wall.scale.y = look.thick
    this.edge.shininess = look.shine
    for (const c of this.body.children) if (c.userData.side) c.position.y = c.userData.side * (look.thick / 2 + 0.004)
    for (const f of this.faces) {
      finish(f, RAW_SIDE)
      f.shininess = look.shine
    }
    this.lying.identity()
    this.crumbs.visible = kind === 'sugary'
    if (this.crumbs.visible) {
      const m = new THREE.Matrix4()
      for (let i = 0; i < this.crumbs.count; i++)
        this.crumbs.setMatrixAt(i, m.makeTranslation(rand(-0.88, 0.88), (i % 2 ? 1 : -1) * (look.thick / 2 + 0.015), rand(-0.88, 0.88)))
      this.crumbs.instanceMatrix.needsUpdate = true
    }
  }

  /** The side underneath is done, so its middle takes the colour it reached. */
  bake(side: Cooked) {
    probe.copy(UP).applyQuaternion(this.lying)
    finish(this.faces[probe.y > 0 ? 1 : 0], side)
    if (Math.abs(side.stage - 2.4) > Math.abs(this.worst.stage - 2.4)) this.worst = side
  }

  heat(side: Cooked, glow: number) {
    const { stage } = side
    grillColor(side, this.edge.color)
    this.edge.emissive.setRGB(1, 0.5, 0.05).multiplyScalar(glow * 0.55)
    this.edge.specular.setScalar(stage < 2 || stage >= DARK_FROM ? 0.12 : 0.5)
  }

  turnBy(move: Move, t: number) {
    this.body.quaternion.copy(this.lying)
    if (move !== 'lift') this.body.quaternion.premultiply(turn.setFromAxisAngle(AXIS[move], Math.PI * t))
  }

  land(move: Move) {
    if (move !== 'lift') this.lying.premultiply(turn.setFromAxisAngle(AXIS[move], Math.PI)).normalize()
    this.body.quaternion.copy(this.lying)
  }

  dispose() {
    for (const m of [this.edge, ...this.faces, this.crumbs.material as THREE.Material]) m.dispose()
    this.crumbs.dispose()
  }
}

interface Trip { move: Move; from: number; ms: number; served: boolean; next?: Kind; landed: boolean }

/** One player's grill, with a plate for what is done. */
class Grill {
  readonly group = new THREE.Group()
  private readonly meat = new Meat()
  private readonly glow: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>
  private readonly coals: THREE.MeshBasicMaterial
  private readonly ring: THREE.Mesh<THREE.RingGeometry, THREE.ShaderMaterial>
  private readonly smoke: { sprite: THREE.Sprite; born: number; x: number; thick: number }[] = []
  private readonly flames: { sprite: THREE.Sprite; beat: number }[] = []
  private readonly stack: THREE.Mesh[] = []
  private readonly own: (THREE.BufferGeometry | THREE.Material)[] = []
  private time = rand(0, 9)
  private trip?: Trip
  private stage = 0
  private changes = 0
  private held = 0
  holding = false
  private smokeAt = 0
  readonly rect: Rect = { x: 0, y: 0, w: 0, h: 0 }
  /** The slice's place in `rect`, and how wide it looks there. */
  readonly spot = { x: 0, y: 0, size: 0 }
  placed = false

  constructor(color: string) {
    const s = shared()
    const mesh = (g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => {
      const o = new THREE.Mesh(g, m)
      o.position.set(x, y, z)
      o.castShadow = o.receiveShadow = true
      this.group.add(o)
      this.own.push(m)
      return o
    }
    const box = (w: number, h: number, d: number) => {
      const g = new THREE.BoxGeometry(w, h, d)
      this.own.push(g)
      return g
    }
    const metal = new THREE.MeshPhongMaterial({ color: 0x474046, shininess: 30, specular: 0x555555 })
    const steel = new THREE.MeshPhongMaterial({ color: 0x9a9490, shininess: 90, specular: 0xffffff })
    const floor = new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2)
    this.own.push(floor)
    mesh(floor, new THREE.MeshLambertMaterial({ color })).castShadow = false
    // Four walls around the coals.
    for (const z of [-1.4, 1.4]) mesh(box(3, 0.62, 0.14), metal, 0, 0.31, z)
    for (const x of [-1.45, 1.45]) mesh(box(0.14, 0.62, 2.94), metal, x, 0.31, 0)
    for (const x of [-1.68, 1.68]) mesh(box(0.34, 0.09, 0.9), steel, x, 0.5, 0)
    this.coals = new THREE.MeshBasicMaterial({ map: s.coal })
    const bed = mesh(s.plane, this.coals, 0, 0.3, 0)
    bed.scale.set(2.8, 1, 2.7)
    bed.castShadow = bed.receiveShadow = false
    for (let i = 0; i < 12; i++) mesh(s.bar, steel, -1.3 + i * 0.236, 0.57, 0)

    const plate = mesh(s.plate, new THREE.MeshLambertMaterial({ color: 0xffffff }))
    plate.position.copy(PLATE)

    this.glow = new THREE.Mesh(s.plane, new THREE.MeshBasicMaterial({ map: s.glow, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }))
    this.glow.position.y = GRILL_Y + 0.015
    this.glow.renderOrder = 1
    this.ring = new THREE.Mesh(new THREE.RingGeometry(1.62, 1.86, 72).rotateX(-Math.PI / 2), ringMaterial())
    this.ring.position.y = GRILL_Y + 0.02
    this.ring.renderOrder = 3
    this.ring.visible = false
    this.own.push(this.glow.material, this.ring.material, this.ring.geometry)
    this.group.add(this.glow, this.ring, this.meat.group)

    const sprite = (map: THREE.Texture, order: number, options = {}) => {
      const o = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, ...options }))
      o.visible = false
      o.renderOrder = order
      this.group.add(o)
      this.own.push(o.material)
      return o
    }
    for (let i = 0; i < FLAMES; i++) {
      const f = sprite(s.flame, 4)
      f.center.set(0.5, 0.08)
      const a = (i / FLAMES) * Math.PI * 2
      f.position.set(Math.cos(a) * 0.92, GRILL_Y, Math.sin(a) * 0.92)
      this.flames.push({ sprite: f, beat: rand(8, 13) })
    }
    for (let i = 0; i < SMOKE; i++) this.smoke.push({ sprite: sprite(s.smoke, 5), born: -9, x: 0, thick: 0 })
    this.place('plain')
  }

  /** Puts a new slice on the grill straight away. */
  place(kind: Kind) {
    this.trip = undefined
    this.meat.reset(kind)
    this.stage = 0
    this.meat.land('lift')
  }

  /** How the bottom side looks now. */
  setCooked({ stage, changes }: Cooked) {
    if (this.trip) return
    this.stage = stage
    this.changes = changes
  }

  flip(move: Move, side: Cooked) {
    this.settle()
    this.changes = 0
    this.meat.bake(side)
    this.trip = { move, from: this.time, ms: FLIP_MS, served: false, landed: false }
  }

  serve(move: Move, side: Cooked, next: Kind) {
    this.settle()
    this.changes = 0
    this.meat.bake(side)
    this.trip = { move, from: this.time, ms: SERVE_MS, served: true, next, landed: false }
  }

  /** `range` is when perfect starts and ends, and `at` is now, as parts of the whole ring. */
  setRing(ring?: { at: number; from: number; to: number }) {
    this.ring.visible = !!ring && !this.trip
    if (ring) for (const k of ['at', 'from', 'to'] as const) this.ring.material.uniforms[k].value = ring[k]
  }

  /** Finishes a move at once, in case the next one is already here. */
  private settle() {
    const p = this.trip
    if (!p) return
    if (!p.served) this.meat.land(p.move)
    else {
      if (!p.landed) this.pile()
      this.meat.reset(p.next!)
    }
    this.trip = undefined
    this.stage = 0
  }

  /** Adds this slice to the plate. */
  pile() {
    if (this.stack.length >= MAX_STACK) return
    const shade = 0.78 + (this.stack.length % 2) * 0.16
    const top = new THREE.MeshPhongMaterial({ shininess: 60, specular: 0x664444 })
    finish(top, this.meat.worst)
    top.color.multiplyScalar(shade)
    const side = new THREE.MeshPhongMaterial({ map: shared().edge, bumpMap: shared().edge, bumpScale: 4, color: cookedColor(this.meat.worst).multiplyScalar(shade), shininess: 60, specular: 0x664444 })
    const o = new THREE.Mesh(shared().stacked, [top, side])
    o.position.copy(PLATE).add(new THREE.Vector3(rand(-0.05, 0.05), 0.09 + this.stack.length * 0.082, rand(-0.05, 0.05)))
    // A quarter turn or more, so that no two look the same.
    o.rotation.y = rand(-0.35, 0.35) + Math.floor(rand(0, 4)) * (Math.PI / 2)
    o.castShadow = o.receiveShadow = true
    this.own.push(top, side)
    this.stack.push(o)
    this.group.add(o)
  }

  update(dt: number) {
    this.time += dt
    const lift = this.meat.thick / 2 + GRILL_Y
    const { group } = this.meat
    this.held = damp(this.held, this.holding && !this.trip ? 1 : 0, 14, dt)
    group.position.set(0, lift + this.held * 0.45, 0)
    group.scale.setScalar(1)
    const p = this.trip
    if (p) {
      const ms = (this.time - p.from) * 1000
      if (!p.served) {
        const t = clamp(ms / p.ms)
        this.meat.turnBy(p.move, smooth(t))
        group.position.y += Math.sin(t * Math.PI) * 1.35
        this.stage = Math.max(0, this.stage - dt * 12)
      } else {
        const out = clamp(ms / 500)
        if (out < 1) {
          this.meat.turnBy(p.move, smooth(out))
          group.position.lerp(probe.copy(PLATE).setY(0.2 + this.stack.length * 0.082), smooth(out))
          group.position.y += Math.sin(out * Math.PI) * 1.3
          group.scale.setScalar(1 - 0.44 * smooth(out))
        } else {
          if (!p.landed) {
            p.landed = true
            this.pile()
            this.meat.reset(p.next!)
            this.meat.land('lift')
            this.stage = 0
          }
          const fall = clamp((ms - 540) / 340)
          group.position.y += (1 - fall * fall) * 5
        }
      }
      if (ms >= p.ms) this.settle()
    }

    const cooking = !this.trip
    const glow = cooking && this.stage >= 2 ? 1 - fading(this.stage) : 0
    const pulse = 0.85 + 0.15 * Math.sin(this.time * 14)
    this.meat.heat({ stage: this.stage, changes: this.changes }, glow * pulse)
    this.glow.material.opacity = glow * pulse * (1 - this.held * 0.5)
    this.glow.visible = glow > 0
    this.glow.scale.setScalar(3.35)
    this.coals.color.setScalar(0.85 + 0.15 * Math.sin(this.time * 2.3) * Math.sin(this.time * 3.7))
    this.updateSmoke(cooking)

    const fire = cooking && this.stage >= 3.85 ? 1 : 0
    for (const { sprite, beat } of this.flames) {
      sprite.visible = fire > 0
      const h = 0.85 + 0.3 * Math.sin(this.time * beat) + 0.15 * Math.sin(this.time * beat * 2.3)
      sprite.scale.set(0.62, h * 1.15, 1)
    }
  }

  private updateSmoke(cooking: boolean) {
    // A wisp all the time it cooks, so that it is no sign of the glow, and a lot once it is overdone.
    const often = !cooking ? 0 : this.stage >= DARK_FROM ? 9 : 1.2
    const dark = this.stage >= DARK_FROM
    if (often && this.time > this.smokeAt) {
      this.smokeAt = this.time + 1 / often
      const s = this.smoke.reduce((a, b) => (a.born < b.born ? a : b))
      s.born = this.time
      s.x = rand(-0.8, 0.8)
      s.thick = dark ? 0.62 : 0.22
      s.sprite.material.color.setHex(dark ? 0x4c4648 : 0xffffff)
      s.sprite.position.z = rand(-0.8, 0.5)
    }
    for (const s of this.smoke) {
      const t = (this.time - s.born) / 1.3
      s.sprite.visible = t < 1
      s.sprite.position.x = s.x + Math.sin(t * 3 + s.x * 9) * 0.15
      s.sprite.position.y = GRILL_Y + 0.25 + t * 1.7
      s.sprite.scale.setScalar(0.5 + t * 1.1)
      s.sprite.material.opacity = Math.sin(clamp(t) * Math.PI) * s.thick
    }
  }

  dispose() {
    this.meat.dispose()
    for (const o of this.own) o.dispose()
  }
}

/** Draws every grill in its own part of the screen. */
export class BakKwaScene implements PartyScene {
  private readonly scene = new THREE.Scene()
  private readonly camera = new THREE.PerspectiveCamera(28, 1, 0.5, 90)
  private grills: Grill[] = []
  private area: Rect = { x: 0, y: 0, w: 1, h: 1 }
  private winner = -1
  private spin = 0
  private cues = 0
  private room = 0

  constructor(private readonly renderer: THREE.WebGLRenderer) {
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0xd9c9b4, 2.1))
    const sun = new THREE.DirectionalLight(0xfff3dc, 1.9)
    sun.position.set(-4.5, 9, 4)
    sun.castShadow = true
    sun.shadow.mapSize.set(1024, 1024)
    Object.assign(sun.shadow.camera, { left: -4.5, right: 4.5, top: 4.5, bottom: -4.5, near: 1, far: 22 })
    sun.shadow.normalBias = 0.03
    this.scene.add(sun)
  }

  setPlaces(colors: string[]) {
    for (const g of this.grills) {
      this.scene.remove(g.group)
      g.dispose()
    }
    this.grills = []
    this.winner = -1
    colors.forEach((c) => this.addPlace(c))
  }

  private addPlace(color: string) {
    const g = new Grill(color)
    this.grills.push(g)
    this.scene.add(g.group)
  }

  showSample() {
    this.setPlaces(['#0f8a84'])
    this.grills[0].setCooked({ stage: 2.5, changes: 0 })
    for (let i = 0; i < 5; i++) this.grills[0].pile()
  }

  setArea(area: Rect) {
    this.area = area
  }

  /** Moves close to each grill, with room for the arrows and the word that say what to do. */
  setCues(on: boolean) {
    this.cues = on ? 1 : 0
  }

  grill(i: number) {
    return this.grills[i]
  }

  showWinner(i: number) {
    this.winner = i
    this.spin = 0
    for (const g of this.grills) {
      g.setRing()
      g.holding = false
    }
  }

  rect(i: number) {
    return this.grills[i].rect
  }

  /** Where the slice lies in its part of the screen, and how wide it looks. */
  meat(i: number) {
    return this.grills[i].spot
  }

  update(dt: number) {
    const { W, H } = beginFrame(this.renderer)
    this.spin += dt
    this.room = damp(this.room, this.cues, 5, dt)
    const order = this.grills.map((_, i) => i).sort((a, b) => Number(a === this.winner) - Number(b === this.winner))
    for (const i of order) {
      const g = this.grills[i]
      const won = i === this.winner
      const to = won ? { x: 0, y: 0, w: W, h: H } : cell(this.area, this.grills.length, i)
      for (const k of ['x', 'y', 'w', 'h'] as const) g.rect[k] = damp(g.rect[k], to[k], g.placed ? 6 : 1e6, dt)
      g.placed = true
      g.update(dt)
      for (const q of this.grills) q.group.visible = q === g
      this.draw(g, H, won, won ? 0 : this.room, Math.min(W / 100, H * 0.0178))
    }
  }

  /** `close` goes from 0, the whole table, to 1, only the grill with its arrows. */
  private draw({ rect: r, spot }: Grill, screenH: number, won: boolean, close: number, u: number) {
    const x = Math.round(r.x)
    const y = Math.round(r.y)
    const w = Math.max(1, Math.round(r.x + r.w) - x)
    const h = Math.max(1, Math.round(r.y + r.h) - y)
    this.renderer.setViewport(x, screenH - y - h, w, h)
    this.renderer.setScissor(x, screenH - y - h, w, h)

    const aspect = w / h
    const tan = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2))
    // Wide enough for the grill and the plate, tall enough for a slice in the air.
    let d = Math.max(2.7 / (tan * aspect), 2.45 / tan) * (won ? 1.3 : 1)
    const pitch = won ? 0.6 : 0.8
    const yaw = won ? Math.sin(this.spin * 0.35) * 0.45 : 0
    const at = new THREE.Vector3(won ? 0.9 - 2.3 * Math.min(1, aspect / 1.7) : 0.52, 0.35, won ? 0 : 0.42)
    // Close up, the plate may leave the picture. The arrows reach 2.1 above the slice, and the grill 1.5 below it.
    const top = isNarrow(r, u) ? NAME * u : u * 0.6
    const px = Math.min(w / 4.1, (h - top - CARD * u * cardScale(r, u)) / 3.6)
    d += (h / (2 * tan * px) - d) * close
    at.lerp(MEAT, close)
    this.camera.aspect = aspect
    this.camera.position.set(
      at.x + Math.sin(yaw) * Math.cos(pitch) * d,
      at.y + Math.sin(pitch) * d,
      at.z + Math.cos(yaw) * Math.cos(pitch) * d)
    this.camera.lookAt(at)
    if (close) this.camera.setViewOffset(w, h, 0, (h / 2 - top - 2.1 * px) * close, w, h)
    else this.camera.clearViewOffset()
    this.camera.updateProjectionMatrix()
    this.camera.updateMatrixWorld()
    const side = probe.copy(MEAT).setX(1).project(this.camera).x
    probe.copy(MEAT).project(this.camera)
    Object.assign(spot, { x: ((probe.x + 1) / 2) * w, y: ((1 - probe.y) / 2) * h, size: (side - probe.x) * w })
    this.renderer.clearDepth()
    this.renderer.render(this.scene, this.camera)
  }
}
