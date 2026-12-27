import * as THREE from 'three'

const SKIN = [0xf0c8a0, 0xc98d5e, 0xe8b688, 0x8d5a3a, 0xf3d3b3, 0xb97a4d, 0xdfa878, 0x6f4630]
const HAIR = [0x1f1a1a, 0x1f1a1a, 0x8c8a88, 0x241a16, 0x3a2519, 0x1f1a1a, 0xd9d6d0, 0x1f1a1a]

const mat = (color: number | string) => new THREE.MeshLambertMaterial({ color })
const ink = mat(0x1c1a1f)
const wood = mat(0xc8463a)

function mesh(geometry: THREE.BufferGeometry, material: THREE.Material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geometry, material)
  m.position.set(x, y, z)
  m.castShadow = true
  return m
}

function hairstyle(head: THREE.Group, variant: number, shirt: THREE.Material) {
  const hair = mat(HAIR[variant])
  const cap = (theta: number, r = 0.45) =>
    new THREE.SphereGeometry(r, 20, 12, 0, Math.PI * 2, 0, theta)
  const add = (g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => {
    const part = mesh(g, m, x, y, z)
    head.add(part)
    return part
  }
  switch (variant) {
    case 0: // Neat side parting
      add(cap(1.35), hair).rotation.x = -0.35
      add(new THREE.BoxGeometry(0.5, 0.12, 0.2), hair, 0.08, 0.36, 0.24).rotation.z = -0.15
      break
    case 1: // Tudung in the player's colour
      add(new THREE.SphereGeometry(0.49, 20, 14), shirt, 0, 0.02, -0.1)
      add(new THREE.CylinderGeometry(0.3, 0.56, 0.42, 20), shirt, 0, -0.42, 0)
      break
    case 2: // Uncle: bald on top, glasses
      add(new THREE.TorusGeometry(0.38, 0.09, 8, 20, Math.PI), hair, 0, 0.02, -0.08).rotation.set(
        Math.PI / 2, 0, Math.PI)
      for (const x of [-0.16, 0.16])
        add(new THREE.TorusGeometry(0.115, 0.018, 6, 18), ink, x, 0.05, 0.42)
      add(new THREE.BoxGeometry(0.1, 0.025, 0.02), ink, 0, 0.05, 0.43)
      break
    case 3: // Top bun
      add(cap(1.4), hair).rotation.x = -0.35
      add(new THREE.SphereGeometry(0.19, 14, 10), hair, 0, 0.54, -0.06)
      break
    case 4: // Bob
      add(cap(1.45, 0.47), hair).rotation.x = -0.3
      for (const x of [-0.41, 0.41]) add(new THREE.BoxGeometry(0.13, 0.5, 0.42), hair, x, -0.1, -0.06)
      add(new THREE.BoxGeometry(0.84, 0.56, 0.16), hair, 0, -0.12, -0.33)
      break
    case 5: // Cap in the player's colour
      add(cap(1.3, 0.47), shirt).rotation.x = -0.1
      add(new THREE.CylinderGeometry(0.3, 0.3, 0.05, 20, 1, false, -Math.PI / 2, Math.PI), shirt, 0, 0.16, 0.36)
      break
    case 6: // Auntie perm
      for (let i = 0; i < 13; i++) {
        const a = (i / 12) * Math.PI
        add(new THREE.IcosahedronGeometry(0.17, 1), hair, Math.cos(a) * 0.42, 0.08 + Math.sin(a) * 0.34, -0.06)
        if (i % 2) add(new THREE.IcosahedronGeometry(0.19, 1), hair, Math.cos(a) * 0.3, 0.12 + Math.sin(a) * 0.26, -0.24)
      }
      break
    default: // Spiky
      add(cap(1.3), hair).rotation.x = -0.35
      for (let i = 0; i < 7; i++) {
        const a = -0.9 + i * 0.3
        add(new THREE.ConeGeometry(0.1, 0.26, 6), hair, Math.sin(a) * 0.4, Math.cos(a) * 0.45, 0.06).rotation.z = -a
      }
  }
}

/** A guest behind the table. Nobody ever changes their expression. */
export class Person {
  readonly group = new THREE.Group()
  private readonly head = new THREE.Group()
  private readonly arms = new THREE.Group()
  private readonly mess = new THREE.Group()
  private readonly phase: number
  private age = 0
  private hit = 1
  shaking = false
  cheering = false
  /** 0 to 1 while the toss leaves the plate. */
  lift = 0

  constructor(color: string, variant: number) {
    this.phase = variant * 1.7
    const shirt = mat(color)
    const skin = mat(SKIN[variant])

    this.group.add(mesh(new THREE.CylinderGeometry(0.3, 0.52, 1.35, 20), shirt, 0, 1.15, 0))
    this.group.add(mesh(new THREE.SphereGeometry(0.31, 18, 10), shirt, 0, 1.82, 0))

    this.head.position.y = 2.38
    this.head.add(mesh(new THREE.SphereGeometry(0.43, 24, 18), skin))
    for (const x of [-0.16, 0.16]) this.head.add(mesh(new THREE.SphereGeometry(0.05, 10, 8), ink, x, 0.05, 0.4))
    this.head.add(mesh(new THREE.BoxGeometry(0.17, 0.028, 0.03), ink, 0, -0.15, 0.4))
    hairstyle(this.head, variant, shirt)
    this.group.add(this.head)

    this.arms.position.y = 1.72
    const reach = new THREE.CylinderGeometry(0.085, 0.1, 0.85, 10).rotateX(Math.PI / 2)
    const stick = new THREE.CylinderGeometry(0.022, 0.014, 1.25, 6).rotateX(Math.PI / 2)
    for (const side of [-1, 1]) {
      const arm = mesh(reach, shirt, side * 0.33, -0.12, 0.4)
      arm.rotation.y = -side * 0.22
      this.arms.add(arm, mesh(new THREE.SphereGeometry(0.115, 12, 8), skin, side * 0.24, -0.12, 0.84))
      for (const gap of [-0.045, 0.045]) {
        const s = mesh(stick, wood, side * 0.21 + gap, -0.12, 1.4)
        s.rotation.y = -side * 0.05
        this.arms.add(s)
      }
    }
    this.group.add(this.arms)

    // What stays on your head after a toss crosses the line.
    const colors = [0xf0701c, 0xfffdf2, 0x7dbb42, 0xe9ab3a, 0xf47f5e]
    for (let i = 0; i < 26; i++) {
      const a = i * 2.4
      const r = 0.1 + (i / 26) * 0.4
      const strand = mesh(
        new THREE.BoxGeometry(0.4, 0.045, 0.045), mat(colors[i % 5]),
        Math.cos(a) * r, 0.62 - r * r * 1.1 + (i % 3) * 0.03, Math.sin(a) * r + 0.05)
      strand.rotation.set(i, a, (i % 5) * 0.25 - 0.5)
      this.mess.add(strand)
    }
    this.mess.visible = false
    this.head.add(this.mess)
  }

  splat() {
    this.mess.visible = true
    this.hit = 0
  }

  clean() {
    this.mess.visible = false
  }

  update(dt: number, time: number) {
    this.age += dt
    const pop = Math.min(1, this.age / 0.45)
    const s = 1 + 2.2 * (pop - 1) ** 3 + 1.2 * (pop - 1) ** 2
    this.group.scale.setScalar(Math.max(0.001, s))

    this.hit = Math.min(1, this.hit + dt / 0.5)
    const squash = Math.sin(this.hit * Math.PI) * 0.18 * (1 - this.hit)
    this.head.position.y = 2.38 - squash * 1.6 + Math.sin(time * 1.6 + this.phase) * 0.012
    this.head.scale.set(1 + squash, 1 - squash, 1 + squash)

    const jiggle = this.shaking ? Math.sin(time * 34 + this.phase) * 0.2 : 0
    const cheer = this.cheering ? 1.15 + Math.sin(time * 9) * 0.18 : 0
    this.arms.rotation.x = 0.34 + jiggle - this.lift * 1.15 - cheer
    this.group.position.y = this.cheering ? Math.abs(Math.sin(time * 4.5)) * 0.32 : 0
  }

  dispose() {
    this.group.traverse((o) => {
      if (o instanceof THREE.Mesh) o.geometry.dispose()
    })
  }
}
