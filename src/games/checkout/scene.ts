import * as THREE from 'three'
import type { Quat } from '../../shared/quat'
import { clamp, smooth } from '../../shared/maths'
import { SplitScene, type Place, type View } from '../../tv/split'
import { damp } from '../../tv/stage'
import { paintCode, paintFront, paintSide, paintWrap } from './art'
import { PRODUCTS, type Product } from './products'
import { SIDES, type Item } from './rules'
import { BUNCH, leafOutline, VEGETABLES } from './vegetables'

const LEAVE_S = 0.42
const ARRIVE_S = 0.2
const CODE = { w: 0.66, h: 0.44 }
/** The scanner stands behind the item and looks at the player. */
const SCANNER_Z = -1.75
/** Where the shopping bag stands on the counter. */
const BAG = new THREE.Vector3(1.68, -1.55, -0.25)
const BAG_SIZE = { w: 1.05, h: 1, d: 0.62 }
/** The winner's shopping: how big it is, and how far apart. */
const PILE = { scale: 0.62, across: 0.95, back: 0.95 }
const chip = new THREE.TetrahedronGeometry(0.08)
const BAG_CLOTH = '#14784a'

const std = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ roughness: 0.62, ...o })

function picture(w: number, h: number, draw: (c: CanvasRenderingContext2D, w: number, h: number) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(w)
  canvas.height = Math.round(h)
  draw(canvas.getContext('2d')!, canvas.width, canvas.height)
  const t = new THREE.CanvasTexture(canvas)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

// ---- Models that all the checkouts share. Each is made when it is first needed ----

const products = new Map<number, THREE.Object3D>()
const vegetables = new Map<number, THREE.Object3D>()

function shadowed(o: THREE.Object3D) {
  o.traverse((m) => (m.castShadow = true))
  return o
}

function boxModel(p: Product) {
  const [w, h, d] = p.size
  const px = 260
  const front = std({ map: picture(w * px, h * px, (c, a, b) => paintFront(c, a, b, p)) })
  const side = (table: boolean) => std({ map: picture(d * px, h * px, (c, a, b) => paintSide(c, a, b, p, table)) })
  const lid = std({ color: p.color })
  return new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [side(true), side(false), lid, lid, front, front])
}

function canModel(p: Product) {
  const [w, h] = p.size
  const tin = std({ color: '#c9ccd1', roughness: 0.3, metalness: 0.55 })
  const label = std({ map: picture(1024, (1024 * h) / (Math.PI * w), (c, a, b) => paintWrap(c, a, b, p)) })
  const g = new THREE.Group()
  // Turned so that one of the names is in front.
  const wrap = new THREE.Mesh(new THREE.CylinderGeometry(w / 2, w / 2, h * 0.94, 48, 1, true).rotateY(-Math.PI / 2), label)
  const body = new THREE.Mesh(new THREE.CylinderGeometry(w / 2 - 0.02, w / 2 - 0.02, h, 48), tin)
  g.add(wrap, body)
  for (const y of [-1, 1]) {
    const rim = new THREE.Mesh(new THREE.TorusGeometry(w / 2 - 0.01, 0.025, 10, 48).rotateX(Math.PI / 2), tin)
    rim.position.y = (y * h) / 2
    g.add(rim)
  }
  return g
}

function bottleModel(p: Product) {
  const [w, h] = p.size
  const r = w / 2
  const g = new THREE.Group()
  const outline = [[0, 0], [r * 0.92, 0], [r, 0.05], [r, h * 0.6], [r * 0.9, h * 0.68], [r * 0.42, h * 0.8], [r * 0.38, h * 0.95], [0, h * 0.95]]
  const glass = new THREE.Mesh(new THREE.LatheGeometry(outline.map(([x, y]) => new THREE.Vector2(x, y - h / 2)), 40), std({ color: '#4a2412', roughness: 0.18 }))
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.44, r * 0.48, h * 0.06, 20), std({ color: '#d9a92b', roughness: 0.3, metalness: 0.5 }))
  cap.position.y = h * 0.47
  const tall = h * 0.46
  const label = new THREE.Mesh(new THREE.CylinderGeometry(r + 0.006, r + 0.006, tall, 40, 1, true).rotateY(-Math.PI / 2),
    std({ map: picture(1024, (1024 * tall) / (Math.PI * w), (c, a, b) => paintWrap(c, a, b, p)) }))
  label.position.y = -h * 0.19
  g.add(glass, cap, label)
  return g
}

/** A point on a packet that is full of air. `x` and `y` go from -1 to 1, and `crushed` is how crumpled it is. */
function onPacket([w, h, d]: Product['size'], x: number, y: number, side: number, crushed: number): [number, number, number] {
  const full = (1 - x ** 4) * (1 - y ** 4)
  const fold = Math.sin(x * 5.3 + y * 7.1) + Math.sin(x * 11.7 - y * 4.3 + side) + Math.sin(y * 13.1 + x * 3.7)
  const k = 1 - 0.2 * crushed
  return [
    (x * w * k) / 2 + crushed * 0.05 * Math.sin(y * 9 + side) * (1 - x * x),
    (y * h * k) / 2 + crushed * 0.05 * Math.sin(x * 8),
    side * (0.012 + (d / 2) * full * (1 - 0.45 * crushed)) + crushed * 0.075 * fold * (1 - 0.5 * Math.abs(x)),
  ]
}

/** Part of one side of a packet, which can crumple. `u` and `v` are how far it reaches, from the middle. */
function packetSide(p: Product, side: number, u = 1, v = 1, out = 0) {
  const g = new THREE.PlaneGeometry(2, 2, 26, 26)
  const at = g.getAttribute('position')
  const crushed = at.clone()
  for (let i = 0; i < at.count; i++) {
    // The back is seen from behind.
    const [x, y] = [at.getX(i) * u * side, at.getY(i) * v]
    for (const [to, c] of [[at, 0], [crushed, 1]] as const) {
      const [a, b, e] = onPacket(p.size, x, y, side, c)
      to.setXYZ(i, a, b, e + side * out)
    }
  }
  g.computeVertexNormals()
  const other = g.clone().setAttribute('position', crushed)
  other.computeVertexNormals()
  // How much of the crumpled one there is, is up to the mesh.
  g.morphAttributes.position = [crushed]
  g.morphAttributes.normal = [other.getAttribute('normal')]
  return g
}

function packetModel(p: Product) {
  const [w, h] = p.size
  const foil = std({ map: picture(w * 260, h * 260, (c, a, b) => paintFront(c, a, b, p)), roughness: 0.32, side: THREE.DoubleSide })
  const g = new THREE.Group()
  g.add(new THREE.Mesh(packetSide(p, 1), foil), new THREE.Mesh(packetSide(p, -1), foil))
  return g
}

const MODELS = { box: boxModel, can: canModel, packet: packetModel, bottle: bottleModel }

const productModel = (i: number) => {
  if (!products.has(i)) products.set(i, shadowed(MODELS[PRODUCTS[i].shape](PRODUCTS[i])))
  return products.get(i)!.clone()
}

/** Ice all around something from the freezer. */
function iceShape({ shape, size: [w, h, d] }: Product) {
  const g = shape === 'can' ? new THREE.CylinderGeometry(w / 2 + 0.07, w / 2 + 0.07, h + 0.14, 22, 6) : new THREE.BoxGeometry(w + 0.14, h + 0.14, d + 0.14, 8, 8, 5)
  const at = g.getAttribute('position')
  for (let i = 0; i < at.count; i++) {
    const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)]
    // It only depends on the place, so that the edges stay closed.
    const k = 1 + 0.045 * Math.sin(x * 9 + y * 5) * Math.sin(z * 11 - y * 8) + 0.03 * Math.sin(x * 17 - z * 13 + y * 19)
    at.setXYZ(i, x * k, y * k, z * k)
  }
  g.computeVertexNormals()
  return g
}

const HIGH = 1.75
function vegModel(i: number) {
  const had = vegetables.get(i)
  if (had) return had.clone()
  const v = VEGETABLES[i]
  const shape = new THREE.Shape(leafOutline(v).map(([x, y]) => new THREE.Vector2(x * v.long * HIGH, y * v.long * HIGH)))
  const leaf = new THREE.ExtrudeGeometry(shape, { depth: 0.012, bevelEnabled: false })
  // Leaves hang over a little, and fold along the middle.
  const at = leaf.getAttribute('position')
  for (let k = 0; k < at.count; k++) {
    const y = at.getY(k)
    at.setZ(k, at.getZ(k) + Math.abs(at.getX(k)) * 0.35 - (y / HIGH) ** 2 * 0.5)
  }
  leaf.computeVertexNormals()
  const green = std({ color: v.leaf, side: THREE.DoubleSide })
  const stem = std({ color: v.stem })
  const vein = std({ color: v.vein })
  const stalk = new THREE.CylinderGeometry((v.thick * HIGH) / 2.6, (v.thick * HIGH) / 2, v.bare * HIGH + 0.08, 12)
  const line = new THREE.CylinderGeometry(0.006, 0.012 + v.thick * 0.12, v.long * HIGH * 0.75, 8)
  const bloom = new THREE.SphereGeometry(0.055, 12, 8)
  const g = new THREE.Group()
  // Two rounds of the bunch, so that it is as full from every side.
  ;[...BUNCH, ...BUNCH.map((b) => ({ ...b, round: b.round + 145, tall: b.tall * 0.92 }))].forEach(({ lean, tall, round }, k) => {
    const s = new THREE.Group()
    const one = new THREE.Mesh(stalk, stem)
    one.position.y = (v.bare * HIGH) / 2
    const blade = new THREE.Mesh(leaf, green)
    blade.position.y = v.bare * HIGH
    const middle = new THREE.Mesh(line, vein)
    middle.position.set(0, (v.bare + v.long * 0.36) * HIGH, 0.012)
    middle.rotation.x = -0.16
    s.add(one, blade, middle)
    if (v.flowers && k % 3 === 1)
      for (const [x, y, z] of [[-0.05, 0, 0], [0.05, 0.01, 0.02], [0, 0.06, -0.02], [0, 0.02, 0.06]]) {
        const f = new THREE.Mesh(bloom, std({ color: v.flowers }))
        f.position.set(x, (v.bare + v.long * 0.98) * HIGH + y, z)
        s.add(f)
      }
    // Leaning out, each in its own direction.
    s.scale.setScalar(tall)
    s.rotation.set((7 + Math.abs(lean) * 0.75) * THREE.MathUtils.DEG2RAD, 0, 0)
    const around = new THREE.Group()
    around.rotation.y = round * THREE.MathUtils.DEG2RAD
    around.add(s)
    g.add(around)
  })
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.13 + v.thick * 0.9, 0.03, 10, 32).rotateX(Math.PI / 2), std({ color: '#d7232b' }))
  band.position.y = 0.32
  g.add(band)
  g.position.y = -HIGH * 0.47
  const all = new THREE.Group()
  all.add(g)
  vegetables.set(i, shadowed(all))
  return all.clone()
}

/** A reusable shopping bag: a box of cloth, open at the top, that is a little wider there. */
function bagShape() {
  const { w, h, d } = BAG_SIZE
  const g = new THREE.BoxGeometry(w, h, d, 10, 10, 6)
  const at = g.getAttribute('position')
  for (let i = 0; i < at.count; i++) {
    const [x, y, z] = [at.getX(i) / w, at.getY(i) / h + 0.5, at.getZ(i) / d]
    // The sides fold in, and the front hangs loosely between its corners.
    const middle = Math.cos(z * Math.PI) * Math.sin(y * Math.PI * 0.5)
    const loose = 0.05 * Math.cos(x * Math.PI) * Math.sin(y * Math.PI) + 0.012 * Math.sin(x * 17 + y * 6)
    at.setXYZ(i,
      x * w * (0.9 + 0.12 * y - 0.13 * middle * Math.abs(x) * 2),
      y * h - 0.035 * y * Math.cos(x * Math.PI),
      z * d * (0.92 + 0.1 * y) + Math.sign(z) * loose)
  }
  // Without the side on top, which is the third of six.
  const top = g.groups[2]
  const index = [...g.getIndex()!.array]
  index.splice(top.start, top.count)
  g.setIndex(index)
  g.clearGroups()
  g.computeVertexNormals()
  return g
}

/** A handle of the bag: a flat band that stands up in an arch. */
function handleShape() {
  const { w, h } = BAG_SIZE
  const reach = w * 0.3
  const arch = (r: number, up: number) => Array.from({ length: 25 }, (_, i) => {
    const a = Math.PI - (i / 24) * Math.PI
    return new THREE.Vector2(Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.7 * r, Math.sin(a) * up)
  })
  const foot = -h * 0.95
  const outside = [new THREE.Vector2(-reach - 0.05, foot), ...arch(reach + 0.05, 0.44), new THREE.Vector2(reach + 0.05, foot)]
  const inside = [new THREE.Vector2(reach - 0.05, foot), ...arch(reach - 0.05, 0.35).reverse(), new THREE.Vector2(-reach + 0.05, foot)]
  return new THREE.ExtrudeGeometry(new THREE.Shape([...outside, ...inside]), { depth: 0.025, bevelEnabled: false })
}

/** The words on the front. */
const bagPicture = () => picture(512, 512, (c, w, h) => {
  c.fillStyle = BAG_CLOTH
  c.fillRect(0, 0, w, h)
  // A coarse weave.
  c.fillStyle = '#ffffff0d'
  for (let i = 0; i < w; i += 8) {
    c.fillRect(i, 0, 3, h)
    c.fillRect(0, i, w, 3)
  }
  c.fillStyle = '#ffffff'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.font = "900 100px 'Archivo Variable', sans-serif"
  c.fillText('BYO', w / 2, h * 0.46, w * 0.44)
  c.fillText('BAG', w / 2, h * 0.65, w * 0.44)
})

function build() {
  const code = (sticker: boolean) => std({ map: picture(384, 256, (c, w, h) => paintCode(c, w, h, sticker)) })
  const red = picture(256, 256, (c, w) => {
    const g = c.createRadialGradient(w / 2, w / 2, w * 0.12, w / 2, w / 2, w / 2)
    g.addColorStop(0, '#ffffffff')
    g.addColorStop(0.45, '#ffffff88')
    g.addColorStop(1, '#ffffff00')
    c.fillStyle = g
    c.fillRect(0, 0, w, w)
  })
  return { code: code(false), sticker: code(true), red, bag: bagPicture() }
}
let made: ReturnType<typeof build> | undefined
const shared = () => (made ??= build())

/** A barcode for one side of a product: flat, or bent around a can. */
function codeOn(p: Product, side: number, sticker: boolean) {
  const [w, h, d] = p.size
  const n = new THREE.Vector3(...SIDES[side])
  const lid = side >= 4
  if (p.shape === 'packet') return new THREE.Mesh(packetSide(p, side ? -1 : 1, 0.5, 0.28, 0.012), shared().code)
  const material = sticker ? shared().sticker : shared().code
  if (p.shape !== 'box' && !lid) {
    const r = w / 2 + 0.012
    // Smaller on a bottle, so that it doesn't go halfway round.
    const k = p.shape === 'bottle' ? 0.8 : 1
    const a = (CODE.w * k) / r
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, CODE.h * k, 20, 1, true, -a / 2, a), material)
    if (p.shape === 'bottle') m.position.y = -h * 0.19
    m.rotation.y = Math.atan2(n.x, n.z)
    return m
  }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(CODE.w, CODE.h), material)
  m.position.copy(n).multiply(new THREE.Vector3(w / 2, h / 2 + (p.shape === 'can' ? 0.02 : 0), d / 2)).addScaledVector(n, 0.008)
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n)
  return m
}

/** One player's checkout. The item is in the middle, and turns with their phone. */
export class Checkout implements Place {
  readonly group = new THREE.Group()
  /** How the phone is turned. */
  aim: Quat = [0, 0, 0, 1]
  /** How bright the scanner's light is, from 0 to 1. */
  glow = 0
  private readonly holder = new THREE.Group()
  private readonly bag: THREE.Mesh
  /** The bag gives a little when something drops in. */
  private drop = 0
  private item?: THREE.Object3D
  /** What an extra move changes on the item: its ice, its creases, and barcodes that can't be read yet. */
  private ice?: THREE.Mesh
  private creased: THREE.Mesh[] = []
  private codes: THREE.Object3D[] = []
  private crushed = 0
  private crushedTo = 0
  private chips: { o: THREE.Mesh; v: THREE.Vector3; t: number }[] = []
  /** Someone has to come and look at the beer. */
  waiting = false
  private readonly lamp: THREE.MeshStandardMaterial
  /** What this player has bought, for the results. */
  haul: Item[] = []
  private pile: { o: THREE.Object3D; y: number }[] = []
  /** Everything that makes way for the haul. */
  private readonly scanner = new THREE.Group()
  private age = 0
  private leaving: { o: THREE.Object3D; t: number }[] = []
  private readonly glass = std({ color: '#30070a', emissive: '#ff1c1c', emissiveIntensity: 0.2, roughness: 0.2 })
  private readonly halo: THREE.SpriteMaterial
  private readonly beam = new THREE.MeshBasicMaterial({ color: '#ff3a30' })
  private lit = 0
  private beep = 0
  private blink = 0
  private spin = 0
  private turning = false
  won = false
  private wonFor = 0
  /** How many go next to each other, and behind each other. */
  pileSize = { cols: 1, rows: 1 }

  constructor(color: string) {
    const g = this.group
    const base = new THREE.Color(color)
    const add = (geometry: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D = g) => {
      const m = new THREE.Mesh(geometry, material)
      m.position.set(x, y, z)
      m.castShadow = m.receiveShadow = true
      parent.add(m)
      return m
    }
    const wall = add(new THREE.PlaneGeometry(40, 24), std({ color: base }), 0, 0, -4)
    wall.castShadow = false
    const top = add(new THREE.BoxGeometry(40, 0.3, 9), std({ color: base.clone().lerp(new THREE.Color('#fff8e9'), 0.45) }), 0, -1.7, 0)
    top.castShadow = false

    const dark = std({ color: '#2b2a30', roughness: 0.45 })
    const steel = std({ color: '#d9dce0', roughness: 0.35, metalness: 0.4 })
    const s = this.scanner
    g.add(s)
    add(new THREE.BoxGeometry(2.9, 2.75, 0.4), dark, 0, 0.12, SCANNER_Z - 0.24, s)
    add(new THREE.BoxGeometry(3.3, 0.32, 1.1), steel, 0, -1.4, SCANNER_Z, s)
    const window = add(new THREE.PlaneGeometry(2.55, 2.4), this.glass, 0, 0.12, SCANNER_Z, s)
    // The light that calls for help.
    this.lamp = std({ color: '#6b4a12', emissive: '#ffb000', emissiveIntensity: 0, roughness: 0.3 })
    add(new THREE.CylinderGeometry(0.035, 0.035, 0.1, 10), steel, 1.2, 1.54, SCANNER_Z - 0.2, s)
    add(new THREE.CylinderGeometry(0.13, 0.13, 0.22, 24), this.lamp, 1.2, 1.7, SCANNER_Z - 0.2, s)
    window.castShadow = false
    for (const [w, h, a] of [[2.4, 0.035, 0], [2.4, 0.035, 0.62], [2.4, 0.035, -0.62], [2.1, 0.035, Math.PI / 2]]) {
      const line = new THREE.Mesh(new THREE.PlaneGeometry(w, h), this.beam)
      line.position.set(0, 0.12, SCANNER_Z + 0.012)
      line.rotation.z = a
      s.add(line)
    }
    this.halo = new THREE.SpriteMaterial({ map: shared().red, color: '#ff2a1e', blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 })
    const halo = new THREE.Sprite(this.halo)
    halo.scale.setScalar(3.9)
    halo.position.z = -1.45
    s.add(halo)

    // The bagging area.
    this.bag = add(bagShape(), std({ map: shared().bag, side: THREE.DoubleSide, roughness: 0.9 }), BAG.x, BAG.y, BAG.z)
    const strap = std({ color: '#fff8e9', roughness: 0.9 })
    const band = handleShape()
    for (const side of [1, -1]) {
      // Sewn onto the cloth, and leaning a little towards each other above it.
      const handle = add(band, strap, 0, BAG_SIZE.h, side * BAG_SIZE.d * 0.53, this.bag)
      handle.rotation.x = -side * 0.045
      handle.position.z += side * 0.04 - 0.0125
    }
    this.bag.rotation.y = -0.22
    g.add(this.holder)
  }

  /** The next item comes up, and the last one goes into the bag. */
  deal(item: Item, codes?: { code: number; sticker?: number }) {
    this.clear()
    this.waiting = false
    this.ice = undefined
    this.creased = []
    this.codes = []
    this.crushed = this.crushedTo = 0
    const o = new THREE.Group()
    if (item.kind === 'veg') o.add(vegModel(item.veg))
    else {
      const p = PRODUCTS[item.product]
      o.add(productModel(item.product))
      if (codes) {
        this.codes.push(codeOn(p, codes.code, false))
        if (codes.sticker !== undefined) this.codes.push(codeOn(p, codes.sticker, true))
        o.add(...this.codes)
      }
      if (p.extra === 'shake') {
        this.ice = new THREE.Mesh(iceShape(p), std({ color: '#dff3ff', roughness: 0.25, transparent: true, opacity: 0.86, flatShading: true }))
        o.add(this.ice)
        for (const c of this.codes) c.visible = false
      }
      if (p.extra === 'smooth') {
        this.crushed = this.crushedTo = 1
        o.traverse((m) => m instanceof THREE.Mesh && m.morphTargetInfluences && this.creased.push(m))
      }
    }
    o.quaternion.set(...this.aim)
    this.item = o
    this.age = 0
    this.holder.add(o)
  }

  /** Into the bag. */
  clear() {
    if (this.item) this.leaving.push({ o: this.item, t: 0 })
    this.item = undefined
  }

  /** How much of the extra move is done, from 0 to 1. */
  work(part: number) {
    if (this.creased.length) this.crushedTo = 1 - part
    if (!this.ice) return
    const material = this.ice.material as THREE.MeshStandardMaterial
    material.opacity = 0.86 * (1 - part * 0.6)
    for (let k = 0; k < 7; k++) {
      const o = new THREE.Mesh(chip, material)
      const v = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.3, Math.random() - 0.3).multiplyScalar(5)
      o.position.copy(v).multiplyScalar(0.12)
      o.scale.setScalar(0.5 + Math.random())
      this.holder.add(o)
      this.chips.push({ o, v, t: 0 })
    }
    if (part < 1) return
    this.ice.removeFromParent()
    this.ice = undefined
    for (const c of this.codes) c.visible = true
  }

  scanned() {
    this.beep = 1
  }

  /** One item goes round slowly, on the title screen. */
  sample() {
    this.turning = true
    this.deal({ kind: 'scan', product: 4, far: false, sticker: true }, { code: 2, sticker: 0 })
  }

  /** Everything they bought, on the counter: the tall things at the back. */
  celebrate() {
    this.won = true
    this.wonFor = 0
    this.clear()
    this.scanner.visible = false
    const things = this.haul.map((item) => {
      const veg = item.kind === 'veg'
      return { o: veg ? vegModel(item.veg) : productModel(item.product), tall: veg ? HIGH : PRODUCTS[item.product].size[1] }
    }).sort((a, b) => b.tall - a.tall)
    const cols = Math.max(3, Math.ceil(Math.sqrt(things.length * 1.3)))
    const rows = Math.max(1, Math.ceil(things.length / cols))
    this.pileSize = { cols, rows }
    things.forEach(({ o, tall }, i) => {
      const row = Math.floor(i / cols)
      const inRow = Math.min(cols, things.length - row * cols)
      const y = -1.55 + (tall / 2) * PILE.scale
      o.scale.setScalar(PILE.scale)
      o.rotation.y = Math.sin(i * 2.4) * 0.28
      o.position.set(((i % cols) - (inRow - 1) / 2) * PILE.across, y, (row - (rows - 1) / 2) * PILE.back)
      o.visible = false
      this.pile.push({ o, y })
      this.holder.add(o)
    })
    this.bag.position.set((cols / 2) * PILE.across + 0.35, BAG.y, 0)
  }

  update(dt: number) {
    if (this.won) {
      this.wonFor += dt
      this.pile.forEach(({ o, y }, i) => {
        const t = clamp((this.wonFor - 0.35 - i * 0.07) / 0.3)
        o.visible = t > 0
        o.position.y = y + (1 - t * t) * 1.6
      })
    }
    if (this.turning) {
      this.spin += dt * 0.7
      this.aim = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.15, this.spin, 0)).toArray() as Quat
      this.glow = 0.35
    }
    if (this.item) {
      this.age += dt
      // Between two messages from the phone it keeps moving.
      this.item.quaternion.slerp(new THREE.Quaternion(...this.aim), 1 - Math.exp(-28 * dt))
      this.item.scale.setScalar(Math.max(0.01, smooth(clamp(this.age / ARRIVE_S))))
    }
    this.leaving = this.leaving.filter((l) => {
      l.t += dt / LEAVE_S
      const t = clamp(l.t)
      // Over the opening first, and then down into it.
      const over = smooth(clamp(t / 0.62))
      const down = clamp((t - 0.62) / 0.38) ** 2
      const mouth = BAG_SIZE.h + 0.7
      l.o.position.set(BAG.x * over, (BAG.y + mouth) * over + Math.sin(over * Math.PI) * 0.45 - (mouth - 0.4) * down, BAG.z * over)
      l.o.scale.setScalar(1 - 0.68 * over)
      if (l.t >= 1) {
        this.holder.remove(l.o)
        this.drop = 1
      }
      return l.t < 1
    })
    this.crushed = damp(this.crushed, this.crushedTo, 14, dt)
    for (const m of this.creased) m.morphTargetInfluences![0] = this.crushed
    this.chips = this.chips.filter((c) => {
      c.t += dt
      c.v.y -= 13 * dt
      c.o.position.addScaledVector(c.v, dt)
      c.o.rotation.x += dt * 9
      if (c.t > 0.7) c.o.removeFromParent()
      return c.t <= 0.7
    })
    this.blink += dt
    this.lamp.emissiveIntensity = this.waiting ? 0.5 + 1.3 * Number(this.blink % 0.5 < 0.25) : 0
    this.drop = Math.max(0, this.drop - dt * 4)
    const give = Math.sin(this.drop * Math.PI) * 0.09
    this.bag.scale.set(1 + give, 1 - give, 1 + give)
    this.beep = Math.max(0, this.beep - dt * 2.6)
    this.lit = damp(this.lit, this.waiting ? 0.7 : this.item ? this.glow : 0, 14, dt)
    const green = this.beep > 0
    const color = green ? '#2ee86a' : this.waiting ? '#ffa51e' : '#ff2a1e'
    this.glass.emissive.set(color)
    this.glass.emissiveIntensity = green ? 0.9 : 0.12 + this.lit ** 2 * 1.1
    this.beam.color.set(green ? '#c9ffd9' : this.waiting ? '#ffe0a0' : '#ff5a48')
    this.halo.color.set(color)
    this.halo.opacity = green ? this.beep : this.lit ** 2 * 0.85
  }

  dispose() {
    const keep = new Set<unknown>()
    for (const m of [...products.values(), ...vegetables.values()]) m.traverse((o) => { if (o instanceof THREE.Mesh) keep.add(o.geometry) })
    this.group.traverse((o) => {
      if (!(o instanceof THREE.Mesh) || keep.has(o.geometry)) return
      o.geometry.dispose()
      for (const m of [o.material].flat() as THREE.Material[]) if (m !== shared().code && m !== shared().sticker) m.dispose()
    })
    this.halo.dispose()
  }
}

export class CheckoutScene extends SplitScene<Checkout> {
  /** How much of each part is under the names and the cues, in CSS pixels. */
  private covered = { top: 0, bottom: 0 }

  constructor(renderer: THREE.WebGLRenderer) {
    super(renderer)
    this.addDaylight(5)
    // The side that faces the player would be in the shade otherwise.
    const front = new THREE.DirectionalLight(0xffffff, 0.9)
    front.position.set(1.5, 2.5, 9)
    this.scene.add(front)
  }

  protected make(color: string) {
    return new Checkout(color)
  }

  setCovered(top: number, bottom: number) {
    this.covered = { top, bottom }
  }

  showSample() {
    this.setPlaces(['#0f8a84'])
    this.place(0).sample()
  }

  override showWinner(i: number) {
    super.showWinner(i)
    this.place(i).celebrate()
  }

  /** All of the haul, next to the ranking. */
  private drawHaul({ pileSize: { cols, rows } }: Checkout, w: number, h: number) {
    this.camera.aspect = w / h
    const half = Math.tan((this.camera.fov * Math.PI) / 360)
    // The ranking takes the left of the screen.
    const wide = (cols * PILE.across + 1.8) / 0.58
    const high = rows * PILE.back * 0.6 + 1.6
    const distance = Math.max(wide / 2 / half / this.camera.aspect, high / 2 / half) + (rows * PILE.back) / 2
    this.lookAt(new THREE.Vector3(0.4, -1, 0), { pitch: 0.52, yaw: 0, distance })
    this.camera.setViewOffset(w, h, -w * 0.195, 0, w, h)
  }

  protected draw(place: Checkout, view: View) {
    if (place.won) this.drawHaul(place, view.w, view.h)
    else this.drawCheckout(view)
    this.renderer.clearDepth()
    this.renderer.render(this.scene, this.camera)
  }

  private drawCheckout({ w, h, won }: View) {
    const top = won ? 0 : this.covered.top
    const bottom = won ? 0 : this.covered.bottom
    const free = Math.max(1, h - top - bottom)
    this.camera.aspect = w / h
    // The scanner and what is in front of it fill what isn't covered, also in a narrow part.
    const half = Math.tan((this.camera.fov * Math.PI) / 360)
    const distance = Math.max((1.65 / half) * (h / free), 1.85 / half / this.camera.aspect) * (won ? 1.5 : 1)
    // A narrow part moves over a little, to keep the bag in view.
    const right = 0.34 * clamp((1.7 - this.camera.aspect) / 0.4)
    this.lookAt(new THREE.Vector3(right, -0.05, 0), { pitch: 0.13, yaw: 0, distance })
    this.camera.setViewOffset(w, h, won ? -w * 0.2 : 0, (bottom - top) / 2, w, h)
  }
}
