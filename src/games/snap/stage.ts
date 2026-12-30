import * as THREE from 'three'
import { paint } from '../../tv/stage'
import { bomber } from './bombers'
import { bicycle, dimSum, friend, leash, type Pose, posts, racket, soap, straps } from './friend'
import { bake, mat, V } from './kit'
import { artScience, cableCar, dragon, esplanade, flyer, hive, type Box, type Landmark, merlion, sands, stadium, supertree, tower, vortex } from './landmarks'
import { type Bomber, type Crossing, eyeOf, FAR, type Shot, type View, WIDTH } from './rules'
import { setting, sky } from './settings'
import { MIDDLE, SCENES, type Setting } from './shots'

interface Look { landmark: () => Landmark; pose: Pose; props?: () => THREE.Object3D }

const [UP, DOWN, RIGHT, IN] = [V(0, 1), V(0, -1), V(1, 0), V(0, 0, -1)]
const down = (x: number, y: number, z: number) => [V(x, y, z), V(x - 0.09, y - 0.21, z * 1.35), V(x + 0.02, y - 0.37, z * 1.4)]

/** In the order of `SCENES`. */
const LOOKS: Look[] = [
  {
    landmark: merlion,
    pose: { head: V(-0.31, 1.32), back: 0.62, mouth: 'open', arms: [down(-0.36, 1.07, -0.13), down(-0.36, 1.07, 0.13)], palms: [UP, IN] },
  },
  {
    landmark: esplanade,
    pose: {
      head: V(-0.4, 1.52),
      arms: [[V(-0.42, 1.27, -0.13), V(-0.2, 1.47, -0.12), V(0.1, 1.485, -0.02)], [V(-0.42, 1.27, 0.13), V(-0.26, 1.02, 0.12), V(0.08, 1.075, 0.04)]],
      palms: [DOWN, UP],
    },
  },
  {
    landmark: supertree,
    pose: {
      head: V(-0.34, 1.5), back: 0.12,
      arms: [down(-0.38, 1.25, -0.13), [V(-0.38, 1.25, 0.13), V(-0.14, 1.04, 0.16), V(0.23, 1.17, 0.05)]],
      palms: [IN, { fist: UP }],
    },
  },
  {
    landmark: sands,
    pose: {
      head: V(0.03, 1.72), hip: V(-0.04, 1.17),
      legs: [[V(0.2, 1.1, -0.05), V(0.2, 0.93, -0.03)], [V(-0.24, 1.1, 0.07), V(-0.24, 0.93, 0.05)]],
      arms: [[V(-0.01, 1.47, -0.13), V(0.21, 1.5, -0.15), V(0.38, 1.6, -0.12)], [V(-0.03, 1.47, 0.13), V(-0.24, 1.46, 0.16), V(-0.4, 1.56, 0.14)]],
      palms: [DOWN, DOWN],
    },
    props: () => posts(V(0.23, 0.87, -0.03), V(-0.21, 0.87, 0.05)),
  },
  {
    landmark: flyer,
    pose: {
      head: V(-0.27, 1.5), hip: V(-0.36, 0.89), mouth: 'open',
      legs: [[V(-0.02, 0.83, -0.08), V(-0.09, 0.5, -0.08)], [V(-0.09, 0.66, 0.09), V(-0.17, 0.4, 0.09)]],
      arms: [[V(-0.3, 1.26, -0.12), V(-0.16, 1.09, -0.17), V(0.03, 1.1, -0.17)], [V(-0.31, 1.26, 0.13), V(-0.18, 1.07, 0.19), V(0.03, 1.09, 0.17)]],
      palms: [{ fist: V(0, 0.2, 1) }, { fist: V(0.3, 1, 0) }],
    },
    props: () => bicycle(V(0.29, 0.78)),
  },
  {
    landmark: artScience,
    pose: {
      head: V(-0.36, 1.33), back: 0.25, mouth: 'open',
      arms: [[V(-0.4, 1.08, -0.13), V(-0.27, 1.02, -0.2), V(-0.1, 1.12, -0.16)], [V(-0.4, 1.09, 0.13), V(-0.24, 1.13, 0.17), V(-0.09, 1.31, 0.1)]],
      palms: [UP, { fist: V(0.3, 1) }],
    },
    props: () => racket(V(-0.09, 1.31, 0.09), V(0.04, 1.71, 0.06)),
  },
  {
    landmark: tower,
    pose: {
      head: V(-0.23, 1.42), back: 0.22, mouth: 'sing', eyesShut: true,
      arms: [[V(-0.28, 1.17, -0.13), V(0.02, 1.15, -0.2), V(0.27, 1.36, -0.22)], [V(-0.28, 1.17, 0.13), V(-0.13, 0.93, 0.19), V(0.045, 1.07, 0.05)]],
      palms: [UP, { fist: UP }],
    },
  },
  {
    landmark: stadium,
    pose: {
      head: V(0, 1.26), look: -1.25,
      arms: [[V(0.14, 1.0, -0.03), V(0.35, 1.09, 0), V(0.3, 1.29, 0.03)], [V(-0.18, 1.0, 0.03), V(-0.39, 1.09, 0.03), V(-0.33, 1.29, 0.05)]],
      palms: [V(-1, 0), RIGHT],
    },
  },
  {
    landmark: vortex,
    pose: {
      head: V(0, 1.22), back: 0.1, look: -1.05, eyesShut: true,
      arms: [[V(0.12, 0.98, -0.05), V(0.33, 1.05, 0), V(0.24, 1.27, 0.02)], [V(-0.17, 0.98, 0.05), V(-0.37, 0.93, 0.06), V(-0.38, 1.13, 0.08)]],
      palms: [V(-1, 0), { fist: UP }],
    },
    props: () => soap(V(0, 1.22), V(-0.38, 1.13, 0.08)),
  },
  {
    landmark: dragon,
    pose: {
      head: V(-0.4, 1.5),
      arms: [down(-0.44, 1.25, -0.13), [V(-0.44, 1.25, 0.13), V(-0.36, 1, 0.17), V(-0.13, 1.03, 0.08)]],
      palms: [IN, { fist: V(-0.3, 1) }],
    },
    props: () => leash(V(-0.12, 1.02, 0.09), V(0.245, 0.79, 0.02)),
  },
  {
    landmark: cableCar,
    pose: {
      head: V(-0.3, 1.52), back: 0.08,
      arms: [down(-0.34, 1.27, -0.13), [V(-0.34, 1.27, 0.13), V(-0.18, 1.07, 0.18), V(0.1, 1.13, 0.05)]],
      palms: [IN, { fist: RIGHT }],
    },
    props: () => straps(V(0.1, 1.13, 0.05), V(0.1, 0.83, 0.03), 0.13),
  },
  {
    landmark: hive,
    pose: {
      head: V(-0.37, 1.5), mouth: 'open',
      arms: [down(-0.41, 1.25, -0.13), [V(-0.41, 1.25, 0.13), V(-0.22, 1.11, 0.19), V(0.01, 1.37, 0.12)]],
      palms: [IN, { fist: V(-0.4, 1) }],
    },
    props: () => dimSum(V(0.01, 1.38, 0.13), V(0.24, 1.41, 0.08)),
  },
]

/** Photobombers walk past this far behind the friend. */
const PATH = 0.9
/** How wide they are, in metres. */
const WIDE: Record<Bomber, number> = { mynah: 0.6, cyclist: 1, uncle: 0.6, otters: 1.4, tour: 1.4 }

interface Set {
  landmark: Landmark
  scale: number
  landmarkGroup: THREE.Group
  friend: THREE.Group
  setting: THREE.Group
}

/** How much of the friend's world the picture shows from side to side, in metres. More when it is low, so that no landmark loses its top. */
export const widthFor = (aspect: number) => Math.max(WIDTH, 1.5 * aspect)

/** Whose photo it is. */
export interface Player { color: string; print: THREE.Texture }
export const printOf = (canvas: HTMLCanvasElement) => {
  const t = new THREE.CanvasTexture(canvas)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

/** All the scenes. One is enough for the whole TV, because only one is drawn at a time. They are made when they are first needed. */
export class Stage {
  private readonly scene = new THREE.Scene()
  private readonly camera = new THREE.PerspectiveCamera(30, 1, 0.1, 900)
  private readonly sets: Set[] = []
  private readonly settings = new Map<Setting, THREE.Group>()
  private readonly bombers = new Map<string, THREE.Group>()
  private readonly shirt = mat('#ffffff')
  private readonly print = new THREE.MeshBasicMaterial({ map: paint(4, () => {}) })

  constructor() {
    const sun = new THREE.DirectionalLight(0xfff2dc, 2.3)
    sun.position.set(-4, 7, 6)
    this.scene.add(sky(), new THREE.HemisphereLight(0xffffff, 0xb9a98c, 2.1), sun)
  }

  /** Makes a scene ready, so that it doesn't hold up the game later. */
  prepare(i: number): Set {
    if (this.sets[i]) return this.sets[i]
    const { at, right, setting: name } = SCENES[i]
    const look = LOOKS[i]
    const made = look.landmark()
    // Goes straight behind where it has to appear, as seen from the perfect spot.
    const eye = V(...eyeOf(right))
    const times = (eye.z + FAR) / eye.z
    const scale = at.size * times
    const landmarkGroup = bake(made.group)
    landmarkGroup.position.copy(eye).addScaledVector(V(at.x, at.y).sub(eye), times)
    landmarkGroup.scale.setScalar(scale)
    const all = friend(look.pose, this.shirt, this.print)
    if (look.props) all.add(look.props())
    const person = bake(all, [this.shirt, this.print])
    let place = this.settings.get(name)
    if (!place) {
      place = bake(setting(name))
      this.settings.set(name, place)
      this.scene.add(place)
    }
    this.scene.add(landmarkGroup, person)
    return (this.sets[i] = { landmark: made, scale, landmarkGroup, friend: person, setting: place })
  }

  private bomber(kind: Bomber, high: boolean) {
    const key = `${kind} ${high}`
    let g = this.bombers.get(key)
    if (!g) {
      g = bake(bomber(kind, high))
      this.bombers.set(key, g)
      this.scene.add(g)
    }
    return g
  }

  private point(v: View, aspect: number, width: number) {
    const c = this.camera
    c.position.set(...eyeOf(v))
    c.aspect = aspect
    c.fov = (2 * Math.atan(width / 2 / aspect / v.distance) * 180) / Math.PI
    c.lookAt(0, MIDDLE, 0)
    c.updateProjectionMatrix()
    c.updateMatrixWorld()
  }

  /** The frame around the landmark, in parts of the picture's width. x and y are its middle, from the top left. */
  frame(i: number, v: View, aspect: number): Box {
    const width = widthFor(aspect)
    this.point(v, aspect, width)
    const { landmark, landmarkGroup, scale } = this.prepare(i)
    const { x, y, w, h } = landmark.box
    const middle = V(x, y).multiplyScalar(scale).add(landmarkGroup.position)
    const depth = -middle.clone().applyMatrix4(this.camera.matrixWorldInverse).z
    const p = middle.project(this.camera)
    // This much of the picture's width is one metre, that far away.
    const metre = v.distance / depth / width
    return { x: (p.x + 1) / 2, y: (1 - p.y) / 2 / aspect, w: w * scale * metre, h: h * scale * metre }
  }

  /** Where a photobomber is now: in the middle of the landmark halfway through, and past its edges at both ends. */
  private cross(i: number, c: Crossing, ms: number) {
    const { at, right } = SCENES[i]
    const { box } = this.prepare(i).landmark
    const eye = V(...eyeOf(right))
    const k = (eye.z + PATH) / eye.z
    const x = eye.x + (at.x + box.x * at.size - eye.x) * k
    const y = eye.y + (at.y + box.y * at.size - eye.y) * k
    // A little less than all the way past, because the edges of a person don't cover much.
    const reach = (WIDE[c.kind] * 0.8 + box.w * at.size * k * 0.6) / c.ms
    const dx = (ms - c.at - c.ms / 2) * reach * (c.left ? -1 : 1)
    if (Math.abs(dx) > 2.6) return
    const high = y > 1.45
    const g = this.bomber(c.kind, high)
    g.visible = true
    const flies = c.kind === 'mynah'
    g.position.set(x + dx, flies ? y - 0.03 + Math.sin(ms / 90) * 0.05 : Math.abs(Math.sin(ms / 130)) * 0.035, -PATH)
    g.rotation.y = c.left ? Math.PI : 0
  }

  /** Draws a shot on the part of the screen that is set up for it. */
  draw(renderer: THREE.WebGLRenderer, shot: Shot, view: View, ms: number, player: Player, aspect: number) {
    const now = this.prepare(shot.scene)
    for (const s of this.sets) if (s) s.landmarkGroup.visible = s.friend.visible = s === now
    for (const g of this.settings.values()) g.visible = g === now.setting
    for (const g of this.bombers.values()) g.visible = false
    for (const c of shot.crossings) if (Math.abs(ms - c.at) < 5000) this.cross(shot.scene, c, ms)
    now.landmark.update?.(ms / 1000)
    this.shirt.color.set(player.color)
    this.print.map = player.print
    this.point(view, aspect, widthFor(aspect))
    renderer.render(this.scene, this.camera)
  }
}
