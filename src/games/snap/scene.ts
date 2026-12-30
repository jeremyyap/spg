import * as THREE from 'three'
import { type Error, MIDDLE, type View, WIDTH } from './rules'
import { type Box, esplanade, friend, type Landmark, merlion, type Pose } from './models'

/** How far away the landmarks are. Far enough that they grow and slide as in a real photo. */
const FAR = 45

const V = (x: number, y: number, z = 0) => new THREE.Vector3(x, y, z)

interface Shot {
  title: string
  /** The camera of the perfect photo. */
  right: View
  landmark: () => Landmark
  /** Where the landmark's own 0 seems to be then, in metres next to the friend, and how big its 1 is. */
  at: { x: number; y: number; size: number }
  pose: Pose
}

const low = (height: number, distance: number): View => ({ yaw: 0, pitch: Math.asin((height - MIDDLE) / distance), distance })

export const SHOTS: Shot[] = [
  {
    title: 'Drink from the Merlion',
    right: low(0.9, 2),
    landmark: merlion,
    at: { x: 0.21, y: 0.9, size: 0.86 },
    pose: {
      head: V(-0.31, 1.32),
      back: 0.62,
      open: true,
      arms: [[V(-0.36, 1.07, -0.13), V(-0.42, 0.86, -0.17), V(-0.26, 0.72, -0.16)], [V(-0.36, 1.07, 0.13), V(-0.47, 0.86, 0.19), V(-0.33, 0.7, 0.19)]],
      palms: [V(0, 1), V(0, 0, -1)],
    },
  },
  {
    title: 'Hold the Esplanade durian',
    right: low(1.13, 2),
    landmark: esplanade,
    at: { x: 0.24, y: 1.13, size: 0.52 },
    pose: {
      head: V(-0.4, 1.52),
      back: 0,
      open: false,
      arms: [[V(-0.42, 1.27, -0.13), V(-0.2, 1.47, -0.12), V(0.1, 1.485, -0.02)], [V(-0.42, 1.27, 0.13), V(-0.26, 1.02, 0.12), V(0.08, 1.075, 0.04)]],
      palms: [V(0, -1), V(0, 1)],
    },
  },
]

function sky() {
  const g = new THREE.SphereGeometry(400, 32, 24)
  const top = new THREE.Color('#3f9fe0')
  const low = new THREE.Color('#e4f4fb')
  const colors: number[] = []
  const c = new THREE.Color()
  for (let i = 0; i < g.attributes.position.count; i++) {
    c.lerpColors(low, top, Math.max(0, Math.min(1, g.attributes.position.getY(i) / 230)))
    colors.push(c.r, c.g, c.b)
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide }))
}

/** Things at every distance, because they slide past each other when the camera moves. That is what makes it a photo and not a sticker. */
function bay() {
  const g = new THREE.Group()
  const mat = (color: number) => new THREE.MeshLambertMaterial({ color })
  const add = (geometry: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number) => {
    const o = new THREE.Mesh(geometry, m)
    o.position.set(x, y, z)
    g.add(o)
    return o
  }
  add(new THREE.PlaneGeometry(900, 900).rotateX(-Math.PI / 2), new THREE.MeshPhongMaterial({ color: 0x3f8fb0, shininess: 60 }), 0, -0.5, 0)
  // The promenade, with lines to show how it lies.
  add(new THREE.BoxGeometry(60, 0.5, 12), mat(0xd9c9ae), 0, -0.25, 1.5)
  for (let i = -12; i <= 12; i++) add(new THREE.BoxGeometry(0.03, 0.01, 12), mat(0xb7a488), i * 1.2, 0.002, 1.5)
  for (const z of [-3.2, -1.6, 0]) add(new THREE.BoxGeometry(60, 0.01, 0.03), mat(0xb7a488), 0, 0.002, z)
  const post = new THREE.CylinderGeometry(0.05, 0.06, 0.5, 14)
  for (let i = -10; i <= 10; i++) {
    add(post, mat(0x3d4450), i * 1.3 + 0.6, 0.25, -4.1)
    add(new THREE.SphereGeometry(0.065, 14, 10), mat(0x3d4450), i * 1.3 + 0.6, 0.52, -4.1)
    const chain = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.013, 6, 20, 2.26), mat(0x59616e))
    chain.position.set(i * 1.3 + 1.25, 0.73, -4.1)
    chain.rotation.z = Math.PI + 0.44
    chain.scale.y = 0.5
    g.add(chain)
  }
  // Palms on an island between here and there, out of the way of the perfect shot.
  const leaf = new THREE.ConeGeometry(0.28, 2.3, 4).translate(0, 1.1, 0)
  for (const [x, z, h] of [[-9.5, -18, 4.6], [-6.6, -20, 5.3], [10.5, -19, 5], [13.5, -21, 4.3], [-15, -24, 5.5], [18, -26, 5.8]]) {
    add(new THREE.CylinderGeometry(0.09, 0.17, h, 8), mat(0x8c6b48), x, h / 2 - 0.5, z)
    for (let i = 0; i < 9; i++) {
      const o = add(leaf, mat(i % 2 ? 0x3f9b46 : 0x2f8240), x, h - 0.5, z)
      o.rotation.set(0, (i / 9) * Math.PI * 2, 0)
      o.rotateX(1.75 + (i % 3) * 0.18)
      o.scale.z = 0.3
    }
    add(new THREE.CylinderGeometry(1.4, 1.7, 0.5, 20), mat(0x6fae55), x, -0.4, z)
  }
  // Boats on the water.
  for (const [x, z, c] of [[-14, -32, 0xd7232b], [22, -36, 0xf5b21e]]) {
    add(new THREE.BoxGeometry(4.5, 0.9, 1.5), mat(0x8a5230), x, -0.1, z)
    add(new THREE.BoxGeometry(2.9, 0.9, 1.3), mat(c), x + 0.3, 0.8, z)
  }
  // The city, pale with distance.
  const tones = [0xb9cfdc, 0xa9c3d3, 0xc8d9e2, 0x9db9cb]
  for (let i = 0; i < 46; i++) {
    const a = (i / 45 - 0.5) * 2.6
    const r = 150 + ((i * 37) % 40)
    const h = 14 + ((i * 53) % 34)
    const w = 6 + ((i * 29) % 7)
    const o = add(new THREE.BoxGeometry(w, h, w), mat(tones[i % 4]), Math.sin(a) * r, h / 2 - 0.5, -Math.cos(a) * r)
    o.rotation.y = -a + 0.3
  }
  add(new THREE.BoxGeometry(420, 3, 6), mat(0x86b57f), 0, 0.6, -140)
  return g
}

/** One shot: the friend stands still while the camera moves around them. */
export class SnapScene {
  private readonly scene = new THREE.Scene()
  readonly camera = new THREE.PerspectiveCamera(30, 1, 0.1, 900)
  private readonly landmark: Landmark
  private readonly box: Box
  private readonly scale: number
  readonly shot: Shot

  constructor(shot: Shot, color: string) {
    this.shot = shot
    this.scene.add(sky(), bay(), new THREE.HemisphereLight(0xffffff, 0xb9a98c, 2.1))
    const sun = new THREE.DirectionalLight(0xfff2dc, 2.3)
    sun.position.set(-4, 7, 6)
    this.scene.add(sun, friend(shot.pose, color))

    // Goes straight behind where it has to appear, as seen from the perfect spot.
    this.landmark = shot.landmark()
    this.box = this.landmark.box
    const { group } = this.landmark
    this.place(shot.right, 1)
    const eye = this.camera.position
    const target = V(shot.at.x, shot.at.y)
    const times = (eye.z + FAR) / eye.z
    group.position.copy(eye).addScaledVector(target.sub(eye), times)
    this.scale = shot.at.size * times
    group.scale.setScalar(this.scale)
    this.scene.add(group)
  }

  private place(v: View, aspect: number) {
    const c = this.camera
    const flat = Math.cos(v.pitch) * v.distance
    c.position.set(Math.sin(v.yaw) * flat, MIDDLE + Math.sin(v.pitch) * v.distance, Math.cos(v.yaw) * flat)
    c.aspect = aspect
    c.fov = (2 * Math.atan(WIDTH / 2 / aspect / v.distance) * 180) / Math.PI
    c.lookAt(0, MIDDLE, 0)
    c.updateProjectionMatrix()
    c.updateMatrixWorld()
  }

  /** The frame around the landmark, in parts of the picture's width. x and y are its middle, from the top left. */
  frame(v: View, aspect: number): Box {
    this.place(v, aspect)
    const { group } = this.landmark
    const middle = V(this.box.x, this.box.y).multiplyScalar(this.scale).add(group.position)
    const depth = -middle.clone().applyMatrix4(this.camera.matrixWorldInverse).z
    const p = middle.project(this.camera)
    // This much of the picture's width is one metre, that far away.
    const metre = v.distance / depth / WIDTH
    return { x: (p.x + 1) / 2, y: (1 - p.y) / 2 / aspect, w: this.box.w * this.scale * metre, h: this.box.h * this.scale * metre }
  }

  error(v: View, aspect: number, focus: number): Error {
    const want = this.frame(this.shot.right, aspect)
    const is = this.frame(v, aspect)
    return { off: Math.hypot(is.x - want.x, is.y - want.y) / want.w, size: is.w / want.w, focus }
  }

  draw(renderer: THREE.WebGLRenderer, v: View, aspect: number, t: number) {
    this.landmark.update?.(t)
    this.place(v, aspect)
    renderer.clear()
    renderer.render(this.scene, this.camera)
  }

  dispose() {
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh
      m.geometry?.dispose()
      for (const x of [m.material].flat()) {
        ;(x as THREE.MeshPhongMaterial | undefined)?.map?.dispose()
        x?.dispose()
      }
    })
  }
}
