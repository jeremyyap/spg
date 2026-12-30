import * as THREE from 'three'
import { clamp, rand, smooth } from '../../shared/maths'
import { SplitScene, type Place, type View } from '../../tv/split'
import { BUST, bust, CUSTOMERS } from './art'
import { damp, paint } from '../../tv/stage'
import { type Code, decode, encode, type Drink, PLAIN } from './drinks'

/** How far apart the drinks stand, from side to side and from front to back. */
const APART = { x: 1.72, pair: 2.5, z: 2.15 }
const TRAY_H = 0.16
/** A tray for two rows, and a long one for a part of the TV that is wide and low. Six drinks need bigger ones.
 * Each one reaches `d` from back to front, around `mid`: the saucers have to clear the rim at the back. */
const TRAYS = {
  square: { w: 5.5, d: 4.62, mid: -0.185, needs: 4.75, z: APART.z }, long: { w: 9, d: 2.75, mid: 0, needs: 3.05, z: 0 },
  square6: { w: 5.6, d: 5.25, mid: -0.175, needs: 5.4, z: 2.75 }, long6: { w: 10.7, d: 2.75, mid: 0, needs: 3.05, z: 0 },
}
type Kind = keyof typeof TRAYS
/** Drinks land from this high up. */
const DROP = 2.6
const DROP_S = 0.32

const isLong = (kind: Kind) => kind === 'long' || kind === 'long6'

/** Where drink `k` goes on a tray for `count`. The first row is at the back. */
function spotOf(k: number, count: number, kind: Kind): { x: number; z: number } {
  if (isLong(kind)) return { x: (k - (count - 1) / 2) * APART.x, z: -0.3 }
  // Two at the back leave room for wide names, which don't cover the front row. Six have more space between the rows.
  const back = count > 5 ? 3 : count > 3 ? 2 : count
  const front = count - back
  const inBack = k < back
  const [n, of] = inBack ? [k, back] : [k - back, front]
  // Names go in front of the drinks, so everything stands a little further back.
  return { x: (n - (of - 1) / 2) * (of === 2 ? APART.pair : APART.x), z: (front ? (inBack ? -0.5 : 0.5) * TRAYS[kind].z : 0) - (front ? 0.55 : 0.42) }
}

const LIQUID = {
  kopi: { none: '#1f0d06', evaporated: '#a8703f', condensed: '#8a5228' },
  teh: { none: '#a23f0a', evaporated: '#e0a468', condensed: '#cf7f3c' },
  milo: { none: '#5a2f22', evaporated: '#b98a72', condensed: '#96604a' },
}

/** Thick drinks are darker, and thin ones look watered down. */
function liquidColor({ base, milk, strength }: Drink) {
  const c = new THREE.Color(LIQUID[base][milk])
  if (strength === 'thick') c.multiplyScalar(0.62)
  if (strength === 'thin') c.lerp(new THREE.Color('#e9c79c'), 0.38)
  return c
}

const turned = (points: number[][]) => new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), 40)

/** The green flowers on a kopitiam cup. */
const flowers = () => {
  const t = paint(512, (c, n) => {
    c.fillStyle = '#fffdf7'
    c.fillRect(0, 0, n, n)
    c.strokeStyle = c.fillStyle = '#1f7a4d'
    c.fillRect(0, n * 0.1, n, n * 0.035)
    for (let i = 0; i < 4; i++) {
      const x = (i + 0.5) * (n / 4)
      const y = n * 0.46
      for (let p = 0; p < 5; p++) {
        const a = (p / 5) * Math.PI * 2
        c.beginPath()
        c.ellipse(x + Math.cos(a) * 24, y + Math.sin(a) * 42, 17, 30, a + Math.PI / 2, 0, 7)
        c.fill()
      }
      c.beginPath()
      c.moveTo(x + 42, y + 30)
      c.quadraticCurveTo(x + 64, y + 80, x + 88, y + 20)
      c.lineWidth = 10
      c.stroke()
    }
  })
  t.wrapS = THREE.RepeatWrapping
  return t
}

const wood = () => paint(512, (c, n) => {
  c.fillStyle = '#b9824c'
  c.fillRect(0, 0, n, n)
  for (let i = 0; i < 90; i++) {
    c.fillStyle = ['#8f5e3022', '#d9a56a33', '#7a4c2422'][i % 3]
    c.fillRect(0, rand(0, n), n, rand(2, 11))
  }
})

/** Marble, like the tables in an old kopitiam. The player's colour tints it. */
const marble = () => paint(1024, (c, n) => {
  c.fillStyle = '#ffffff'
  c.fillRect(0, 0, n, n)
  c.filter = 'blur(9px)'
  for (let i = 0; i < 26; i++) {
    c.strokeStyle = i % 3 ? '#00000014' : '#00000026'
    c.lineWidth = rand(8, 26)
    c.beginPath()
    let [x, y] = [rand(0, n), rand(0, n)]
    c.moveTo(x, y)
    for (let k = 0; k < 6; k++) c.lineTo((x += rand(-40, 130)), (y += rand(-60, 100)))
    c.stroke()
  }
})

function roundedTray(size: { w: number; d: number; mid: number }) {
  const [w, d, r] = [size.w / 2, size.d / 2, 0.45]
  const outline = (w: number, d: number, r: number, s: THREE.Path) => {
    s.moveTo(-w + r, -d)
    s.lineTo(w - r, -d).quadraticCurveTo(w, -d, w, -d + r)
    s.lineTo(w, d - r).quadraticCurveTo(w, d, w - r, d)
    s.lineTo(-w + r, d).quadraticCurveTo(-w, d, -w, d - r)
    s.lineTo(-w, -d + r).quadraticCurveTo(-w, -d, -w + r, -d)
    return s
  }
  const rim = outline(w, d, r, new THREE.Shape()) as THREE.Shape
  rim.holes.push(outline(w - 0.14, d - 0.14, r - 0.1, new THREE.Path()))
  const lie = (g: THREE.BufferGeometry) => g.rotateX(-Math.PI / 2).translate(0, 0, size.mid)
  return {
    floor: lie(new THREE.ExtrudeGeometry(outline(w - 0.07, d - 0.07, r - 0.05, new THREE.Shape()) as THREE.Shape, { depth: TRAY_H / 2, bevelEnabled: false })),
    rim: lie(new THREE.ExtrudeGeometry(rim, { depth: TRAY_H * 1.9, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 3 })),
  }
}

/** Old square tiles. The player's colour tints them. */
const tiles = () => paint(512, (c, n) => {
  c.fillStyle = '#d9d2c4'
  c.fillRect(0, 0, n, n)
  const s = n / 4
  for (let i = 0; i < 16; i++) {
    c.fillStyle = ['#ffffff', '#f6f3ec', '#faf8f3'][(i * 7) % 3]
    c.fillRect((i % 4) * s + 3, Math.floor(i / 4) * s + 3, s - 6, s - 6)
  }
})

/** A drawing of a customer, for the scene. */
function portrait(n: number) {
  const drawing = bust(n)
  const [w, h] = [BUST.w * 4, BUST.h * 4]
  drawing.setAttribute('width', String(w))
  drawing.setAttribute('height', String(h))
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const t = new THREE.CanvasTexture(canvas)
  t.colorSpace = THREE.SRGBColorSpace
  const image = new Image()
  image.onload = () => {
    canvas.getContext('2d')!.drawImage(image, 0, 0, w, h)
    t.needsUpdate = true
  }
  image.src = `data:image/svg+xml,${encodeURIComponent(new XMLSerializer().serializeToString(drawing))}`
  return new THREE.MeshBasicMaterial({ map: t, transparent: true })
}

/** Where the customer's face is, across the table, and how big one unit of the drawing is. */
const FACE = new THREE.Vector3(0, 1.35, -3.5)
const DRAWN = 0.0208
/** The far edge of the table. */
const EDGE = -3
const WALL = -6.5

/** A shelf on the wall behind the customer, with tins of milk and jars. */
function shelf(s: { box: THREE.BufferGeometry; tin: THREE.BufferGeometry; label: THREE.BufferGeometry; dark: THREE.Material; steel: THREE.Material; labels: THREE.Material[] }) {
  const g = new THREE.Group()
  const board = new THREE.Mesh(s.box, s.dark)
  board.scale.set(22, 0.14, 0.9)
  g.add(board)
  for (let i = 0; i < 26; i++) {
    // Little groups, with a gap where the customer's head is anyway.
    if (i % 7 === 6) continue
    const x = -10 + i * 0.8
    const tin = new THREE.Mesh(s.tin, s.steel)
    const label = new THREE.Mesh(s.label, s.labels[Math.floor(i / 7) % s.labels.length])
    for (const o of [tin, label]) {
      o.position.set(x, 0.42, 0)
      g.add(o)
    }
  }
  g.position.set(0, 2.5, WALL + 0.45)
  return g
}

function build() {
  const woodMap = wood()
  woodMap.wrapS = woodMap.wrapT = THREE.RepeatWrapping
  woodMap.repeat.set(0.2, 0.2)
  const tileMap = tiles()
  tileMap.wrapS = tileMap.wrapT = THREE.RepeatWrapping
  tileMap.repeat.set(12, 2.7)
  const marbleMap = marble()
  marbleMap.anisotropy = 8
  return {
    trays: { square: roundedTray(TRAYS.square), long: roundedTray(TRAYS.long), square6: roundedTray(TRAYS.square6), long6: roundedTray(TRAYS.long6) },
    table: new THREE.BoxGeometry(26, 0.3, 14).translate(0, -0.15, 7 + EDGE),
    room: new THREE.PlaneGeometry(40, 9),
    ground: new THREE.PlaneGeometry(40, 8).rotateX(-Math.PI / 2).translate(0, -1.45, WALL + 4),
    tiles: tileMap,
    person: new THREE.PlaneGeometry(BUST.w * DRAWN, BUST.h * DRAWN).translate(0, (BUST.face - BUST.h / 2) * DRAWN, 0),
    people: Array.from({ length: CUSTOMERS }, (_, n) => portrait(n)),
    box: new THREE.BoxGeometry(1, 1, 1),
    tin: new THREE.CylinderGeometry(0.3, 0.3, 0.7, 28),
    label: new THREE.CylinderGeometry(0.306, 0.306, 0.4, 28),
    steel: new THREE.MeshPhongMaterial({ color: 0xdfe6ea, shininess: 90, specular: 0x888888 }),
    labels: [0xd7232b, 0x2c5fd1, 0xf0b429].map((color) => new THREE.MeshPhongMaterial({ color, shininess: 50 })),
    marble: marbleMap,
    wood: new THREE.MeshPhongMaterial({ map: woodMap, shininess: 40, specular: 0x443322 }),
    dark: new THREE.MeshPhongMaterial({ color: 0x7d4f27, shininess: 50, specular: 0x553322 }),
    ring: new THREE.RingGeometry(0.44, 0.5, 48).rotateX(-Math.PI / 2),
    ringMaterial: new THREE.MeshBasicMaterial({ color: 0x5c3818, transparent: true, opacity: 0.6 }),
    china: new THREE.MeshPhongMaterial({ color: 0xffffff, shininess: 110, specular: 0x666666, side: THREE.DoubleSide }),
    printed: new THREE.MeshPhongMaterial({ map: flowers(), shininess: 110, specular: 0x666666 }),
    saucer: turned([[0, 0.03], [0.34, 0.03], [0.62, 0.12], [0.63, 0.15], [0.36, 0.07], [0, 0.07]]),
    outside: turned([[0.2, 0.07], [0.33, 0.16], [0.42, 0.34], [0.46, 0.62]]),
    inside: turned([[0.42, 0.62], [0.38, 0.36], [0.3, 0.2]]),
    lip: new THREE.TorusGeometry(0.44, 0.02, 10, 40).rotateX(Math.PI / 2).translate(0, 0.62, 0),
    handle: new THREE.TorusGeometry(0.15, 0.04, 10, 24, Math.PI * 1.2).rotateZ(-Math.PI * 0.6).translate(0.45, 0.37, 0),
    surface: new THREE.CircleGeometry(0.42, 40).rotateX(-Math.PI / 2).translate(0, 0.54, 0),
    mug: turned([[0, 0.02], [0.34, 0.02], [0.4, 1.02], [0.36, 1.02], [0.31, 0.1], [0, 0.1]]),
    glass: new THREE.MeshPhongMaterial({ color: 0xe8f7ff, transparent: true, opacity: 0.14, shininess: 200, specular: 0xffffff, depthWrite: false, side: THREE.DoubleSide }),
    mugHandle: new THREE.TorusGeometry(0.22, 0.05, 10, 24, Math.PI * 1.1).rotateZ(-Math.PI * 0.55).translate(0.4, 0.55, 0),
    filling: new THREE.CylinderGeometry(0.355, 0.31, 0.78, 36).translate(0, 0.49, 0),
    cube: new THREE.BoxGeometry(0.24, 0.24, 0.24),
    ice: new THREE.MeshPhongMaterial({ color: 0xf2fbff, transparent: true, opacity: 0.82, shininess: 200, specular: 0xffffff }),
    straw: new THREE.CylinderGeometry(0.035, 0.035, 1.35, 12).rotateZ(-0.26).translate(0.1, 0.86, -0.08),
    green: new THREE.MeshPhongMaterial({ color: 0x1f8a4c, shininess: 110, specular: 0x666666 }),
    red: new THREE.MeshPhongMaterial({ color: 0xd7232b, shininess: 60 }),
  }
}
let made: ReturnType<typeof build> | undefined
const shared = () => (made ??= build())

/** One finished drink: a china cup, or a glass mug if there is ice in it. */
class Mug {
  readonly group = new THREE.Group()
  private readonly liquid: THREE.MeshPhongMaterial
  private age = 0

  constructor(drink: Drink) {
    const s = shared()
    this.liquid = new THREE.MeshPhongMaterial({ color: liquidColor(drink), shininess: 90, specular: 0x443322 })
    const add = (g: THREE.BufferGeometry, m: THREE.Material, shadow = true) => {
      const o = new THREE.Mesh(g, m)
      o.castShadow = shadow
      o.receiveShadow = shadow
      this.group.add(o)
      return o
    }
    if (drink.ice === 'yes') {
      add(s.filling, this.liquid)
      add(s.straw, drink.base === 'milo' ? s.green : s.red)
      ;[[-0.14, 0.9, 0.12, 0.4], [0.16, 0.87, 0.1, 1.1], [-0.02, 0.92, -0.16, 0.8]].forEach(([x, y, z, a]) => {
        const cube = add(s.cube, s.ice, false)
        cube.position.set(x, y, z)
        cube.rotation.set(a * 0.5, a, 0.2)
      })
      for (const g of [s.mug, s.mugHandle]) add(g, s.glass, false).renderOrder = 2
    } else {
      add(s.saucer, s.china)
      add(s.outside, drink.base === 'milo' ? s.green : s.printed)
      add(s.inside, s.china)
      add(s.lip, s.china)
      add(s.handle, s.china)
      add(s.surface, this.liquid, false)
    }
    // Everything looks a bit different when the handles point their own way.
    this.group.rotation.y = rand(-0.75, -0.15)
  }

  /** It drops in, and bounces once. */
  update(dt: number) {
    this.age += dt
    const t = this.age / DROP_S
    const bounce = clamp((t - 1) / 0.6)
    this.group.position.y = TRAY_H / 2 + (t < 1 ? (1 - t * t) * DROP : Math.sin(bounce * Math.PI) * 0.14)
  }

  dispose() {
    this.liquid.dispose()
  }
}

/** A player's table, with a tray for the drinks they have made. */
class Table implements Place {
  readonly group = new THREE.Group()
  private readonly mugs: (Mug | undefined)[] = []
  private readonly rings: THREE.Mesh[] = []
  private readonly cloth: THREE.MeshPhongMaterial
  private readonly wall: THREE.MeshLambertMaterial
  private readonly ground: THREE.MeshLambertMaterial
  private readonly person: THREE.Mesh
  private customer = -1
  /** How far the camera has moved, from the tray, at 0, to the customer, at 1. */
  up = 0
  /** Where the top of the customer's head is, in this part of the screen. */
  readonly hat = { x: 0, y: 0 }
  private readonly floor: THREE.Mesh
  private readonly rim: THREE.Mesh
  private kind: Kind = 'square'
  /** Whether it needs a tray for six. This stays until the next tray, so that nothing jumps while the camera looks at it. */
  six = false
  count = 0
  /** Where each drink's name goes, in this part of the screen, and how many pixels a drink's width is worth. */
  readonly spots: { x: number; y: number }[] = []
  size = 0

  constructor(color: string) {
    const s = shared()
    this.cloth = new THREE.MeshPhongMaterial({ map: s.marble, color: new THREE.Color(color).lerp(new THREE.Color('#ffffff'), 0.12), shininess: 50, specular: 0x333333 })
    const table = new THREE.Mesh(s.table, this.cloth)
    this.floor = new THREE.Mesh(s.trays.square.floor, s.wood)
    this.rim = new THREE.Mesh(s.trays.square.rim, s.dark)
    this.floor.castShadow = this.rim.castShadow = true
    this.wall = new THREE.MeshLambertMaterial({ map: s.tiles, color: new THREE.Color(color).lerp(new THREE.Color('#ffffff'), 0.35) })
    const wall = new THREE.Mesh(s.room, this.wall)
    wall.position.set(0, 3, WALL)
    this.person = new THREE.Mesh(s.person, s.people[0])
    this.person.position.copy(FACE)
    this.person.visible = false
    this.ground = new THREE.MeshLambertMaterial({ color: this.wall.color.clone().multiplyScalar(0.55) })
    const ground = new THREE.Mesh(s.ground, this.ground)
    this.group.add(shelf(s), this.person, ground)
    for (const o of [wall, table, this.floor, this.rim]) {
      o.receiveShadow = true
      this.group.add(o)
    }
  }

  /** Swaps the tray when the shape of the player's part of the TV asks for the other one. */
  use(kind: Kind) {
    if (kind === this.kind) return
    this.kind = kind
    const { floor, rim } = shared().trays[kind]
    this.floor.geometry = floor
    this.rim.geometry = rim
    for (const [k, o] of [...this.rings.entries(), ...this.mugs.entries()].map(([k, o]) => [k, o instanceof Mug ? o.group : o] as const))
      if (o) Object.assign(o.position, this.spot(k))
  }

  /** Whether drink `k` has more room beside it than usual. */
  roomy(k: number) {
    return !isLong(this.kind) && (this.count === 2 || this.count === 4 || (this.count === 5 && k < 2))
  }

  spot(k: number) {
    return spotOf(k, this.count, this.kind)
  }

  /** An empty tray, with a place for each drink that has to be made. */
  lay(count: number) {
    this.clear()
    this.count = count
    this.six = count > 5
    for (let k = 0; k < count; k++) {
      const ring = new THREE.Mesh(shared().ring, shared().ringMaterial)
      const { x, z } = this.spot(k)
      ring.position.set(x, TRAY_H / 2 + 0.01, z)
      this.rings.push(ring)
      this.group.add(ring)
    }
  }

  put(k: number, drink: Code) {
    if (this.mugs[k] || k >= this.count) return
    const mug = new Mug(decode(drink))
    const { x, z } = this.spot(k)
    mug.group.position.set(x, DROP, z)
    this.mugs[k] = mug
    this.group.add(mug.group)
  }

  clear() {
    for (const m of this.mugs) {
      if (!m) continue
      this.group.remove(m.group)
      m.dispose()
    }
    this.group.remove(...this.rings)
    this.mugs.length = this.rings.length = this.count = 0
  }

  /** Someone steps up to the table, and the camera looks at them. Without a number, it looks at the tray. */
  meet(n?: number) {
    if (n === undefined) this.customer = -1
    else if (n !== this.customer) {
      this.customer = n
      const { people } = shared()
      this.person.material = people[n % people.length]
      this.person.position.x = 1.6
    }
  }

  update(dt: number) {
    this.up = damp(this.up, this.customer < 0 ? 0 : 1, 7, dt)
    this.person.visible = this.up > 0.04
    this.person.position.x = damp(this.person.position.x, 0, 14, dt)
    for (const m of this.mugs) m?.update(dt)
  }

  dispose() {
    this.clear()
    this.cloth.dispose()
    this.wall.dispose()
    this.ground.dispose()
  }
}

const probe = new THREE.Vector3()
const PITCH = 0.98
/** The view of the customer: how high it is in table units, how far down the face is, and how far from above it looks. */
const MEET = { height: 5.8, face: 0.735, pitch: 0.16 }
const TRAY_AT = new THREE.Vector3(0, 0.25, -0.1)

/** Everyone's table, each in its own part of the screen. */
export class KopiScene extends SplitScene<Table> {
  private covered = { top: 0, bottom: 0 }

  constructor(renderer: THREE.WebGLRenderer) {
    super(renderer)
    this.addDaylight(5)
  }

  protected make(color: string) {
    return new Table(color)
  }

  showSample() {
    this.setPlaces(['#0f8a84'])
    this.serve(0, [PLAIN, { ...PLAIN, milk: 'none', ice: 'yes' }, { ...PLAIN, base: 'teh' }, { ...PLAIN, base: 'teh', milk: 'evaporated', ice: 'yes' }, { ...PLAIN, milk: 'none' }].map((d) => encode(d as Drink)))
  }

  /** A whole tray at once. */
  serve(i: number, drinks: Code[]) {
    this.places[i].lay(drinks.length)
    drinks.forEach((d, k) => this.places[i].put(k, d))
  }

  /** How much of each part is under the name and under the words at the bottom, in CSS pixels. */
  setCovered(top: number, bottom: number) {
    this.covered = { top, bottom }
  }

  protected draw(table: Table, { w, h, won }: View) {
    const { top, bottom } = won ? { top: 0, bottom: 0 } : this.covered
    const aspect = w / h
    const tan = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2))
    // The whole tray has to fit in what is left, from above it to its front edge.
    const fits = (k: Kind) => Math.min(w / (TRAYS[k].w + 0.5), Math.max(80, h - top - bottom) / TRAYS[k].needs)
    const [square, long]: Kind[] = table.six ? ['square6', 'long6'] : ['square', 'long']
    const kind = !won && fits(long) > fits(square) ? long : square
    table.use(kind)
    const px = fits(kind) * (won ? 0.72 : 1)
    const up = won ? 0 : smooth(clamp(table.up * 1.02))
    const between = THREE.MathUtils.lerp
    const distance = between(h / (2 * tan * px), MEET.height / (2 * tan), up)
    this.camera.aspect = aspect
    this.lookAt(probe.lerpVectors(TRAY_AT, FACE, up), { pitch: won ? 0.72 : between(PITCH, MEET.pitch, up), yaw: won ? Math.sin(this.wonFor * 0.35) * 0.4 : 0, distance })
    // The results are on the left half of the screen.
    if (won) this.camera.setViewOffset(w, h, -w * 0.18, 0, w, h)
    else this.camera.setViewOffset(w, h, 0, between((bottom - top) / 2, (0.5 - MEET.face) * h, up), w, h)
    this.camera.updateProjectionMatrix()
    this.camera.updateMatrixWorld()
    table.size = px
    for (let k = 0; k < table.count; k++) {
      const { x, z } = table.spot(k)
      probe.set(x, TRAY_H / 2, z + 0.66).project(this.camera)
      table.spots[k] = { x: ((probe.x + 1) / 2) * w, y: ((1 - probe.y) / 2) * h }
    }
    probe.copy(FACE)
    probe.y += BUST.face * DRAWN * 0.95
    probe.project(this.camera)
    Object.assign(table.hat, { x: ((probe.x + 1) / 2) * w, y: ((1 - probe.y) / 2) * h })
    this.renderer.clearDepth()
    this.renderer.render(this.scene, this.camera)
  }
}
