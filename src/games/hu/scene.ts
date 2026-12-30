import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { beginFrame, cell, damp, drawIn, fill, type PartyScene, type Rect } from '../../tv/stage'
import { type Face, face } from './art'
import type { finished } from './rules'
import { isSuited, suitOf, type Tile } from './tiles'

/** Sizes in hundredths of the screen's width, like the text on top. The middle of the screen is 0, 0. */
const SIZE = { w: 6.3, h: 8.4, d: 3.4 }
const STEP = 6.55
const GAP = 1.7
const HAND_Y = -9.2
/** How far away the camera is. Far enough that tiles at the sides don't lean much. */
const FAR = 130
/** The four of a Kong, at the right end of the hand. */
const SET_ASIDE = { scale: 0.72, gap: 3 }
const DISCARDS = { x: 23, y: 7, scale: 0.72 }
const PETS = { x: -39, y: 7.2, scale: 1.08 }
const BELOW_ANSWER = 0.9
const LANDING = { x: 0, y: 8.2, scale: 1.72 }
const FACES: Face[] = [31, 32, 33, 27, 28, 29, 30, 0]

interface Piece {
  group: THREE.Group
  face: Face
  to: { x: number; y: number; z: number; scale: number; turn: number }
  /** Counts down before it starts to move. */
  wait: number
}

function felt() {
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const g = c.getContext('2d')!
  g.fillStyle = '#1f6f50'
  g.fillRect(0, 0, 256, 256)
  for (let i = 0; i < 9000; i++) {
    g.fillStyle = i % 2 ? '#ffffff0a' : '#0000000d'
    g.fillRect(Math.random() * 256, Math.random() * 256, 1.6, 1.6)
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(12, 12)
  return t
}

/** A mahjong table from above. In the lobby everyone gets a tile. */
export class HuScene implements PartyScene {
  private readonly scene = new THREE.Scene()
  private readonly camera = new THREE.PerspectiveCamera(25, 1, 10, 400)
  private readonly sun = new THREE.DirectionalLight(0xfff4e0, 2.3)
  private readonly front = new RoundedBoxGeometry(SIZE.w, SIZE.h, SIZE.d * 0.68, 4, 0.55)
  private readonly back = new RoundedBoxGeometry(SIZE.w, SIZE.h, SIZE.d * 0.5, 4, 0.55)
  private readonly plane = new THREE.PlaneGeometry(SIZE.w * 0.9, SIZE.h * 0.9)
  private readonly ivory = new THREE.MeshStandardMaterial({ color: 0xfffaea, roughness: 0.35 })
  private readonly jade = new THREE.MeshStandardMaterial({ color: 0x16875a, roughness: 0.4 })
  private readonly faces = new Map<Face, THREE.MeshStandardMaterial>()
  /** Shows which tile won. */
  private readonly glow = new THREE.Mesh(new RoundedBoxGeometry(SIZE.w + 1.1, SIZE.h + 1.1, 0.5, 3, 0.25), new THREE.MeshBasicMaterial({ color: 0xffc91f }))

  /** The places of the lobby, each with a tile or more of this size. */
  private seats: { group: THREE.Group; color: string; w: number }[] = []
  private readonly table = new THREE.Mesh<THREE.PlaneGeometry, THREE.Material>(new THREE.PlaneGeometry(500, 500))
  private readonly felt = new THREE.MeshStandardMaterial({ map: felt(), roughness: 1 })
  /** Leaves only the shadows, on the colour of a place. */
  private readonly bare = new THREE.ShadowMaterial({ opacity: 0.25 })
  private pieces: Piece[] = []
  private hand: Piece[] = []
  private pets: Piece[] = []
  /** The four of a Kong. */
  private aside: Piece[] = []
  private discards = 0
  private current?: Piece
  private area: Rect = { x: 0, y: 0, w: 1, h: 1 }

  constructor(private readonly renderer: THREE.WebGLRenderer) {
    this.table.receiveShadow = true
    this.sun.position.set(-40, 60, 90)
    this.sun.castShadow = true
    this.sun.shadow.mapSize.set(2048, 2048)
    this.sun.shadow.radius = 5
    this.sun.shadow.bias = -0.0008
    Object.assign(this.sun.shadow.camera, { left: -75, right: 75, top: 60, bottom: -60, near: 10, far: 220 })
    this.glow.visible = false
    this.scene.add(this.table, this.sun, new THREE.HemisphereLight(0xffffff, 0xb8c8bc, 2.1), this.glow)
    this.camera.position.set(0, -14, FAR)
    this.camera.lookAt(0, 0, 0)
  }

  private texture(f: Face) {
    const t = new THREE.CanvasTexture(face(f))
    t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = 8
    return t
  }

  private tile(f: Face): THREE.Group {
    let m = this.faces.get(f)
    if (!m) this.faces.set(f, (m = new THREE.MeshStandardMaterial({ map: this.texture(f), roughness: 0.35 })))
    const front = new THREE.Mesh(this.front, this.ivory)
    const back = new THREE.Mesh(this.back, this.jade)
    const print = new THREE.Mesh(this.plane, m)
    back.position.z = SIZE.d * 0.25
    front.position.z = SIZE.d * 0.66
    print.position.z = SIZE.d + 0.01
    front.castShadow = back.castShadow = front.receiveShadow = back.receiveShadow = print.receiveShadow = true
    return new THREE.Group().add(back, front, print)
  }

  private clear() {
    this.pieces.forEach((p) => this.scene.remove(p.group))
    this.seats.forEach((p) => this.scene.remove(p.group))
    this.pieces = []
    this.seats = []
    this.hand = []
    this.pets = []
    this.aside = []
    this.discards = 0
    this.current = undefined
    this.glow.visible = false
  }

  private place(color: string, w: number, tiles: THREE.Group[]) {
    const group = new THREE.Group().add(...tiles)
    this.seats.push({ group, color, w })
    this.scene.add(group)
  }

  // ---- Lobby and results ----

  setPlaces(colors: string[]) {
    this.clear()
    this.colors = []
    colors.forEach((c) => this.addPlace(c))
  }
  private colors: string[] = []

  private addPlace(color: string) {
    const t = this.tile(FACES[this.colors.length % FACES.length])
    this.colors.push(color)
    this.place(color, SIZE.w, [t])
  }

  showSample() {
    this.setPlaces([])
    const tiles = [31, 32, 33].map((f, i) => {
      const t = this.tile(f)
      t.position.x = (i - 1) * STEP
      return t
    })
    this.place('#1f6f50', STEP * 3, tiles)
  }

  setArea(area: Rect) {
    this.area = area
  }

  rect(i: number): Rect {
    return cell(this.area, this.seats.length, i)
  }

  /** Only the table, because the hands of the game go on top of it. */
  showWinner() {
    this.clear()
  }

  // ---- In the game ----

  private add(f: Face, at: Piece['to'], to: Piece['to'], wait = 0): Piece {
    const p: Piece = { group: this.tile(f), face: f, to, wait }
    place(p.group, at)
    this.pieces.push(p)
    this.scene.add(p.group)
    return p
  }

  /** A new hand slides in, with a gap between suits. `spread` leaves gaps between groups instead. */
  deal(hand: readonly Tile[], animals: readonly Face[]) {
    this.clear()
    const row = line(gapsBySuit(hand))
    this.hand = hand.map((t, i) => this.add(t, spot(row[i], HAND_Y - 26), spot(row[i], HAND_Y), i * 0.022))
    animals.forEach((a, i) => this.pet(this.add(a, spot(-75, PETS.y), spot(0, 0), 0.15 + i * 0.08)))
  }

  private pet(p: Piece) {
    p.to = spot(PETS.x + this.pets.length * STEP * PETS.scale, PETS.y, PETS.scale)
    this.pets.push(p)
  }

  /** A tile drops onto the middle of the table. */
  land(f: Face) {
    const { x, y, scale } = LANDING
    this.current = this.add(f, { x: x + 7, y: y + 3, z: 55, scale, turn: 0.5 }, spot(x, y, scale))
  }

  /** The tile in the middle goes to the animals, to its three of a kind, or to the other tiles that nobody won with. */
  passOn(kong = false) {
    const p = this.current
    this.current = undefined
    if (!p) return
    if (kong) {
      this.aside = [...this.hand.filter((x) => x.face === p.face), p]
      this.hand = this.hand.filter((x) => x.face !== p.face)
      return this.lineUp(this.hand.map((x) => x.face as Tile))
    }
    if (typeof p.face === 'string') this.pet(p)
    else p.to = spot(DISCARDS.x + this.discards++ * STEP * DISCARDS.scale, DISCARDS.y, DISCARDS.scale)
  }

  /** Moves the hand to its places, a gap between suits, with any Kong at the end. */
  private lineUp(tiles: Tile[]) {
    this.places(gapsBySuit(tiles)).forEach((x, i) => (this.hand[i].to = spot(x, HAND_Y)))
  }

  /** Where the tiles of the hand go, and puts any Kong after them, with everything in the middle of the screen. */
  private places(gaps: boolean[], scale = 1): number[] {
    const row = line(gaps).map((x) => x * scale)
    if (!this.aside.length) return row
    const step = STEP * SET_ASIDE.scale
    const width = this.aside.length * step + SET_ASIDE.gap
    const end = row[row.length - 1] + (STEP * scale - width) / 2
    this.aside.forEach((p, i) => (p.to = spot(end + SET_ASIDE.gap + (i + 0.5) * step, HAND_Y - (SIZE.h * (1 - SET_ASIDE.scale)) / 2, SET_ASIDE.scale)))
    return row.map((x) => x - width / 2)
  }

  /** The winning tile joins the hand, which falls into its groups. */
  reveal({ groups, win: goes }: ReturnType<typeof finished>) {
    const win = this.current
    if (!win) return
    this.current = undefined
    // A Kong already stands next to the hand.
    const left = groups.flatMap((g, i) => (g.length === 4 ? [] : g.map((t, n) => ({ t, first: !n, wins: i === goes.group && n === goes.at }))))
    const scale = 0.95
    const row = this.places(left.map(({ first }, i) => i > 0 && first), scale)
    const free = new Set(this.hand)
    left.forEach(({ t, wins }, i) => {
      const p = wins ? win : [...free].find((x) => x.face === t)!
      free.delete(p)
      p.to = { ...spot(row[i], HAND_Y, scale), z: wins ? 3.9 : 0 }
    })
    // Out from under the answer.
    for (const p of this.pieces) if (p.to.y === PETS.y || p.to.y === DISCARDS.y) p.to.y = BELOW_ANSWER
    this.glow.visible = true
    this.glow.userData.piece = win
  }

  update(dt: number) {
    const { W, H } = beginFrame(this.renderer)
    const u = Math.min(W / 100, H * 0.0178)
    this.camera.aspect = W / H
    this.camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(H / u / 2 / FAR))
    this.camera.updateProjectionMatrix()

    this.seats.forEach((p, i) => {
      const r = this.rect(i)
      p.group.position.set((r.x + r.w / 2 - W / 2) / u, (H / 2 - r.y - r.h / 2) / u, 0)
      p.group.scale.setScalar(Math.min(2.8, (r.w / u) * 0.62 / p.w, (r.h / u) * 0.6 / SIZE.h))
    })
    for (const p of this.pieces) {
      if ((p.wait -= dt) > 0) continue
      const { position: at, rotation, scale } = p.group
      const { to } = p
      at.x = damp(at.x, to.x, 13, dt)
      at.y = damp(at.y, to.y, 13, dt)
      at.z = damp(at.z, to.z, 17, dt)
      rotation.z = damp(rotation.z, to.turn, 13, dt)
      scale.setScalar(damp(scale.x, to.scale, 13, dt))
    }
    if (this.glow.visible) {
      const { group } = this.glow.userData.piece as Piece
      this.glow.position.set(group.position.x, group.position.y, group.position.z + 0.3)
      this.glow.scale.copy(group.scale)
    }
    this.table.material = this.seats.length ? this.bare : this.felt
    this.seats.forEach((p, i) => {
      drawIn(this.renderer, this.rect(i))
      fill(this.renderer, p.color)
      this.renderer.setViewport(0, 0, W, H)
      this.renderer.render(this.scene, this.camera)
    })
    if (this.seats.length) return
    drawIn(this.renderer, { x: 0, y: 0, w: W, h: H })
    this.renderer.render(this.scene, this.camera)
  }
}

const spot = (x: number, y: number, scale = 1): Piece['to'] => ({ x, y, z: 0, scale, turn: 0 })

function place(g: THREE.Group, at: Piece['to']) {
  g.position.set(at.x, at.y, at.z)
  g.rotation.z = at.turn
  g.scale.setScalar(at.scale)
}

const gapsBySuit = (tiles: readonly Tile[]) => {
  const kind = (t: Tile) => (isSuited(t) ? suitOf(t) : 3)
  return tiles.map((t, i) => i > 0 && kind(t) !== kind(tiles[i - 1]))
}

/** The middle of each tile in a row, with an extra gap before each one marked true. */
function line(gaps: boolean[]): number[] {
  let x = 0
  const xs = gaps.map((gap, i) => (x += (i ? STEP : 0) + (gap ? GAP : 0)))
  return xs.map((v) => v - x / 2)
}
