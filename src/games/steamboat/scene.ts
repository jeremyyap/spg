import * as THREE from 'three'
import { beginFrame, damp, type PartyScene, type Rect } from '../../tv/stage'
import { type FoodId } from './foods'
import { disposeCopy, model, tint } from './models'

const POT = 2.75
/** Food keeps this far from the edge. */
const ROOM = POT - 0.85
const SIZE = 0.98
/** Where food is while it cooks, and once it floats. */
const DEEP = -0.62
const AFLOAT = 0.1
const FLY = 0.55
/** For the title and the results. */
const SAMPLE: FoodId[] = ['prawn', 'fishball', 'tofu', 'mushroom', 'corn', 'cabbage', 'crabstick', 'dumpling', 'luncheon']
const TABLE = '#8c2f25'

const clamp = (x: number) => Math.max(0, Math.min(1, x))

type Leaving = { how: 'eat' | 'toss' | 'gone'; to: THREE.Vector3; since: number }

interface Swimmer {
  n: number
  food: FoodId
  body: THREE.Group
  ring: THREE.Mesh
  at: THREE.Vector2
  v: THREE.Vector2
  spin: number
  /** Since it was dropped, in seconds. It flies in from its cook first. */
  age: number
  from: THREE.Vector3
  up: number
  floating: boolean
  soggy: number
  ringOn: number
  guarded: boolean
  leaving?: Leaving
}

function paint(size: number, draw: (c: CanvasRenderingContext2D, n: number) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  draw(canvas.getContext('2d')!, size)
  const t = new THREE.CanvasTexture(canvas)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

const broth = () => paint(1024, (c, n) => {
  const g = c.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2)
  g.addColorStop(0, '#f3bb55')
  g.addColorStop(0.75, '#e5a03a')
  g.addColorStop(1, '#c97f26')
  c.fillStyle = g
  c.fillRect(0, 0, n, n)
  // Drops of oil and bits of spring onion.
  for (let i = 0; i < 90; i++) {
    const a = i * 2.39996
    const r = Math.sqrt(i / 90) * n * 0.47
    const [x, y] = [n / 2 + Math.cos(a) * r, n / 2 + Math.sin(a) * r]
    c.beginPath()
    if (i % 3) {
      c.ellipse(x, y, 5 + (i % 5) * 3, 4 + (i % 4) * 3, a, 0, 7)
      c.fillStyle = i % 2 ? '#ffd98480' : '#d9601f55'
      c.fill()
    } else {
      c.arc(x, y, 6, 0, 7)
      c.strokeStyle = '#5f9a35'
      c.lineWidth = 4
      c.stroke()
    }
  }
})

/** A ring of bubbles around food that is still safe. */
function bubbles() {
  const parts = 16
  const one = new THREE.SphereGeometry(0.115, 12, 8)
  const all = new Float32Array(one.getAttribute('position').count * 3 * parts)
  const index: number[] = []
  const at = one.getAttribute('position')
  for (let k = 0; k < parts; k++) {
    const a = (k / parts) * Math.PI * 2
    const s = 0.75 + 0.45 * Math.abs(Math.sin(k * 1.9))
    for (let i = 0; i < at.count; i++)
      all.set([at.getX(i) * s + Math.cos(a) * 0.76, at.getY(i) * s, at.getZ(i) * s + Math.sin(a) * 0.76], (k * at.count + i) * 3)
    for (const j of one.index!.array) index.push(j + k * at.count)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(all, 3))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}

/** One big pot for everyone, seen from above the table. */
export class SteamScene implements PartyScene {
  private readonly scene = new THREE.Scene()
  private readonly camera = new THREE.PerspectiveCamera(30, 1, 0.1, 60)
  private readonly soup: THREE.Mesh
  private readonly ring = bubbles()
  private readonly ringColor = new THREE.MeshPhongMaterial({ color: 0xffffff, emissive: 0x777777, shininess: 90 })
  private readonly foam: { mesh: THREE.Mesh; at: THREE.Vector2; age: number; life: number }[] = []
  private readonly froth: THREE.Mesh
  private swimmers: Swimmer[] = []
  private area: Rect = { x: 0, y: 0, w: 1, h: 1 }
  private view: Rect | undefined
  private time = 0
  private current = 0.25
  private swirl = 0
  private boiling = 0
  private wantBoil = false
  private level = 0
  private won = false
  private demo = false

  constructor(private readonly renderer: THREE.WebGLRenderer) {
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0xd8a884, 2.1))
    const sun = new THREE.DirectionalLight(0xfff1d6, 2)
    sun.position.set(-3, 8, 3)
    sun.castShadow = true
    sun.shadow.mapSize.set(2048, 2048)
    Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 16 })
    sun.shadow.normalBias = 0.02
    this.scene.add(sun)

    const table = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshLambertMaterial({ color: TABLE }))
    table.rotation.x = -Math.PI / 2
    table.position.y = -1.4
    table.receiveShadow = true
    // The part of the table that turns.
    const wood = new THREE.Mesh(new THREE.CylinderGeometry(4.3, 4.3, 0.22, 72), new THREE.MeshPhongMaterial({ color: 0xd9a066, shininess: 30 }))
    wood.position.y = -1.28
    wood.receiveShadow = true

    const steel = new THREE.MeshPhongMaterial({ color: 0xc3c9cd, shininess: 110, specular: 0xffffff, side: THREE.DoubleSide })
    const profile = [[POT - 0.25, -1.15], [POT, -0.9], [POT + 0.02, 0.32], [POT + 0.1, 0.4], [POT + 0.22, 0.38], [POT + 0.22, 0.3], [POT + 0.1, 0.28], [POT + 0.1, -0.95], [POT - 0.2, -1.2]].map(([x, y]) => new THREE.Vector2(x, y))
    const wallMesh = new THREE.Mesh(new THREE.LatheGeometry(profile, 96), steel)
    wallMesh.castShadow = wallMesh.receiveShadow = true
    const floor = new THREE.Mesh(new THREE.CircleGeometry(POT, 72), new THREE.MeshLambertMaterial({ color: 0xc98a35 }))
    floor.rotation.x = -Math.PI / 2
    floor.position.y = -1
    for (const s of [-1, 1]) {
      const grip = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.09, 12, 32), steel)
      grip.scale.z = 1.4
      grip.rotation.x = Math.PI / 2
      grip.position.set(s * (POT + 0.42), 0.18, 0)
      grip.castShadow = true
      this.scene.add(grip)
    }
    this.soup = new THREE.Mesh(new THREE.CircleGeometry(POT + 0.01, 96), new THREE.MeshPhongMaterial({ map: broth(), transparent: true, opacity: 0.66, shininess: 80, specular: 0x665533 }))
    this.soup.rotation.x = -Math.PI / 2
    this.soup.receiveShadow = true
    this.froth = new THREE.Mesh(new THREE.TorusGeometry(POT - 0.1, 0.34, 14, 90), new THREE.MeshLambertMaterial({ color: 0xfff6e2 }))
    this.froth.rotation.x = Math.PI / 2
    this.scene.add(table, wood, wallMesh, floor, this.soup, this.froth)

    const bubble = new THREE.SphereGeometry(0.09, 12, 8)
    const glassy = new THREE.MeshPhongMaterial({ color: 0xffe9bb, transparent: true, opacity: 0.75, shininess: 120, specular: 0xffffff })
    for (let i = 0; i < 34; i++) {
      const mesh = new THREE.Mesh(bubble, glassy)
      this.foam.push({ mesh, at: new THREE.Vector2(), age: Math.random(), life: 0.5 + Math.random() })
      this.scene.add(mesh)
    }
  }

  // ---- What the game asks for ----

  setPlaces() {
    this.clear()
    this.won = this.demo = false
  }

  clear() {
    for (const s of this.swimmers) this.remove(s)
    this.swimmers = []
    this.boil(false)
  }

  /** A pot of food for the title and the results. */
  private fill() {
    this.clear()
    SAMPLE.forEach((food, i) => {
      this.drop(-1 - i, food, 0)
      const s = this.swimmers[i]
      s.age = FLY
      s.floating = true
      s.up = 1
      const a = (i / 8) * Math.PI * 2
      s.at.set(i ? Math.cos(a) * 1.65 : 0, i ? Math.sin(a) * 1.65 : 0)
    })
    this.demo = true
  }

  showSample() {
    this.won = false
    this.fill()
  }

  showWinner() {
    this.fill()
    this.won = true
  }

  setArea(area: Rect) {
    this.area = area
  }

  rect() {
    return this.area
  }

  /** `side` is where the cook sits: -1 is left and 1 is right. */
  drop(n: number, food: FoodId, side: number) {
    const body = model(food)
    body.scale.setScalar(SIZE)
    const ring = new THREE.Mesh(this.ring, this.ringColor)
    ring.visible = false
    this.scene.add(body, ring)
    const at = new THREE.Vector2()
    // Wherever there is the most room.
    let best = -1
    for (let k = 0; k < 14; k++) {
      const a = Math.random() * Math.PI * 2
      const r = Math.sqrt(Math.random()) * ROOM
      const p = new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r)
      const gap = Math.min(3, ...this.swimmers.map((s) => s.at.distanceTo(p)))
      if (gap > best) (best = gap), at.copy(p)
    }
    this.swimmers.push({
      n, food, body, ring, at, v: new THREE.Vector2(), spin: Math.random() * 6, age: 0,
      from: new THREE.Vector3(side * 6.5, 2.2, 1), up: 0, floating: false, soggy: 0, ringOn: 0, guarded: false,
    })
  }

  /** How a piece is doing. `soggy` goes from 0 to 1. */
  look(n: number, floating: boolean, guarded: boolean, soggy: number) {
    const s = this.swimmers.find((x) => x.n === n && !x.leaving)
    if (s) Object.assign(s, { floating, guarded, soggy })
  }

  leave(n: number, how: Leaving['how'], side = 0) {
    const s = this.swimmers.find((x) => x.n === n && !x.leaving)
    if (!s) return
    const to = how === 'toss' ? new THREE.Vector3(s.at.x * 0.6, 7, 5.5) : new THREE.Vector3(side * 6.5, 2.6, 0.5)
    s.leaving = { how, to, since: 0 }
  }

  stir() {
    this.swirl = 3.4
  }

  topUp() {
    this.level = 0.22
  }

  boil(on: boolean) {
    this.wantBoil = on
  }

  private remove(s: Swimmer) {
    this.scene.remove(s.body, s.ring)
    disposeCopy(s.body)
  }

  // ---- Every frame ----

  private swim(dt: number) {
    const list = this.swimmers.filter((s) => !s.leaving)
    const speed = this.current + this.swirl
    for (const s of list) {
      const { at, v } = s
      const r = at.length()
      // Around with the current, with a wander of its own.
      v.x += (-at.y * speed * 0.5 + Math.cos(this.time * 0.7 + s.n * 2.1) * 0.35 - v.x) * Math.min(1, dt * 1.6)
      v.y += (at.x * speed * 0.5 + Math.sin(this.time * 0.6 + s.n * 3.7) * 0.35 - v.y) * Math.min(1, dt * 1.6)
      if (r > ROOM) at.multiplyScalar(ROOM / r)
      for (const o of list) {
        if (o === s) continue
        const dx = at.x - o.at.x
        const dy = at.y - o.at.y
        const d = Math.hypot(dx, dy) || 0.01
        // They bump, but one that floats can drift over one that doesn't.
        const gap = s.floating === o.floating ? 1.3 : 1.05
        if (d < gap) {
          const push = ((gap - d) / d) * Math.min(1, dt * 6)
          at.x += dx * push
          at.y += dy * push
        }
      }
      at.addScaledVector(v, dt)
      s.spin += (0.25 + speed * 0.3) * dt * (s.n % 2 ? 1 : -1)
    }
  }

  update(dt: number) {
    this.time += dt
    this.swirl = damp(this.swirl, 0, 0.9, dt)
    this.level = damp(this.level, 0, 0.12, dt)
    this.boiling = damp(this.boiling, this.wantBoil ? 1 : 0, this.wantBoil ? 1.6 : 5, dt)
    this.swim(dt)
    const top = this.level + this.boiling * 0.12
    this.soup.position.y = top
    this.froth.visible = this.boiling > 0.03
    this.froth.position.y = top + this.boiling * 0.35 - 0.3
    this.froth.scale.set(1, 1, 0.4 + this.boiling * 1.3 + Math.sin(this.time * 17) * 0.06)

    for (const s of [...this.swimmers]) {
      s.age += dt
      s.up = damp(s.up, s.floating ? 1 : 0, 9, dt)
      const bob = Math.sin(this.time * 3.1 + s.n) * 0.035
      const { position, rotation, scale } = s.body
      position.set(s.at.x, top + DEEP + (AFLOAT - DEEP) * s.up + bob * (0.4 + s.up), s.at.y)
      // Lying at a slight angle, towards the camera.
      rotation.set(0.28 * s.up + bob, s.spin * (this.demo ? 0.15 : 1), bob * 1.5)
      let size = SIZE * (0.84 + 0.22 * s.up)
      const fly = clamp(s.age / FLY)
      if (fly < 1) {
        position.lerpVectors(s.from, position, fly)
        position.y += Math.sin(fly * Math.PI) * 1.6
        rotation.x += (1 - fly) * 5
        size = SIZE
      }
      tint(s.body, s.food, s.soggy * 0.75)
      if (s.soggy) size *= 1 - s.soggy * 0.16
      s.ringOn = damp(s.ringOn, s.guarded && !s.leaving ? 1 : 0, s.guarded ? 16 : 22, dt)
      s.ring.visible = s.ringOn > 0.03
      s.ring.position.set(s.at.x, top + 0.06, s.at.y)
      s.ring.rotation.y = this.time * 1.4
      s.ring.scale.setScalar(s.guarded ? 0.5 + 0.5 * s.ringOn : 1.35 - 0.35 * s.ringOn)
      if (s.leaving) {
        const { how, to } = s.leaving
        s.leaving.since += dt
        const t = clamp(s.leaving.since / (how === 'gone' ? 0.7 : 0.5))
        if (how === 'gone') {
          position.y -= t * 0.8
          size *= 1 - t
        } else {
          position.lerp(to, t * t)
          position.y += Math.sin(t * Math.PI) * 1.4
          rotation.x += t * (how === 'toss' ? 14 : 4)
        }
        if (t === 1) {
          this.remove(s)
          this.swimmers = this.swimmers.filter((x) => x !== s)
        }
      }
      scale.setScalar(Math.max(0.001, size))
    }

    for (const b of this.foam) {
      b.age += dt * (1 + this.boiling * 2)
      if (b.age > b.life) {
        const a = Math.random() * Math.PI * 2
        const r = Math.sqrt(Math.random()) * (POT - 0.15)
        b.at.set(Math.cos(a) * r, Math.sin(a) * r)
        b.age = 0
      }
      const t = b.age / b.life
      b.mesh.position.set(b.at.x, top, b.at.y)
      b.mesh.scale.setScalar(Math.max(0.001, Math.sin(Math.min(1, t * 1.15) * Math.PI) * (0.7 + this.boiling * 1.8)))
    }
    this.draw(dt)
  }

  private draw(dt: number) {
    const { W, H } = beginFrame(this.renderer)
    const to = this.won ? { x: W * 0.36, y: 0, w: W * 0.64, h: H } : this.area
    this.view ??= { ...to }
    for (const k of ['x', 'y', 'w', 'h'] as const) this.view[k] = damp(this.view[k], to[k], 6, dt)
    const v = this.view
    // The whole screen shows the table, and the pot fits in the part that is free.
    const fit = Math.min(v.h / 6.7, v.w / 7.3)
    const { camera } = this
    const high = H / fit
    const dist = 13
    camera.fov = (2 * Math.atan(high / 2 / dist) * 180) / Math.PI
    camera.aspect = W / H
    const tilt = 1.12
    camera.position.set(0, Math.sin(tilt) * dist, Math.cos(tilt) * dist)
    camera.lookAt(0, 0, 0)
    camera.setViewOffset(W, H, W / 2 - (v.x + v.w / 2), H / 2 - (v.y + v.h / 2), W, H)
    camera.updateProjectionMatrix()
    this.renderer.setScissorTest(false)
    this.renderer.setViewport(0, 0, W, H)
    this.renderer.render(this.scene, camera)
    this.renderer.setScissorTest(true)
  }
}
