import * as THREE from 'three'
import { BLESSINGS, ROUNDS } from './rules'
import { Person } from './people'

const PER_TOSS = 46
const PER_POUR = 80
const MAX_SEATS = 8
const TABLE_TOP = 1.02
const TOSS_Z = 0.15
const SEAT_Z = -1.75

export const RISE_SECONDS = 1.35
const HANG_SECONDS = 0.28
const FALL_SECONDS = 0.62
export const TOSS_SECONDS = RISE_SECONDS + HANG_SECONDS + FALL_SECONDS

/** Heights from 0 to 100 are measured straight up from the plate. */
const worldY = (height: number) => 1.35 + height * 0.046

const lambert = (color: number) => new THREE.MeshLambertMaterial({ color })
const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d)
const rand = (a: number, b: number) => a + Math.random() * (b - a)
const damp = (from: number, to: number, rate: number, dt: number) =>
  to + (from - to) * Math.exp(-rate * dt)

export type Shot = 'lobby' | 'table' | { winner: number }

interface Toss {
  height: number
  over: boolean
  crossed: boolean
  landed: boolean
}

interface Strand {
  dx: number
  dy: number
  dz: number
  lag: number
  spin: THREE.Vector3
  toX: number
  toY: number
  toZ: number
}

export class LoHeiScene {
  readonly renderer: THREE.WebGLRenderer
  private readonly scene = new THREE.Scene()
  private readonly camera = new THREE.PerspectiveCamera(30, 16 / 9, 0.5, 80)
  private readonly people: Person[] = []
  private readonly line = new THREE.Group()
  private readonly tape: THREE.Mesh
  private readonly sign: { ctx: CanvasRenderingContext2D; texture: THREE.CanvasTexture }
  private readonly flying: THREE.InstancedMesh
  private readonly pile: THREE.InstancedMesh
  private readonly pileSpots: { pos: THREE.Vector3; rot: THREE.Euler; delay: number }[] = []
  private strands: Strand[] = []
  private tosses: Toss[] = []
  private tossTime = -1
  private poured = -1
  private pourTime = 0
  private lineHeight = 100
  private lineShown = false
  private wobble = 0
  private time = 0
  private shot: Shot = 'lobby'
  private readonly eye = new THREE.Vector4(-3.4, 3.7, 18.5, 3)
  private readonly dummy = new THREE.Object3D()

  onCross?: (seat: number) => void
  onSplat?: (seat: number) => void

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true })
    this.renderer.shadowMap.enabled = true
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
    this.scene.background = new THREE.Color(0xcfe6e4)

    this.scene.add(new THREE.HemisphereLight(0xffffff, 0xd8c3a5, 1.9))
    const sun = new THREE.DirectionalLight(0xfff3dc, 2.1)
    sun.position.set(-5, 11, 9)
    sun.castShadow = true
    sun.shadow.mapSize.set(2048, 2048)
    Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 9, bottom: -6, near: 1, far: 34 })
    sun.shadow.bias = -0.0006
    sun.shadow.normalBias = 0.03
    this.scene.add(sun)

    this.buildEstate()
    this.buildTable()

    const strand = box(0.44, 0.05, 0.05)
    const white = new THREE.MeshLambertMaterial({ color: 0xffffff })
    this.flying = new THREE.InstancedMesh(strand, white, MAX_SEATS * PER_TOSS)
    this.pile = new THREE.InstancedMesh(strand, white, ROUNDS * PER_POUR)
    for (const m of [this.flying, this.pile]) {
      m.castShadow = true
      m.frustumCulled = false
      m.count = 0
      this.scene.add(m)
    }
    const color = new THREE.Color()
    for (let i = 0; i < ROUNDS * PER_POUR; i++) {
      const round = Math.floor(i / PER_POUR)
      const a = rand(0, Math.PI * 2)
      const r = Math.sqrt(Math.random())
      this.pileSpots.push({
        pos: new THREE.Vector3(
          Math.cos(a) * r * 3.3,
          TABLE_TOP + 0.16 + (1 - r) * (0.16 + round * 0.055) + rand(0, 0.05),
          Math.sin(a) * r * 0.8 + TOSS_Z),
        rot: new THREE.Euler(rand(-0.3, 0.3), rand(0, 6.3), rand(-0.3, 0.3)),
        delay: rand(0, 0.6),
      })
      this.pile.setColorAt(i, color.set(BLESSINGS[round].color).multiplyScalar(rand(0.88, 1.06)))
    }

    // The red line: hazard tape strung between two posts, with a height-limit sign.
    const stripes = document.createElement('canvas')
    stripes.width = 64
    stripes.height = 32
    const c = stripes.getContext('2d')!
    c.fillStyle = '#d7232b'
    c.fillRect(0, 0, 64, 32)
    c.fillStyle = '#fff'
    c.beginPath()
    c.moveTo(8, 32); c.lineTo(24, 0); c.lineTo(36, 0); c.lineTo(20, 32)
    c.fill()
    const tapeTexture = new THREE.CanvasTexture(stripes)
    tapeTexture.wrapS = THREE.RepeatWrapping
    tapeTexture.repeat.set(26, 1)
    tapeTexture.colorSpace = THREE.SRGBColorSpace
    this.tape = new THREE.Mesh(
      new THREE.PlaneGeometry(12.6, 0.15, 60, 1),
      new THREE.MeshBasicMaterial({ map: tapeTexture, side: THREE.DoubleSide }))
    this.tape.castShadow = true
    this.line.add(this.tape)

    const signCanvas = document.createElement('canvas')
    signCanvas.width = 256
    signCanvas.height = 256
    const texture = new THREE.CanvasTexture(signCanvas)
    texture.colorSpace = THREE.SRGBColorSpace
    this.sign = { ctx: signCanvas.getContext('2d')!, texture }
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.15), new THREE.MeshBasicMaterial({ map: texture, transparent: true }))
    plate.position.set(6.3, 0, 0.12)
    this.line.add(plate)
    this.line.position.set(0, worldY(100), TOSS_Z)
    this.line.visible = false
    this.scene.add(this.line)
  }

  private add(g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, shadow = true) {
    const o = new THREE.Mesh(g, m)
    o.position.set(x, y, z)
    o.castShadow = shadow
    o.receiveShadow = true
    this.scene.add(o)
    return o
  }

  /** The block is far outside the area the sun casts shadows for. */
  private far(g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number) {
    this.add(g, m, x, y, z, false).receiveShadow = false
  }

  /** An HDB block with its corridors, laundry and void deck. */
  private buildEstate() {
    const wall = lambert(0xfff6e4)
    const recess = lambert(0xf0e3cb)
    const band = lambert(0xf6bda4)
    const door = lambert(0x86a9a4)
    const glass = lambert(0xa9c6c8)
    const z = -9
    this.add(new THREE.PlaneGeometry(80, 60), lambert(0xd5cdbd), 0, 0, 0).rotation.x = -Math.PI / 2
    this.far(box(60, 0.3, 5), lambert(0xc3bbab), 0, 0.02, z - 1.6)
    this.far(box(60, 3, 0.3), lambert(0xb4aa98), 0, 1.5, z - 4)
    for (let x = -24; x <= 24; x += 4) this.far(box(0.7, 3, 0.7), wall, x, 1.5, z - 0.4)

    const laundry = [0xe7c34c, 0x7fb0c9, 0xffffff, 0xd98b8b, 0x9cc08a, 0xb7a3cf]
    for (let floor = 0; floor < 5; floor++) {
      const y = 3 + floor * 2.5
      this.far(box(60, 0.25, 2.4), wall, 0, y, z - 1)
      this.far(box(60, 0.95, 0.2), floor % 2 ? wall : band, 0, y + 0.55, z + 0.1)
      this.far(box(60, 2.5, 0.2), recess, 0, y + 1.25, z - 2)
      for (let x = -22; x <= 22; x += 4) {
        this.far(box(0.95, 1.9, 0.1), door, x - 0.8, y + 1.1, z - 1.88)
        this.far(box(1.3, 0.9, 0.1), glass, x + 0.9, y + 1.55, z - 1.88)
      }
      for (let i = 0; i < 6; i++) {
        const x = -21 + ((i * 7.3 + floor * 3.1) % 42)
        this.far(new THREE.CylinderGeometry(0.03, 0.03, 2.2, 6).rotateX(Math.PI / 2), wall, x, y + 1.05, z + 1.1)
        for (let k = 0; k < 3; k++)
          this.far(box(0.05, 0.65, 0.5), lambert(laundry[(i + k + floor) % 6]), x, y + 0.7, z + 0.55 + k * 0.62)
      }
    }

    const label = document.createElement('canvas')
    label.width = label.height = 256
    const c = label.getContext('2d')!
    c.fillStyle = '#d7232b'
    c.font = '900 230px "Archivo Variable"'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillText('88', 128, 140, 250)
    const map = new THREE.CanvasTexture(label)
    map.colorSpace = THREE.SRGBColorSpace
    this.far(box(3.6, 14, 0.4), wall, -9.2, 9.8, z + 0.3)
    this.far(new THREE.PlaneGeometry(2.7, 2.7), new THREE.MeshBasicMaterial({ map, transparent: true }), -9.2, 5.4, z + 0.52)
  }

  private buildTable() {
    const cloth = lambert(0xc9202a)
    const top = this.add(new THREE.CylinderGeometry(1, 1, 0.08, 64), cloth, 0, TABLE_TOP - 0.04, 0)
    top.scale.set(5.9, 1, 1.55)
    const skirt = this.add(new THREE.CylinderGeometry(1, 1.02, TABLE_TOP, 72, 1, true), lambert(0xb51a24), 0, TABLE_TOP / 2 - 0.03, 0)
    skirt.scale.set(5.88, 1, 1.53)
    const susan = this.add(new THREE.CylinderGeometry(1, 1, 0.06, 64), lambert(0xe9dcc0), 0, TABLE_TOP + 0.03, TOSS_Z)
    susan.scale.set(4.3, 1, 1.12)
    const plate = this.add(new THREE.CylinderGeometry(1, 0.86, 0.13, 64), lambert(0xffffff), 0, TABLE_TOP + 0.12, TOSS_Z)
    plate.scale.set(3.9, 1, 0.98)
    const rim = this.add(new THREE.TorusGeometry(1, 0.016, 8, 72).rotateX(Math.PI / 2), lambert(0x2e6fae), 0, TABLE_TOP + 0.19, TOSS_Z)
    rim.scale.set(3.8, 1, 0.94)
    const post = new THREE.CylinderGeometry(0.06, 0.06, 6.6, 12)
    const base = new THREE.CylinderGeometry(0.34, 0.42, 0.16, 20)
    for (const x of [-6.3, 6.3]) {
      this.add(post, lambert(0x33343a), x, 3.3, TOSS_Z)
      this.add(base, lambert(0x33343a), x, 0.08, TOSS_Z)
    }
  }

  setSeats(seats: { color: string; variant: number }[]) {
    for (const p of this.people) {
      this.scene.remove(p.group)
      p.dispose()
    }
    this.people.length = 0
    seats.forEach((s) => this.addSeat(s))
  }

  addSeat(seat: { color: string; variant: number }) {
    const p = new Person(seat.color, seat.variant)
    p.group.position.z = SEAT_Z
    this.people.push(p)
    this.scene.add(p.group)
    this.people.forEach((q, i) => (q.group.position.x = this.seatX(i)))
  }

  private seatX(i: number) {
    const n = this.people.length
    return (i - (n - 1) / 2) * Math.min(2.4, 10.6 / Math.max(1, n))
  }

  setShot(shot: Shot) {
    this.shot = shot
    this.people.forEach((p, i) => (p.cheering = typeof shot === 'object' && shot.winner === i))
  }

  clearTable() {
    this.poured = -1
    this.pile.count = 0
    this.flying.count = 0
    this.tossTime = -1
    this.lineShown = false
    this.people.forEach((p) => p.clean())
  }

  pour(round: number) {
    this.poured = round
    this.pourTime = 0
    this.flying.count = 0
    this.tossTime = -1
    this.people.forEach((p) => p.clean())
  }

  setLine(height: number) {
    this.lineShown = true
    this.lineHeight = height
    const { ctx: c, texture } = this.sign
    c.clearRect(0, 0, 256, 256)
    c.beginPath()
    c.arc(128, 128, 126, 0, 7)
    c.fillStyle = '#d7232b'
    c.fill()
    c.beginPath()
    c.arc(128, 128, 98, 0, 7)
    c.fillStyle = '#fff'
    c.fill()
    c.fillStyle = '#1c1a1f'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = '900 122px "Archivo Variable"'
    c.fillText(String(height), 128, 136)
    texture.needsUpdate = true
  }

  setShaking(on: boolean) {
    this.people.forEach((p) => (p.shaking = on))
  }

  toss(tosses: { height: number; over: boolean }[], round: number) {
    this.tosses = tosses.map((t) => ({ ...t, crossed: false, landed: false }))
    this.tossTime = 0
    this.strands = []
    this.flying.count = tosses.length * PER_TOSS
    const color = new THREE.Color()
    tosses.forEach((t, seat) => {
      for (let i = 0; i < PER_TOSS; i++) {
        const onHead = t.over && i % 3 !== 0
        const onFloor = t.over && !onHead
        this.strands.push({
          dx: rand(-0.42, 0.42), dy: rand(-0.6, 0), dz: rand(-0.25, 0.25),
          lag: Math.random() ** 2 * 0.35,
          spin: new THREE.Vector3(rand(-7, 7), rand(-7, 7), rand(-7, 7)),
          toX: rand(-0.55, 0.55),
          toY: onHead ? rand(2, 2.8) : onFloor ? 0.04 : TABLE_TOP + rand(0.25, 0.5),
          toZ: onHead ? SEAT_Z + rand(-0.4, 0.4) : onFloor ? rand(2, 3.2) : TOSS_Z + rand(-0.6, 0.6),
        })
        const from = Math.floor(Math.random() * (round + 1))
        this.flying.setColorAt(seat * PER_TOSS + i, color.set(BLESSINGS[from].color))
      }
    })
    if (this.flying.instanceColor) this.flying.instanceColor.needsUpdate = true
  }

  /** How high a seat's toss is right now, for the number that rides on it. */
  liveHeight(seat: number): number {
    const t = this.tosses[seat]
    if (!t || this.tossTime < 0) return 0
    // Everyone climbs at the same speed, so the biggest tosses are settled last.
    const p = Math.min(1, this.tossTime / RISE_SECONDS)
    return Math.min(t.height, 100 * (1 - (1 - p) ** 1.8))
  }

  /** Canvas position, in CSS pixels, of a point above a seat's place. */
  project(seat: number, height: number | 'plate' | 'cloth') {
    const y = height === 'cloth' ? 0.42 : height === 'plate' ? TABLE_TOP + 0.3 : worldY(height)
    const v = new THREE.Vector3(this.seatX(seat), y, height === 'cloth' ? 1.5 : TOSS_Z).project(this.camera)
    const el = this.renderer.domElement
    return { x: ((v.x + 1) / 2) * el.clientWidth, y: ((1 - v.y) / 2) * el.clientHeight }
  }

  update(dt: number) {
    this.time += dt
    this.updatePile(dt)
    this.updateToss(dt)
    this.updateLine(dt)
    for (const p of this.people) p.update(dt, this.time)
    this.updateCamera(dt)
    this.renderer.render(this.scene, this.camera)
  }

  private updatePile(dt: number) {
    if (this.poured < 0) return
    this.pourTime += dt
    this.pile.count = (this.poured + 1) * PER_POUR
    const first = this.pourTime < 2 ? this.poured * PER_POUR : this.pile.count
    for (let i = first; i < this.pile.count; i++) {
      const s = this.pileSpots[i]
      const t = Math.max(0, Math.min(1, (this.pourTime - s.delay) / 0.55))
      this.dummy.position.copy(s.pos)
      this.dummy.position.y += (1 - t * t) * 6.5
      this.dummy.rotation.set(s.rot.x + (1 - t) * 5, s.rot.y, s.rot.z + (1 - t) * 4)
      this.dummy.updateMatrix()
      this.pile.setMatrixAt(i, this.dummy.matrix)
    }
    this.pile.instanceMatrix.needsUpdate = true
  }

  private updateToss(dt: number) {
    if (this.tossTime < 0) return
    this.tossTime += dt
    const t = this.tossTime
    const fall = Math.max(0, Math.min(1, (t - RISE_SECONDS - HANG_SECONDS) / FALL_SECONDS))
    this.tosses.forEach((toss, seat) => {
      const height = this.liveHeight(seat)
      if (toss.over && !toss.crossed && height > this.lineHeight) {
        toss.crossed = true
        this.wobble = 1
        this.onCross?.(seat)
      }
      if (toss.over && !toss.landed && fall > 0.9) {
        toss.landed = true
        this.people[seat].splat()
        this.onSplat?.(seat)
      }
      this.people[seat].lift = Math.sin(Math.min(1, t / 0.7) * Math.PI)
      const x = this.seatX(seat)
      const y = worldY(height)
      const open = 0.45 + 0.55 * Math.min(1, t / 0.5) + (toss.crossed ? 0.5 : 0)
      const amount = toss.height > 0 ? 1 : 0
      for (let i = 0; i < PER_TOSS; i++) {
        const s = this.strands[seat * PER_TOSS + i]
        const lag = s.lag * (y - worldY(0)) * (1 - Math.min(1, t / RISE_SECONDS))
        const topY = y + s.dy * open - lag
        const d = this.dummy
        d.position.set(
          x + s.dx * open + (s.toX - s.dx * open) * fall,
          topY + (s.toY - topY) * fall * fall,
          TOSS_Z + s.dz * open + (s.toZ - TOSS_Z - s.dz * open) * fall)
        const turn = fall < 1 ? t : TOSS_SECONDS
        d.rotation.set(s.spin.x * turn, s.spin.y * turn, s.spin.z * turn)
        // Strands that hit a head are replaced by the ones that stay on it.
        const gone = toss.landed && s.toY > 1.9
        d.scale.setScalar(gone ? 0 : amount)
        d.updateMatrix()
        this.flying.setMatrixAt(seat * PER_TOSS + i, d.matrix)
        d.scale.setScalar(1)
      }
    })
    this.flying.instanceMatrix.needsUpdate = true
  }

  private updateLine(dt: number) {
    this.line.visible = this.lineShown
    this.line.position.y = damp(this.line.position.y, worldY(this.lineHeight), 7, dt)
    this.wobble = damp(this.wobble, 0, 3, dt)
    const p = this.tape.geometry.attributes.position
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i)
      const shape = Math.cos((x / 12.6) * Math.PI)
      p.setZ(i, Math.sin(this.time * 26 + x * 2.2) * 0.22 * this.wobble * shape)
    }
    p.needsUpdate = true
  }

  private updateCamera(dt: number) {
    const el = this.renderer.domElement
    const w = el.clientWidth
    const h = el.clientHeight
    const size = this.renderer.getSize(new THREE.Vector2())
    if (size.x !== w || size.y !== h) this.renderer.setSize(w, h, false)

    // x, y and distance of the camera, then the height it looks at.
    const to = this.shot === 'lobby' ? [-3.6, 4.1, 19, 2.9]
      : this.shot === 'table' ? [0, 3.9, 15.6, 3.15]
      : [this.seatX(this.shot.winner) - 1.9, 3, 8.6, 2.35]
    const e = this.eye
    e.set(damp(e.x, to[0], 3, dt), damp(e.y, to[1], 3, dt), damp(e.z, to[2], 3, dt), damp(e.w, to[3], 3, dt))
    this.camera.aspect = w / h
    // Keep both posts in view when the screen is narrower than 16:9.
    const half = Math.tan(THREE.MathUtils.degToRad(15)) * Math.max(1, 16 / 9 / this.camera.aspect)
    this.camera.fov = THREE.MathUtils.radToDeg(Math.atan(half)) * 2
    this.camera.position.set(e.x, e.y, e.z)
    this.camera.lookAt(e.x, e.w, 0)
    this.camera.updateProjectionMatrix()
    this.camera.updateMatrixWorld()
  }
}
