import * as THREE from 'three'
import { ingredient, type IngredientId } from './ingredients'

export interface Rect { x: number; y: number; w: number; h: number }

const MAX_PIECES = 460
const PLATE_R = 1.95
const PLATE_Y = 0.16
const BOWL = { x: 1.95, z: -2.1, r: 0.86, y: 0.16 }
/** Where each plated ingredient's heap goes: around the edge, like the real thing. */
const HEAPS = 8

const lambert = (color: THREE.ColorRepresentation) => new THREE.MeshLambertMaterial({ color })
const rand = (a: number, b: number) => a + Math.random() * (b - a)
const damp = (from: number, to: number, rate: number, dt: number) => to + (from - to) * Math.exp(-rate * dt)

interface Piece {
  ball: boolean
  size: THREE.Vector3
  color: THREE.Color
  from: THREE.Vector3
  to: THREE.Vector3
  turn: THREE.Euler
  start: number
  seconds: number
  /** How high the piece arcs on its way. */
  arc: number
  bowl: boolean
  /** Its own rhythm when the plate is tossed. */
  beat: number
  leap: number
}

/** One guest's place: a tablecloth in their colour, a plate and a prep bowl. */
class Place {
  readonly group = new THREE.Group()
  private readonly boxes: THREE.InstancedMesh
  private readonly balls: THREE.InstancedMesh
  private readonly sticks: THREE.Group[] = []
  private pieces: Piece[] = []
  private heaps = 0
  private bowled = 0
  private time = 0
  private busyUntil = 0
  private mixed = 0
  force = 0
  private energy = 0
  /** On screen, in pixels from the top left. */
  readonly rect: Rect = { x: 0, y: 0, w: 0, h: 0 }
  placed = false

  constructor(color: string) {
    const add = (g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => {
      const o = new THREE.Mesh(g, m)
      o.position.set(x, y, z)
      o.castShadow = o.receiveShadow = true
      this.group.add(o)
      return o
    }
    const cloth = add(new THREE.PlaneGeometry(60, 60), lambert(color))
    cloth.rotation.x = -Math.PI / 2
    cloth.castShadow = false

    const white = lambert(0xffffff)
    const blue = lambert(0x2e6fae)
    const profile = (points: [number, number][]) => points.map(([x, y]) => new THREE.Vector2(x, y))
    add(new THREE.LatheGeometry(profile([[0, 0.02], [1.2, 0.02], [PLATE_R, 0.2], [PLATE_R, 0.25], [1.25, 0.12], [0, 0.12]]), 64), white)
    add(new THREE.TorusGeometry(PLATE_R - 0.05, 0.028, 8, 72).rotateX(Math.PI / 2), blue, 0, 0.245)
    add(new THREE.TorusGeometry(1.32, 0.012, 6, 64).rotateX(Math.PI / 2), blue, 0, 0.135)
    const bowl = add(new THREE.LatheGeometry(profile([[0, 0.02], [0.4, 0.02], [0.72, 0.2], [BOWL.r, 0.55], [BOWL.r - 0.07, 0.55], [0.64, 0.24], [0.3, 0.12], [0, 0.12]]), 48),
      new THREE.MeshLambertMaterial({ color: 0xfff8e9, side: THREE.DoubleSide }), BOWL.x, 0, BOWL.z)
    bowl.receiveShadow = false
    add(new THREE.TorusGeometry(BOWL.r - 0.03, 0.035, 8, 48).rotateX(Math.PI / 2), lambert(0xd7232b), BOWL.x, 0.55, BOWL.z)

    const stick = new THREE.CylinderGeometry(0.045, 0.03, 3.1, 8).translate(0, 1.55, 0)
    for (const side of [-1, 1]) {
      const pair = new THREE.Group()
      for (const gap of [-0.09, 0.09]) {
        const s = new THREE.Mesh(stick, lambert(0x8f1d22))
        s.position.set(gap, 0, 0)
        s.rotation.z = -gap * 0.8
        s.castShadow = true
        pair.add(s)
      }
      pair.visible = false
      this.sticks.push(pair)
      pair.userData.side = side
      this.group.add(pair)
    }

    const material = new THREE.MeshLambertMaterial({ color: 0xffffff })
    this.boxes = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), material, MAX_PIECES)
    this.balls = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), material, MAX_PIECES)
    for (const m of [this.boxes, this.balls]) {
      m.castShadow = m.receiveShadow = true
      m.frustumCulled = false
      m.count = 0
      // Set up front, so that the shader includes instance colours from the start.
      m.setColorAt(0, new THREE.Color())
      this.group.add(m)
    }
  }

  clear() {
    this.pieces = []
    this.heaps = this.bowled = 0
    this.force = this.energy = 0
    this.busyUntil = this.time + 0.1
  }

  add(id: IngredientId, where: 'bowl' | 'plate') {
    const { pieces: look } = ingredient(id)
    const angle = this.heaps * ((Math.PI * 2) / HEAPS) - Math.PI / 2
    const count = where === 'plate' ? Math.round(look.count * 1.6) : look.count
    for (let i = 0; i < count && this.pieces.length < MAX_PIECES; i++) {
      const r = Math.sqrt(Math.random())
      const a = rand(0, Math.PI * 2)
      const to = where === 'bowl'
        ? new THREE.Vector3(BOWL.x + Math.cos(a) * r * 0.62, BOWL.y + 0.1 + Math.min(0.75, this.bowled * 0.0042) * (1.15 - r * 0.7) + rand(0, 0.06), BOWL.z + Math.sin(a) * r * 0.62)
        : new THREE.Vector3(Math.cos(angle) * 1.05 + Math.cos(a) * r * 0.46, PLATE_Y + (1 - r) * 0.3 + rand(0, 0.05), Math.sin(angle) * 1.05 + Math.sin(a) * r * 0.46)
      if (where === 'bowl') this.bowled++
      this.pieces.push({
        ball: look.shape === 'ball',
        size: new THREE.Vector3(...look.size).multiplyScalar(rand(0.85, 1.15)),
        color: new THREE.Color(look.colors[i % look.colors.length]),
        from: new THREE.Vector3(to.x + rand(-0.3, 0.3), 4.6 + rand(0, 0.8), to.z + rand(-0.3, 0.3)),
        to,
        turn: new THREE.Euler(rand(-0.3, 0.3), rand(0, 6.3), rand(-0.3, 0.3)),
        start: this.time + rand(0, 0.12),
        seconds: 0.32,
        arc: 0,
        bowl: where === 'bowl',
        beat: rand(5.5, 8.5),
        leap: rand(0.35, 1),
      })
    }
    if (where === 'plate') this.heaps++
    this.busyUntil = Math.max(this.busyUntil, this.time + 0.6)
  }

  /** Tips everything that was prepared onto the plate. */
  emptyBowl() {
    for (const p of this.pieces) {
      if (!p.bowl) continue
      const a = rand(0, Math.PI * 2)
      const r = Math.sqrt(Math.random())
      p.bowl = false
      p.from = p.to
      p.to = new THREE.Vector3(Math.cos(a) * r * 1.35, PLATE_Y + 0.05 + (1 - r) * 0.75 + rand(0, 0.1), Math.sin(a) * r * 1.35)
      p.start = this.time + rand(0, 0.45)
      p.seconds = 0.55
      p.arc = rand(1.3, 2.1)
    }
    this.busyUntil = this.time + 1.4
  }

  update(dt: number) {
    this.time += dt
    this.energy = damp(this.energy, this.force, this.force > this.energy ? 9 : 3.2, dt)
    const tossing = this.energy > 0.01
    this.updateSticks(tossing)
    if (tossing) this.mix(dt)
    if (!tossing && this.time > this.busyUntil) return
    if (tossing) this.busyUntil = this.time + 0.3

    let boxes = 0
    let balls = 0
    for (const p of this.pieces) {
      const t = Math.max(0, Math.min(1, (this.time - p.start) / p.seconds))
      const fall = p.arc ? t : t * t
      dummy.position.lerpVectors(p.from, p.to, fall)
      dummy.position.y += Math.sin(t * Math.PI) * p.arc
      const hop = this.energy * p.leap * Math.abs(Math.sin(this.time * p.beat * 0.75 + p.beat * 40))
      dummy.position.y += hop * 2.5
      dummy.position.x += hop * Math.sin(p.beat * 90) * 0.5
      dummy.position.z += hop * Math.cos(p.beat * 90) * 0.5
      const spin = (1 - t) * 5 + hop * 6
      dummy.rotation.set(p.turn.x + spin, p.turn.y, p.turn.z + spin * 0.7)
      dummy.scale.copy(p.size)
      if (this.time < p.start) dummy.scale.setScalar(p.arc ? 1 : 0).multiply(p.size)
      dummy.updateMatrix()
      const mesh = p.ball ? this.balls : this.boxes
      const i = p.ball ? balls++ : boxes++
      mesh.setMatrixAt(i, dummy.matrix)
      mesh.setColorAt(i, p.color)
    }
    this.boxes.count = boxes
    this.balls.count = balls
    for (const m of [this.boxes, this.balls]) {
      m.instanceMatrix.needsUpdate = true
      m.instanceColor!.needsUpdate = true
    }
  }

  /** The harder it is tossed, the sooner the heaps turn into one. */
  private mix(dt: number) {
    this.mixed += dt * this.energy * this.pieces.length * 0.9
    for (; this.mixed > 1; this.mixed--) {
      const p = this.pieces[Math.floor(Math.random() * this.pieces.length)]
      if (this.time < p.start + p.seconds) continue
      const a = rand(0, Math.PI * 2)
      const r = Math.sqrt(Math.random())
      p.from = p.to
      p.to = new THREE.Vector3(Math.cos(a) * r * 1.4, PLATE_Y + 0.04 + (1 - r) * 0.7 + rand(0, 0.1), Math.sin(a) * r * 1.4)
      p.start = this.time
      p.seconds = 0.5
      p.arc = 0.01
    }
  }

  private updateSticks(on: boolean) {
    for (const s of this.sticks) {
      s.visible = on
      const side = s.userData.side as number
      const lift = Math.abs(Math.sin(this.time * 7 + side)) * this.energy
      s.position.set(side * 0.75, 0.3 + lift * 1.3, 0.35)
      s.rotation.set(0.35, 0, -side * (0.6 - lift * 0.3))
    }
  }

  dispose() {
    this.group.traverse((o) => {
      if (o instanceof THREE.Mesh) o.geometry.dispose()
    })
    this.boxes.dispose()
    this.balls.dispose()
  }
}

const dummy = new THREE.Object3D()

/** How many places go in each row. */
const ROWS: Record<number, number[]> = {
  1: [1], 2: [2], 3: [2, 1], 4: [2, 2], 5: [3, 2], 6: [3, 3], 7: [4, 3], 8: [4, 4],
}

/** Draws every place in its own part of the screen. */
export class LoHeiScene {
  readonly renderer: THREE.WebGLRenderer
  private readonly scene = new THREE.Scene()
  private readonly camera = new THREE.PerspectiveCamera(28, 1, 0.5, 90)
  private places: Place[] = []
  private area: Rect = { x: 0, y: 0, w: 1, h: 1 }
  private winner = -1
  private centreGap = 0
  private gap = 0
  private tall = 0
  private spin = 0

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true })
    this.renderer.shadowMap.enabled = true
    this.renderer.autoClear = false
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
    this.renderer.setClearColor(0xfff8e9)
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0xd9c9b4, 2.1))
    const sun = new THREE.DirectionalLight(0xfff3dc, 1.9)
    sun.position.set(-4.5, 9, 4)
    sun.castShadow = true
    sun.shadow.mapSize.set(1024, 1024)
    Object.assign(sun.shadow.camera, { left: -5.5, right: 5.5, top: 5.5, bottom: -5.5, near: 1, far: 22 })
    sun.shadow.normalBias = 0.03
    this.scene.add(sun)
  }

  setPlaces(colors: string[]) {
    for (const p of this.places) {
      this.scene.remove(p.group)
      p.dispose()
    }
    this.places = []
    this.winner = -1
    this.centreGap = 0
    colors.forEach((c) => this.addPlace(c))
  }

  addPlace(color: string) {
    const p = new Place(color)
    this.places.push(p)
    this.scene.add(p.group)
  }

  /** The part of the screen that the places share, in CSS pixels. */
  setArea(area: Rect) {
    this.area = area
  }

  /** Moves the plates away from the middle, by a fraction of a place's height. */
  setCentreGap(gap: number) {
    this.centreGap = gap
  }

  /** Leaves room above the plates for what is in the air. */
  setTossing(on: boolean) {
    this.tall = on ? 1 : 0
  }

  setForce(i: number, force: number) {
    this.places[i].force = force
  }

  add(i: number, id: IngredientId, where: 'bowl' | 'plate') {
    this.places[i].add(id, where)
  }

  emptyBowls() {
    this.places.forEach((p) => p.emptyBowl())
  }

  showWinner(i: number) {
    this.winner = i
    this.spin = 0
  }

  /** Where a place is on the screen right now. */
  rect(i: number): Rect {
    return this.places[i].rect
  }

  /** Whether a place is in the lower of two rows. */
  isLower(i: number) {
    return this.target(i).row > 0
  }

  private target(i: number): Rect & { row: number; rows: number; side: number } {
    const a = this.area
    const rows = ROWS[this.places.length] ?? [1]
    let row = 0
    let col = i
    while (col >= rows[row]) col -= rows[row++]
    const w = a.w / rows[row]
    const h = a.h / rows.length
    // 1 for a place right above or below the middle, 0.5 for one beside it.
    const centre = col + 0.5 - rows[row] / 2
    return { x: a.x + col * w, y: a.y + row * h, w, h, row, rows: rows.length, side: Math.max(0, 1 - Math.abs(centre)) }
  }

  private tallness = 0

  update(dt: number) {
    const el = this.renderer.domElement
    const W = el.clientWidth
    const H = el.clientHeight
    const size = this.renderer.getSize(new THREE.Vector2())
    if (size.x !== W || size.y !== H) this.renderer.setSize(W, H, false)

    this.gap = damp(this.gap, this.centreGap, 5, dt)
    this.tallness = damp(this.tallness, this.tall, 4, dt)
    this.spin += dt
    this.renderer.setScissorTest(false)
    this.renderer.clear()
    this.renderer.setScissorTest(true)

    // The winner is drawn last, so that it grows over the others.
    const order = this.places.map((_, i) => i).sort((a, b) => Number(a === this.winner) - Number(b === this.winner))
    for (const i of order) {
      const p = this.places[i]
      const cell = this.target(i)
      const won = i === this.winner
      const to = won ? { x: 0, y: 0, w: W, h: H } : cell
      const rate = p.placed ? 6 : 1e6
      for (const k of ['x', 'y', 'w', 'h'] as const) p.rect[k] = damp(p.rect[k], to[k], rate, dt)
      p.placed = true
      p.update(dt)

      for (const q of this.places) q.group.visible = q === p
      const shift = !won && cell.rows > 1 ? (cell.row ? -1 : 1) * this.gap * cell.side : 0
      this.draw(p.rect, H, shift, won)
    }
  }

  private draw(r: Rect, screenH: number, shift: number, won: boolean) {
    const x = Math.round(r.x)
    const y = Math.round(r.y)
    const w = Math.max(1, Math.round(r.x + r.w) - x)
    const h = Math.max(1, Math.round(r.y + r.h) - y)
    this.renderer.setViewport(x, screenH - y - h, w, h)
    this.renderer.setScissor(x, screenH - y - h, w, h)

    const tan = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2))
    const aspect = w / h
    // Far enough back to fit the plate and bowl both ways.
    const tall = this.tallness
    const distance = Math.max((3.05 + tall * 0.4) / (tan * aspect), (2.35 + tall * 0.95) / tan) * (1 + Math.abs(shift) * 1.3)
    const pitch = won ? 0.72 : 0.92 - tall * 0.12
    const yaw = won ? Math.sin(this.spin * 0.35) * 0.5 : 0
    const at = new THREE.Vector3(won ? -1.75 * Math.min(1, aspect / 1.7) : 0.25, 0.2 + tall * 0.7, won ? 0 : -0.45)
    const d = won ? distance * 1.08 : distance
    this.camera.aspect = aspect
    this.camera.position.set(
      at.x + Math.sin(yaw) * Math.cos(pitch) * d,
      at.y + Math.sin(pitch) * d,
      at.z + Math.cos(yaw) * Math.cos(pitch) * d)
    this.camera.lookAt(at)
    if (shift) this.camera.setViewOffset(w, h, 0, shift * h, w, h)
    else this.camera.clearViewOffset()
    this.camera.updateProjectionMatrix()
    this.renderer.clearDepth()
    this.renderer.render(this.scene, this.camera)
  }
}
