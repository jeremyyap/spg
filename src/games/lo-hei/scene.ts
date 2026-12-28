import * as THREE from 'three'
import { arrange } from './arrange'
import { DESIGNS, type DesignId } from './designs'
import { ALL_INGREDIENTS, ingredient, type IngredientId } from './ingredients'

export interface Rect { x: number; y: number; w: number; h: number }

/** How many prepared and plated pieces a place shows. */
const MAX_PIECES = 460
/** How many pieces a design may have. */
export const MAX_DESIGN_PIECES = 1000
const PLATE_R = 1.95
const PLATE_Y = 0.16
/** How tall a guest's name is, in hundredths of the screen's width. See `.name` in tv.css. */
const NAME_HEIGHT = 4
/** The bowls stand in a ring around the plate, one for each ingredient that needs preparing. */
const BOWL_RING = 2.62
const BOWL_SPOTS = ALL_INGREDIENTS.filter((id) => ingredient(id).action).length
/** Pieces are drawn smaller in a bowl, so that a pile of shreds fits. */
const BOWL_SCALE = 0.6
/** Where each plated ingredient's heap goes: around the edge, like the real thing. */
const HEAPS = 8

const PUFFS = 46
/** The smoke hides the whole plate this long after it starts, and is gone by the end. */
const COVERED_SECONDS = 0.6
const SMOKE_SECONDS = 2
const SPARKLES = 46
/** The first ones fly out of the smoke. The others twinkle over the plate. */
const FLYING = 22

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
  /** Its size on the way out and once it lands, next to `size`. */
  scale: [number, number]
  /** Its own rhythm when the plate is tossed. */
  beat: number
  leap: number
}

/** A puff of smoke or a sparkle. */
interface Speck {
  at: THREE.Vector3
  /** Which way it drifts, and how far. */
  drift: THREE.Vector3
  size: number
  delay: number
}

interface Bowl {
  group: THREE.Group
  pieces: number
  born: number
}

/** One guest's place: a tablecloth in their colour, a plate and its prep bowls. */
class Place {
  readonly group = new THREE.Group()
  private readonly boxes: THREE.InstancedMesh
  private readonly balls: THREE.InstancedMesh
  private readonly sticks: THREE.Group[] = []
  private readonly smoke: THREE.InstancedMesh
  private readonly sparkles: THREE.InstancedMesh
  private puffs: Speck[] = []
  private specks: Speck[] = []
  private design?: Piece[]
  private revealAt = Infinity
  private sparkleUntil = Infinity
  private pieces: Piece[] = []
  private heaps = 0
  private readonly bowls = new Map<IngredientId, Bowl>()
  private bowlsGoneAt = Infinity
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
    this.boxes = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), material, MAX_DESIGN_PIECES)
    this.balls = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), material, MAX_DESIGN_PIECES)
    this.smoke = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), smokeInk, PUFFS)
    this.sparkles = new THREE.InstancedMesh(new THREE.ShapeGeometry(star), sparkleInk, SPARKLES)
    this.sparkles.renderOrder = 1
    for (const m of [this.boxes, this.balls, this.smoke, this.sparkles]) {
      m.castShadow = m.receiveShadow = m === this.boxes || m === this.balls
      m.frustumCulled = false
      m.count = 0
      // Set up front, so that the shader includes instance colours from the start.
      m.setColorAt(0, new THREE.Color())
      this.group.add(m)
    }
  }

  /** The bowl for an ingredient, which appears the first time it is needed. */
  private bowlFor(id: IngredientId): Bowl {
    let bowl = this.bowls.get(id)
    if (!bowl) {
      const group = new THREE.Group()
      for (const [g, m] of [[bowlShape, bowlInk], [bowlRim, rimInk]] as const) {
        const o = new THREE.Mesh(g, m)
        o.castShadow = true
        group.add(o)
      }
      const angle = (this.bowls.size / BOWL_SPOTS) * Math.PI * 2 - Math.PI / 2
      group.position.set(Math.cos(angle) * BOWL_RING, 0, Math.sin(angle) * BOWL_RING)
      this.group.add(group)
      bowl = { group, pieces: 0, born: this.time }
      this.bowls.set(id, bowl)
    }
    return bowl
  }

  add(id: IngredientId, where: 'bowl' | 'plate') {
    if (this.revealAt < Infinity) return
    const { pieces: look } = ingredient(id)
    const angle = this.heaps * ((Math.PI * 2) / HEAPS) - Math.PI / 2
    const bowl = where === 'bowl' ? this.bowlFor(id) : undefined
    const count = where === 'plate' ? Math.round(look.count * 1.6) : look.count
    for (let i = 0; i < count && this.pieces.length < MAX_PIECES; i++) {
      const r = Math.sqrt(Math.random())
      const a = rand(0, Math.PI * 2)
      const to = bowl
        ? new THREE.Vector3(Math.cos(a) * r * 0.31, 0.13 + Math.min(0.42, bowl.pieces * 0.0062) * (1.2 - r * 0.8) + rand(0, 0.05), Math.sin(a) * r * 0.31).add(bowl.group.position)
        : new THREE.Vector3(Math.cos(angle) * 1.05 + Math.cos(a) * r * 0.46, PLATE_Y + (1 - r) * 0.3 + rand(0, 0.05), Math.sin(angle) * 1.05 + Math.sin(a) * r * 0.46)
      if (bowl) bowl.pieces++
      this.pieces.push({
        ball: look.shape === 'ball',
        size: new THREE.Vector3(...look.size).multiplyScalar(rand(0.85, 1.15)),
        color: new THREE.Color(look.colors[i % look.colors.length]),
        from: new THREE.Vector3(to.x + rand(-0.15, 0.15), 4.6 + rand(0, 0.8), to.z + rand(-0.15, 0.15)),
        to,
        turn: new THREE.Euler(rand(-0.3, 0.3), rand(0, 6.3), rand(-0.3, 0.3)),
        start: this.time + rand(0, 0.12),
        seconds: 0.32,
        arc: 0,
        bowl: !!bowl,
        scale: bowl ? [BOWL_SCALE, BOWL_SCALE] : [1, 1],
        beat: rand(5.5, 8.5),
        leap: rand(0.35, 1),
      })
    }
    if (where === 'plate') this.heaps++
    this.busyUntil = Math.max(this.busyUntil, this.time + 0.6)
  }

  /** Tips everything that was prepared onto the plate. */
  emptyBowls() {
    this.bowlsGoneAt = this.time + 1.1
    for (const p of this.pieces) {
      if (!p.bowl) continue
      const a = rand(0, Math.PI * 2)
      const r = Math.sqrt(Math.random())
      p.bowl = false
      p.scale = [BOWL_SCALE, 1]
      p.from = p.to
      p.to = new THREE.Vector3(Math.cos(a) * r * 1.35, PLATE_Y + 0.05 + (1 - r) * 0.75 + rand(0, 0.1), Math.sin(a) * r * 1.35)
      p.start = this.time + rand(0, 0.45)
      p.seconds = 0.55
      p.arc = rand(1.3, 2.1)
    }
    this.busyUntil = this.time + 1.4
  }

  /** Hides the plate in a puff of smoke, and leaves a picture when it clears. */
  reveal(id: DesignId) {
    this.revealAt = this.time
    this.design = arrange(DESIGNS[id]()).map((p) => {
      const at = new THREE.Vector3(...p.position)
      return {
        ball: p.ball,
        size: new THREE.Vector3(...p.size),
        color: new THREE.Color(p.color),
        from: at,
        to: at,
        turn: new THREE.Euler(...p.turn),
        start: 0,
        seconds: 0.01,
        arc: 0,
        bowl: false,
        scale: [1, 1],
        beat: rand(5.5, 8.5),
        leap: rand(0.35, 1),
      }
    })
    // Evenly spread, so that nothing shows through. The middle goes first.
    this.puffs = Array.from({ length: PUFFS }, (_, i) => {
      const r = Math.sqrt((i + 0.5) / PUFFS)
      const a = i * 2.4
      const [x, z] = [Math.cos(a) * r, Math.sin(a) * r]
      return {
        at: new THREE.Vector3(x * 1.85, 0.75 - r * 0.35 + rand(0, 0.2), z * 1.85),
        drift: new THREE.Vector3(x * rand(0.3, 0.7), rand(0.3, 0.8), z * rand(0.3, 0.7)),
        size: rand(0.44, 0.6),
        delay: r * 0.16 + rand(0, 0.08),
      }
    })
    this.specks = Array.from({ length: SPARKLES }, (_, i) => {
      const a = rand(0, Math.PI * 2)
      const r = Math.sqrt(Math.random())
      const flies = i < FLYING
      return {
        at: flies ? new THREE.Vector3(Math.cos(a) * 0.5, 0.7, Math.sin(a) * 0.5) : new THREE.Vector3(Math.cos(a) * r * 1.9, rand(0.55, 1.1), Math.sin(a) * r * 1.9),
        drift: new THREE.Vector3(Math.cos(a) * rand(1.2, 2.3), rand(0.7, 1.5), Math.sin(a) * rand(1.2, 2.3)),
        size: flies ? rand(0.1, 0.2) : rand(0.12, 0.26),
        delay: flies ? rand(0, 0.25) : rand(0, 1.3),
      }
    })
    this.specks.forEach((_, i) => this.sparkles.setColorAt(i, sparkleColors[i % sparkleColors.length]))
    this.sparkles.instanceColor!.needsUpdate = true
  }

  private updateReveal(facing: THREE.Quaternion) {
    const age = this.time - this.revealAt
    if (this.design && age > COVERED_SECONDS) {
      this.pieces = this.design
      this.design = undefined
      this.busyUntil = this.time + 0.1
    }
    if (this.force && this.sparkleUntil === Infinity) this.sparkleUntil = this.time

    this.smoke.count = age >= 0 && age < SMOKE_SECONDS ? this.puffs.length : 0
    if (this.smoke.count) {
      this.puffs.forEach((p, i) => {
        const grow = Math.max(0, Math.min(1, (age - p.delay) / 0.3))
        const leave = Math.max(0, Math.min(1, (age - COVERED_SECONDS - 0.1 - p.delay * 2.5) / 0.75))
        dummy.position.copy(p.at).addScaledVector(p.drift, 1 - (1 - leave) ** 2)
        dummy.position.y -= (1 - grow) * 0.4
        dummy.rotation.set(i, i * 2, 0)
        dummy.scale.setScalar(p.size * (1 - (1 - grow) ** 3) * (1 - leave * leave))
        dummy.updateMatrix()
        this.smoke.setMatrixAt(i, dummy.matrix)
      })
      this.smoke.instanceMatrix.needsUpdate = true
    }

    const glow = 1 - Math.max(0, Math.min(1, (this.time - this.sparkleUntil) / 0.5))
    this.sparkles.count = age > COVERED_SECONDS && glow > 0 ? this.specks.length : 0
    if (this.sparkles.count) {
      this.specks.forEach((p, i) => {
        const t = age - COVERED_SECONDS - p.delay
        let shine: number
        dummy.position.copy(p.at)
        if (i < FLYING) {
          const out = Math.max(0, Math.min(1, t / 1.5))
          dummy.position.addScaledVector(p.drift, 1 - (1 - out) ** 3)
          dummy.position.y -= out * out * 0.7
          shine = Math.sin(out * Math.PI) ** 0.5
        } else {
          // Each one flashes, rests and flashes again.
          shine = t > 0.5 ? Math.max(0, Math.sin((t - 0.5) * 3.4)) ** 2 : 0
        }
        dummy.quaternion.copy(facing)
        dummy.rotateZ(t * 0.9)
        dummy.scale.setScalar(p.size * shine * glow)
        dummy.updateMatrix()
        this.sparkles.setMatrixAt(i, dummy.matrix)
      })
      this.sparkles.instanceMatrix.needsUpdate = true
    }
  }

  update(dt: number, facing: THREE.Quaternion) {
    this.time += dt
    this.updateReveal(facing)
    this.energy = damp(this.energy, this.force, this.force > this.energy ? 9 : 3.2, dt)
    const tossing = this.energy > 0.01
    this.updateSticks(tossing)
    this.updateBowls()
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
      // A piece that is still to drop from above stays hidden until it does.
      const hidden = this.time < p.start && !p.arc
      dummy.scale.copy(p.size).multiplyScalar(hidden ? 0 : p.scale[0] + (p.scale[1] - p.scale[0]) * t)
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
      p.scale = [1, 1]
    }
  }

  /** Bowls pop up when they are first used, and leave once they are empty. */
  private updateBowls() {
    for (const { group, born } of this.bowls.values()) {
      const up = Math.min(1, (this.time - born) / 0.18)
      const down = Math.max(0, Math.min(1, (this.time - this.bowlsGoneAt) / 0.25))
      group.scale.setScalar(Math.max(0.001, up * (1 - down)))
      group.visible = down < 1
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
      // The bowls share theirs with every other place.
      if (o instanceof THREE.Mesh && o.geometry !== bowlShape && o.geometry !== bowlRim) o.geometry.dispose()
    })
    for (const m of [this.boxes, this.balls, this.smoke, this.sparkles]) m.dispose()
  }
}

const dummy = new THREE.Object3D()
// Turn first, then tilt, so that pieces in a design lie flat whichever way they point.
dummy.rotation.order = 'YXZ'
const smokeInk = new THREE.MeshLambertMaterial({ color: 0xebe9ec })
const star = new THREE.Shape(
  Array.from({ length: 8 }, (_, i) => new THREE.Vector2(0, i % 2 ? 0.2 : 1).rotateAround(new THREE.Vector2(), (i * Math.PI) / 4)))
const sparkleInk = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, depthTest: false, transparent: true })
const sparkleColors = [0xffd23c, 0xffffff, 0xffe98a].map((c) => new THREE.Color(c))
const bowlShape = new THREE.LatheGeometry(
  [[0, 0.02], [0.24, 0.02], [0.42, 0.14], [0.52, 0.36], [0.47, 0.36], [0.37, 0.17], [0.2, 0.09], [0, 0.09]].map(([x, y]) => new THREE.Vector2(x, y)), 36)
const bowlRim = new THREE.TorusGeometry(0.495, 0.026, 8, 40).rotateX(Math.PI / 2).translate(0, 0.36, 0)
const bowlInk = new THREE.MeshLambertMaterial({ color: 0xfff8e9, side: THREE.DoubleSide })
const rimInk = lambert(0xd7232b)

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
  private ring = 0
  private wide = 0
  private spin = 0
  private above = 0
  private height = 0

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
    this.centreGap = this.tall = this.ring = this.above = 0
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

  /** Leaves room around the plates for the bowls. */
  setBowls(on: boolean) {
    this.ring = on ? 1 : 0
  }

  /** Looks at the plates from higher up. */
  setAbove(on: boolean) {
    this.above = on ? 1 : 0
  }

  /** Turns each plate into a picture. */
  reveal(designs: DesignId[]) {
    this.places.forEach((p, i) => p.reveal(designs[i]))
  }

  setForce(i: number, force: number) {
    this.places[i].force = force
  }

  add(i: number, id: IngredientId, where: 'bowl' | 'plate') {
    this.places[i].add(id, where)
  }

  emptyBowls() {
    this.places.forEach((p) => p.emptyBowls())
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
    this.wide = damp(this.wide, this.ring, 4, dt)
    this.height = damp(this.height, this.above, 4, dt)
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
      p.update(dt, this.camera.quaternion)

      for (const q of this.places) q.group.visible = q === p
      const shift = !won && cell.rows > 1 ? (cell.row ? -1 : 1) * this.gap * cell.side : 0
      // Names sit in the top corner of upper places and the bottom corner of lower ones.
      const name = won ? 0 : Math.min(0.12, (NAME_HEIGHT * Math.min(W / 100, H * 0.0178)) / p.rect.h)
      this.draw(p.rect, H, shift, won, cell.row ? name : -name)
    }
  }

  private draw(r: Rect, screenH: number, shift: number, won: boolean, clear: number) {
    const x = Math.round(r.x)
    const y = Math.round(r.y)
    const w = Math.max(1, Math.round(r.x + r.w) - x)
    const h = Math.max(1, Math.round(r.y + r.h) - y)
    this.renderer.setViewport(x, screenH - y - h, w, h)
    this.renderer.setScissor(x, screenH - y - h, w, h)

    const tan = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2))
    const aspect = w / h
    // Far enough back to fit the plate, and the bowls when they are out, both ways.
    const tall = this.tallness
    const wide = won ? 0.65 : this.wide
    const distance = Math.max((2.3 + wide * 1.05 + tall * 0.75) / (tan * aspect), (1.95 + wide * 0.85 + tall * 1.35 + this.height * 0.16) / tan / (1 - Math.abs(clear) * 0.7)) * (1 + Math.abs(shift) * 1.3)
    const pitch = won ? 0.72 : 0.92 - tall * 0.12 + this.height * 0.24
    const yaw = won ? Math.sin(this.spin * 0.35) * 0.5 : 0
    const at = new THREE.Vector3(won ? -1.75 * Math.min(1, aspect / 1.7) : 0, 0.2 + tall * 0.7, won ? 0 : wide * 0.24)
    const d = won ? distance * 1.08 : distance
    this.camera.aspect = aspect
    this.camera.position.set(
      at.x + Math.sin(yaw) * Math.cos(pitch) * d,
      at.y + Math.sin(pitch) * d,
      at.z + Math.cos(yaw) * Math.cos(pitch) * d)
    this.camera.lookAt(at)
    const move = shift + clear * 0.42
    if (move) this.camera.setViewOffset(w, h, 0, move * h, w, h)
    else this.camera.clearViewOffset()
    this.camera.updateProjectionMatrix()
    this.renderer.clearDepth()
    this.renderer.render(this.scene, this.camera)
  }
}
