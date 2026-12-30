import * as THREE from 'three'
import { paint } from '../../tv/stage'
import { ball, limb, mat, put, stick, V } from './kit'

/** Fish scales, for the Merlion. */
const scales = () => {
  const t = paint(512, (c, n) => {
    c.fillStyle = '#f6f3ea'
    c.fillRect(0, 0, n, n)
    c.strokeStyle = '#b9b5a6'
    c.lineWidth = 9
    const s = n / 8
    for (let row = 0; row < 9; row++) for (let i = -1; i < 9; i++) {
      c.beginPath()
      c.arc((i + (row % 2) / 2 + 0.5) * s, row * s, s * 0.5, 0, Math.PI)
      c.stroke()
    }
  })
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  // Along the body, and around it.
  t.repeat.set(1.4, 1.2)
  t.rotation = -Math.PI / 2
  return t
}

/** What goes in the frame, seen from the front: the middle and the size. */
export interface Box { x: number; y: number; w: number; h: number }
export interface Landmark { group: THREE.Group; box: Box; update?(t: number): void }

/** It faces left, stands at 0 and is about 1 high. The water falls into the bay, unless someone is in front of it. */
export function merlion(): Landmark {
  const group = new THREE.Group()
  const stone = mat(0xf8f5ec)
  const shade = mat(0xe2ddcd)
  const dark = mat(0x4b463c)
  const scaly = new THREE.MeshPhongMaterial({ map: scales(), shininess: 30, specular: 0x333333 })

  // The body stands on its tail, which curls up behind it.
  group.add(limb([V(0.2, 0.17), V(0.09, 0.2), V(0.045, 0.36), V(0.055, 0.52), V(0.03, 0.68)], [0.11, 0.17, 0.17, 0.145, 0.13], scaly))
  group.add(limb([V(0.12, 0.17), V(0.27, 0.15), V(0.36, 0.25), V(0.35, 0.38)], [0.13, 0.095, 0.06, 0.03], scaly))
  for (const [a, l] of [[-0.75, 0.2], [-0.1, 0.17], [0.55, 0.19]]) {
    const fin = new THREE.Mesh(new THREE.ConeGeometry(0.07, l, 4), stone)
    fin.scale.z = 0.35
    fin.geometry.translate(0, l / 2, 0)
    fin.position.set(0.35, 0.36, 0)
    fin.rotation.z = -a
    group.add(fin)
  }

  // The mane is rows of locks that fall back from the face.
  const lock = new THREE.ConeGeometry(0.045, 0.2, 7).translate(0, 0.05, 0)
  for (let row = 0; row < 4; row++) for (let i = 0; i < 13; i++) {
    const a = ((i + (row % 2) / 2) / 13) * Math.PI * 2
    const m = new THREE.Mesh(lock, row % 2 ? shade : stone)
    const r = 0.135 + row * 0.006 - (row === 3 ? 0.03 : 0)
    m.position.set(-0.04 + row * 0.052, 0.79 + Math.cos(a) * r, Math.sin(a) * r)
    // Tips point back and outwards, and a little down.
    const out = V(0.75, Math.cos(a) * 0.75 - 0.35, Math.sin(a) * 0.75).normalize()
    m.quaternion.setFromUnitVectors(V(0, 1), out)
    group.add(m)
  }
  group.add(ball(0.145, V(0.02, 0.79), stone))
  group.add(ball(0.12, V(-0.08, 0.8), stone, [0.9, 1.05, 1]))
  // Muzzle, with the mouth open for the water.
  group.add(ball(0.075, V(-0.17, 0.785), stone, [1.05, 0.62, 1.05]))
  group.add(ball(0.06, V(-0.145, 0.69), stone, [1.1, 0.5, 1]))
  group.add(ball(0.055, V(-0.15, 0.735), dark, [1.1, 0.75, 0.95]))
  group.add(ball(0.024, V(-0.243, 0.815), dark, [0.8, 0.8, 1.4]))
  for (const z of [-1, 1]) {
    group.add(ball(0.021, V(-0.168, 0.865, z * 0.062), dark))
    group.add(ball(0.04, V(-0.145, 0.897, z * 0.062), stone, [1.2, 0.5, 1.1]))
    group.add(ball(0.045, V(-0.03, 0.935, z * 0.09), stone, [0.6, 1.1, 0.8]))
  }

  // The waves it rides on.
  const wave = mat(0xcfe6ee)
  for (let i = 0; i < 9; i++) {
    const curl = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.028, 10, 20, 4.4), i % 2 ? wave : stone)
    curl.position.set(-0.17 + i * 0.062, 0.055 + (i % 2) * 0.03, 0.14 - (i % 3) * 0.05)
    curl.rotation.z = i * 0.7
    group.add(curl)
  }
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.36, 0.09, 40), shade)
  plinth.position.set(0.08, 0, 0)
  group.add(plinth)

  // The water: a throw to the left, falling faster and faster.
  const flow = paint(256, (c, n) => {
    c.fillStyle = '#bfe6f7'
    c.fillRect(0, 0, n, n)
    for (let i = 0; i < 60; i++) {
      c.fillStyle = i % 3 ? '#ffffffcc' : '#86c9e855'
      c.fillRect((i * 97) % n, (i * 53) % n, 60 + (i % 5) * 20, 5 + (i % 4) * 3)
    }
  })
  flow.wrapS = flow.wrapT = THREE.RepeatWrapping
  flow.repeat.set(3, 1)
  const path = Array.from({ length: 8 }, (_, i) => V(JET.x - i * JET.step, JET.y - JET.fall * (i * JET.step) ** 2))
  group.add(limb(path, path.map((_, i) => 0.026 + i * 0.0035), new THREE.MeshPhongMaterial({ map: flow, shininess: 90, transparent: true, opacity: 0.92 }), 40, 12))
  return { group, box: { x: 0.08, y: 0.49, w: 0.66, h: 1.02 }, update: (t) => { flow.offset.x = -t * 1.6 } }
}
const JET = { x: -0.17, y: 0.735, step: 0.0705, fall: 3.1 }

/** Two theatres with spiky roofs. The nearer one is the durian: its middle is at 0, and it is about 1 wide. */
export function esplanade(): Landmark {
  const group = new THREE.Group()
  const glass = mat(0x8fae9b)
  const spike = mat(0xb3b465)
  const tip = mat(0xd9d58d)
  const dome = (x: number, z: number, k: number, turn: number) => {
    const g = new THREE.Group()
    const [w, h, d] = [0.5, 0.52, 0.62]
    const shell = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2), glass)
    shell.scale.set(w, h, d)
    g.add(shell)
    // The sunshades: rows of folded triangles all over the roof.
    const spots: { at: THREE.Vector3; out: THREE.Vector3; s: number }[] = []
    const rows = 11
    for (let r = 0; r <= rows; r++) {
      const up = (r / rows) * (Math.PI / 2)
      const n = Math.max(1, Math.round(38 * Math.cos(up)))
      for (let i = 0; i < n; i++) {
        const a = ((i + (r % 2) / 2) / n) * Math.PI * 2
        const u = V(Math.cos(up) * Math.cos(a), Math.sin(up), Math.cos(up) * Math.sin(a))
        spots.push({ at: V(u.x * w, u.y * h, u.z * d), out: V(u.x / w, u.y / h, u.z / d).normalize(), s: 0.75 + 0.25 * Math.cos(up) })
      }
    }
    const cone = new THREE.ConeGeometry(0.05, 0.085, 4).translate(0, 0.035, 0)
    const point = new THREE.ConeGeometry(0.0195, 0.034, 4).translate(0, 0.0615, 0)
    for (const [geometry, material] of [[cone, spike], [point, tip]] as const) {
      const all = new THREE.InstancedMesh(geometry, material, spots.length)
      const o = new THREE.Object3D()
      spots.forEach(({ at, out, s }, i) => {
        o.position.copy(at)
        o.quaternion.setFromUnitVectors(V(0, 1), out)
        o.scale.setScalar(s)
        o.updateMatrix()
        all.setMatrixAt(i, o.matrix)
      })
      g.add(all)
    }
    g.position.set(x, 0.04, z)
    g.rotation.y = turn
    g.scale.setScalar(k)
    return g
  }
  group.add(dome(0, 0, 1, 0.25), dome(1.0, -0.8, 0.95, -0.3))
  const base = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.07, 1.6), mat(0xe9e2d2))
  base.position.set(0.7, 0, -0.35)
  group.add(base)
  return { group, box: { x: 0, y: 0.3, w: 1.14, h: 0.66 } }
}

/** A steel tree with a trunk full of plants. It is a wine glass, so it opens like one. */
export function supertree(): Landmark {
  const group = new THREE.Group()
  const steel = mat(0xb4467f)
  const greens = [mat(0x3f8f48), mat(0x6fae55), mat(0xd65d8c), mat(0x2f7a40)]
  group.add(limb([V(0, 0), V(0, 0.25), V(0, 0.5), V(0, 0.62)], [0.052, 0.036, 0.034, 0.045], mat(0x5a3a4d)))
  for (let i = 0; i < 150; i++) {
    const a = i * 2.4
    const y = 0.02 + (i / 150) * 0.56
    const r = 0.036 + Math.max(0, 0.15 - y) * 0.09
    group.add(ball(0.013, V(Math.cos(a) * r, y, Math.sin(a) * r), greens[i % 4], [1, 1.2, 1]))
  }
  const n = 26
  const rim = (a: number, r: number, y: number) => V(Math.cos(a) * r, y, Math.sin(a) * r)
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2
    group.add(limb([rim(a, 0.035, 0.5), rim(a, 0.06, 0.63), rim(a, 0.17, 0.76), rim(a + 0.06, 0.27, 0.86), rim(a + 0.12, 0.325, 1)], [0.007, 0.0065, 0.006, 0.0055, 0.005], steel, 18, 6))
    group.add(stick(rim(a, 0.17, 0.76), rim(a + 0.42, 0.29, 0.9), 0.0035, steel, 5))
    group.add(stick(rim(a, 0.17, 0.76), rim(a - 0.3, 0.29, 0.9), 0.0035, steel, 5))
  }
  for (const [r, y] of [[0.17, 0.76], [0.284, 0.89], [0.326, 1]]) put(group, new THREE.TorusGeometry(r, 0.006, 6, 60), steel, V(0, y), [Math.PI / 2, 0, 0])
  return { group, box: { x: 0, y: 0.5, w: 0.66, h: 1.02 } }
}

/** Three towers with a ship on top, which is about 1 long. */
export function sands(): Landmark {
  const group = new THREE.Group()
  const glass = mat(0x7fa3b8)
  const slab = mat(0xeef0ec)
  const line = mat(0xc9d6dc)
  for (const x of [-0.33, 0, 0.33]) {
    // Each tower is two slabs that lean on each other.
    for (const [z, lean] of [[0.05, -0.12], [-0.04, 0.02]]) {
      put(group, new THREE.BoxGeometry(0.17, 0.37, 0.05), glass, V(x, 0.185, z), [lean, 0, 0])
      for (const s of [-1, 1]) put(group, new THREE.BoxGeometry(0.014, 0.372, 0.056), slab, V(x + s * 0.085, 0.186, z), [lean, 0, 0])
      for (let f = 0; f < 11; f++) put(group, new THREE.BoxGeometry(0.17, 0.004, 0.054), line, V(x, 0.02 + f * 0.033, z), [lean, 0, 0])
    }
  }
  const deck = new THREE.Shape()
  deck.moveTo(-0.5, 0)
  deck.quadraticCurveTo(-0.44, 0.075, -0.2, 0.08)
  deck.lineTo(0.34, 0.07)
  deck.quadraticCurveTo(0.53, 0.05, 0.57, 0)
  deck.quadraticCurveTo(0.53, -0.05, 0.34, -0.07)
  deck.lineTo(-0.2, -0.08)
  deck.quadraticCurveTo(-0.44, -0.075, -0.5, 0)
  const hull = (h: number, y: number, k: number, m: THREE.Material) =>
    put(group, new THREE.ExtrudeGeometry(deck, { depth: h, bevelEnabled: false, curveSegments: 20 }), m, V(0, y), [-Math.PI / 2, 0, 0], [k, k, 1])
  hull(0.018, 0.372, 0.96, line)
  hull(0.022, 0.388, 1, slab)
  hull(0.006, 0.41, 0.95, mat(0xa58a63))
  for (let i = 0; i < 15; i++) put(group, new THREE.SphereGeometry(0.014, 10, 8), mat(0x4c9a4f), V(-0.4 + i * 0.058, 0.42, i % 2 ? 0.03 : -0.03))
  put(group, new THREE.BoxGeometry(1.5, 0.06, 0.4), mat(0xdfe5e6), V(0, 0.02, 0.05))
  return { group, box: { x: 0.03, y: 0.22, w: 1.1, h: 0.44 } }
}

/** The big wheel. Its middle is at 0. */
export function flyer(): Landmark {
  const group = new THREE.Group()
  const white = mat(0xf4f6f7)
  const grey = mat(0x9fb0bb)
  const at = (a: number, r: number, z = 0) => V(Math.cos(a) * r, Math.sin(a) * r, z)
  for (const z of [-0.025, 0.025]) put(group, new THREE.TorusGeometry(0.455, 0.011, 8, 90), white, V(0, 0, z))
  put(group, new THREE.TorusGeometry(0.42, 0.007, 8, 90), white, V(0, 0))
  for (let i = 0; i < 56; i++) group.add(stick(at((i / 56) * Math.PI * 2, 0.42), at(((i + (i % 2 ? 1 : -1)) / 56) * Math.PI * 2, 0.455), 0.0035, grey, 5))
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2
    group.add(stick(at(a + 0.25, 0.03, i % 2 ? 0.03 : -0.03), at(a, 0.42), 0.0022, grey, 5))
    put(group, new THREE.CapsuleGeometry(0.0145, 0.026, 5, 12), mat(0xcfe3ec), at(a, 0.484), [0, 0, Math.PI / 2])
  }
  put(group, new THREE.CylinderGeometry(0.032, 0.032, 0.13, 20), white, V(0, 0), [Math.PI / 2, 0, 0])
  for (const z of [-0.15, 0.15]) for (const x of [-0.13, 0.13]) group.add(stick(V(0, 0, z * 0.4), V(x, -0.62, z), 0.011, white))
  put(group, new THREE.BoxGeometry(0.62, 0.08, 0.36), mat(0xd4dbdf), V(0, -0.6))
  return { group, box: { x: 0, y: 0, w: 1, h: 1 } }
}

/** Ten fingers that open like a lotus, or like a shuttlecock with its cork down. */
export function artScience(): Landmark {
  const group = new THREE.Group()
  const white = mat(0xf7f6f1)
  const under = mat(0xd9d8d0)
  const glass = mat(0x4d5f6b)
  const n = 10
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + 0.15
    const h = 0.72 + 0.2 * Math.cos(a - 2.2)
    const p = (r: number, y: number) => V(Math.cos(a) * r, y, Math.sin(a) * r)
    const g = new THREE.Group()
    g.add(limb([p(0.09, 0.1), p(0.2, 0.17), p(0.34, 0.42), p(0.43, h)], [0.055, 0.085, 0.1, 0.088], white, 22, 14))
    g.add(limb([p(0.12, 0.09), p(0.25, 0.17), p(0.385, 0.42), p(0.47, h - 0.03)], [0.03, 0.06, 0.074, 0.062], under, 22, 12))
    // Each finger ends in a skylight.
    const top = put(g, new THREE.CylinderGeometry(0.075, 0.075, 0.02, 20), glass, p(0.44, h + 0.08))
    top.quaternion.setFromUnitVectors(V(0, 1), p(0.35, 1).normalize())
    group.add(g)
  }
  put(group, new THREE.SphereGeometry(0.15, 28, 16), white, V(0, 0.12), [0, 0, 0], [1, 0.75, 1])
  put(group, new THREE.CylinderGeometry(0.1, 0.13, 0.08, 24), glass, V(0, 0.02))
  return { group, box: { x: 0, y: 0.5, w: 1.08, h: 1 } }
}

/** The control tower, with the room on top that looks like a microphone. */
export function tower(): Landmark {
  const group = new THREE.Group()
  const white = mat(0xf1efe8)
  const dark = mat(0x2f3a44)
  const grey = mat(0xb9bdbd)
  put(group, new THREE.CylinderGeometry(0.043, 0.055, 0.74, 24), white, V(0, 0.37))
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2
    put(group, new THREE.BoxGeometry(0.014, 0.74, 0.02), grey, V(Math.cos(a) * 0.052, 0.37, Math.sin(a) * 0.052), [0, -a, 0])
  }
  const ring = (r1: number, r2: number, h: number, y: number, m: THREE.Material) => put(group, new THREE.CylinderGeometry(r1, r2, h, 32), m, V(0, y))
  ring(0.125, 0.05, 0.075, 0.75, white)
  ring(0.135, 0.128, 0.035, 0.803, grey)
  ring(0.13, 0.135, 0.02, 0.83, white)
  ring(0.128, 0.105, 0.065, 0.872, dark)
  ring(0.133, 0.133, 0.014, 0.911, white)
  put(group, new THREE.SphereGeometry(0.118, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), grey, V(0, 0.917), [0, 0, 0], [1, 0.62, 1])
  group.add(stick(V(0.02, 0.98), V(0.02, 1.07), 0.004, dark), stick(V(-0.03, 0.97), V(-0.03, 1.03), 0.003, dark))
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2
    group.add(stick(V(Math.cos(a) * 0.107, 0.84, Math.sin(a) * 0.107), V(Math.cos(a) * 0.13, 0.905, Math.sin(a) * 0.13), 0.0035, white))
  }
  put(group, new THREE.BoxGeometry(0.8, 0.07, 0.3), mat(0xd9d5c9), V(0.25, 0.02, -0.1))
  return { group, box: { x: 0, y: 0.52, w: 0.3, h: 1.04 } }
}

/** A wide dome with a roof that slides open. */
export function stadium(): Landmark {
  const group = new THREE.Group()
  const roof = mat(0xe9ecec)
  const rib = mat(0xb23a3f)
  const inside = mat(0xcfd8dc)
  const h = 0.4
  put(group, new THREE.SphereGeometry(0.5, 56, 20, 0, Math.PI * 2, 0, Math.PI / 2), roof, V(0, 0.03), [0, 0, 0], [1, h / 0.5, 1])
  const over = (x: number, z: number) => 0.03 + h * Math.sqrt(Math.max(0, 1 - (x * x + z * z) / 0.25))
  // Ribs cross each other over the dome.
  for (let i = -4; i <= 4; i++) for (const lean of [-1, 1]) {
    const pts: THREE.Vector3[] = []
    for (let k = -12; k <= 12; k++) {
      const z = k / 12 * 0.5
      const x = i * 0.105 + lean * z * 0.45
      if (x * x + z * z < 0.247) pts.push(V(x, over(x, z) + 0.002, z))
    }
    if (pts.length > 3) group.add(limb(pts, pts.map(() => 0.0052), mat(0xc5cbcd), 30, 6))
  }
  // The part that slides, a little brighter.
  for (const s of [-1, 1]) {
    const pts = Array.from({ length: 13 }, (_, k) => V(s * 0.17, 0, (k / 12 - 0.5) * 0.9)).map((p) => V(p.x, over(p.x, p.z) + 0.004, p.z))
    group.add(limb(pts, pts.map(() => 0.011), rib, 30, 8))
  }
  put(group, new THREE.CylinderGeometry(0.51, 0.53, 0.045, 60), rib, V(0, 0.02))
  put(group, new THREE.CylinderGeometry(0.6, 0.62, 0.02, 60), inside, V(0, 0))
  return { group, box: { x: 0, y: 0.215, w: 1.1, h: 0.45 } }
}

/** Water that falls out of a round hole in a glass roof. */
export function vortex(): Landmark {
  const group = new THREE.Group()
  const steel = mat(0xf2f6f6)
  const glass = mat(0xcfe6ea)
  const ring = (r: number, y: number) => put(group, new THREE.TorusGeometry(r, 0.006, 6, 60), steel, V(0, y), [Math.PI / 2, 0, 0])
  // The roof dips to the hole in the middle.
  const dip = (r: number) => 0.93 + 0.13 * Math.min(1, (r - 0.1) / 0.24) ** 0.6
  const shell = new THREE.LatheGeometry(Array.from({ length: 14 }, (_, i) => 0.1 + i * 0.03).map((r) => new THREE.Vector2(r, dip(r))), 60)
  put(group, shell, new THREE.MeshPhongMaterial({ color: 0xa9d3dc, side: THREE.DoubleSide, transparent: true, opacity: 0.55 }), V(0, 0))
  for (const r of [0.1, 0.17, 0.25, 0.34, 0.42, 0.49]) ring(r, dip(r))
  for (let i = 0; i < 28; i++) for (const s of [-1, 1]) {
    const a = (i / 28) * Math.PI * 2
    const at = (r: number, k: number) => V(Math.cos(a + k * s * 0.22) * r, dip(r), Math.sin(a + k * s * 0.22) * r)
    const radii = [0.1, 0.17, 0.25, 0.34, 0.42, 0.49]
    for (let k = 0; k < 5; k++) group.add(stick(at(radii[k], k), at(radii[k + 1], k + 1), 0.003, steel, 5))
  }
  const flow = paint(256, (c, n) => {
    c.fillStyle = '#d4eef8'
    c.fillRect(0, 0, n, n)
    for (let i = 0; i < 90; i++) {
      c.fillStyle = i % 3 ? '#ffffffdd' : '#8fcbe655'
      c.fillRect((i * 61) % n, (i * 97) % n, 3 + (i % 4) * 2, 50 + (i % 5) * 24)
    }
  })
  flow.wrapS = flow.wrapT = THREE.RepeatWrapping
  flow.repeat.set(3, 1.5)
  const fall = new THREE.LatheGeometry([[0.092, 0.95], [0.085, 0.8], [0.09, 0.5], [0.11, 0.2], [0.14, 0]].map(([x, y]) => new THREE.Vector2(x, y)), 40)
  put(group, fall, new THREE.MeshPhongMaterial({ map: flow, transparent: true, opacity: 0.85, side: THREE.DoubleSide }), V(0, 0))
  put(group, new THREE.CylinderGeometry(0.3, 0.32, 0.03, 40), glass, V(0, 0))
  return { group, box: { x: 0, y: 0.8, w: 0.62, h: 0.56 }, update: (t) => { flow.offset.y = t * 1.3 } }
}

/** The old orange dragon. It faces right, away from whoever has it on a leash. */
export function dragon(): Landmark {
  const group = new THREE.Group()
  const orange = mat(0xe8702a)
  const deep = mat(0xc9531b)
  const cream = mat(0xf6e7c8)
  const blue = mat(0x2f7fb8)
  const green = mat(0x3f9b6b)
  const dark = mat(0x26201f)
  // The head: a slab of terrazzo with a big flat snout.
  const head = new THREE.Shape()
  head.moveTo(0.1, 0.34)
  head.lineTo(0.08, 0.66)
  head.quadraticCurveTo(0.1, 0.9, 0.3, 0.92)
  head.quadraticCurveTo(0.42, 0.92, 0.46, 0.8)
  head.lineTo(0.62, 0.78)
  head.quadraticCurveTo(0.72, 0.76, 0.7, 0.62)
  head.lineTo(0.46, 0.58)
  head.lineTo(0.66, 0.54)
  head.quadraticCurveTo(0.68, 0.43, 0.56, 0.42)
  head.lineTo(0.34, 0.42)
  head.lineTo(0.33, 0)
  head.lineTo(0.12, 0)
  const slab = (s: THREE.Shape, depth: number, m: THREE.Material, z: number) =>
    put(group, new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2 }), m, V(0, 0, z))
  slab(head, 0.2, orange, -0.1)
  for (const z of [-0.12, 0.12]) {
    put(group, new THREE.CylinderGeometry(0.062, 0.062, 0.02, 28), cream, V(0.31, 0.76, z), [Math.PI / 2, 0, 0])
    put(group, new THREE.CylinderGeometry(0.03, 0.03, 0.03, 20), dark, V(0.32, 0.755, z * 1.04), [Math.PI / 2, 0, 0])
    put(group, new THREE.CylinderGeometry(0.018, 0.018, 0.02, 16), deep, V(0.65, 0.71, z), [Math.PI / 2, 0, 0])
    // Mosaic tiles down its neck and cheek.
    for (let i = 0; i < 22; i++) put(group, new THREE.BoxGeometry(0.03, 0.03, 0.012), [cream, deep, mat(0xf3a04e)][i % 3], V(0.15 + (i % 4) * 0.045, 0.08 + Math.floor(i / 4) * 0.075, z * 0.96), [0, 0, i])
    for (let i = 0; i < 4; i++) put(group, new THREE.ConeGeometry(0.018, 0.045, 4), cream, V(0.5 + i * 0.045, 0.575, z * 0.8), [Math.PI, 0, 0])
  }
  for (const [x, y, a] of [[0.13, 0.9, 0.5], [0.24, 0.96, 0.15]]) put(group, new THREE.ConeGeometry(0.035, 0.15, 10), deep, V(x, y), [0, 0, a])
  // Its body is a row of hoops to climb through.
  for (let i = 0; i < 9; i++) {
    const x = 0.02 - i * 0.105
    const r = 0.2 + 0.035 * Math.sin(i * 1.1)
    put(group, new THREE.TorusGeometry(r, 0.016, 8, 30, Math.PI), i % 2 ? blue : green, V(x, 0.12 + 0.05 * Math.sin(i * 0.9)), [0, Math.PI / 2, 0])
  }
  group.add(limb([V(0.12, 0.36), V(-0.2, 0.37), V(-0.5, 0.3), V(-0.86, 0.33)], [0.016, 0.016, 0.016, 0.016], orange))
  const tail = new THREE.Shape([[-0.84, 0], [-1.05, 0.1], [-1.12, 0.42], [-1, 0.62], [-1.04, 0.38], [-0.93, 0.22], [-0.8, 0.2]].map(([x, y]) => new THREE.Vector2(x, y)))
  slab(tail, 0.14, orange, -0.07)
  put(group, new THREE.CylinderGeometry(1.15, 1.2, 0.02, 48), mat(0xe9cf97), V(-0.15, 0), [0, 0, 0], [1, 1, 0.5])
  return { group, box: { x: 0.36, y: 0.5, w: 0.72, h: 0.98 } }
}

/** One cabin on its cable. The top of the hanger is at 1. */
export function cableCar(): Landmark {
  const group = new THREE.Group()
  const red = mat(0xc8262d)
  const dark = mat(0x26333d)
  const steel = mat(0x8d979d)
  const body = (w: number, h: number, d: number, y: number, m: THREE.Material) => {
    const s = new THREE.Shape()
    const [a, b, r] = [w / 2, h / 2, Math.min(w, h) * 0.28]
    s.moveTo(-a + r, -b)
    s.lineTo(a - r, -b).quadraticCurveTo(a, -b, a, -b + r)
    s.lineTo(a, b - r).quadraticCurveTo(a, b, a - r, b)
    s.lineTo(-a + r, b).quadraticCurveTo(-a, b, -a, b - r)
    s.lineTo(-a, -b + r).quadraticCurveTo(-a, -b, -a + r, -b)
    put(group, new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 2 }), m, V(0, y, -d / 2))
  }
  body(0.8, 0.56, 0.5, 0.29, red)
  body(0.66, 0.25, 0.54, 0.36, dark)
  for (const x of [-0.12, 0.12]) put(group, new THREE.BoxGeometry(0.02, 0.28, 0.58), red, V(x, 0.36))
  put(group, new THREE.BoxGeometry(0.5, 0.05, 0.3), steel, V(0, 0.6))
  group.add(limb([V(0, 0.6), V(0.02, 0.72), V(0.1, 0.84), V(0, 1)], [0.018, 0.018, 0.018, 0.018], steel))
  group.add(stick(V(-40, 4.5), V(0, 1), 0.012, dark), stick(V(0, 1), V(40, 3.5), 0.012, dark))
  return { group, box: { x: 0, y: 0.31, w: 0.88, h: 0.64 } }
}

/** Towers of round rooms, stacked like steamer baskets. */
export function hive(): Landmark {
  const group = new THREE.Group()
  const wall = [mat(0xcaa878), mat(0xbf9b6a), mat(0xd4b487)]
  const dark = mat(0x5b4a38)
  const rows = 6
  for (const [x, z, k] of [[-0.3, -0.05, 1], [0, 0.1, 1.05], [0.3, -0.02, 0.98], [-0.14, -0.25, 1.04], [0.17, -0.25, 1]]) for (let f = 0; f < rows; f++) {
    const y = 0.05 + f * 0.105
    const r = (0.155 + f * 0.006) * k
    const [dx, dz] = [Math.sin(f * 2.1 + x * 9) * 0.012, Math.cos(f * 1.7 + x * 5) * 0.012]
    put(group, new THREE.CylinderGeometry(r, r * 0.9, 0.082, 28), wall[(f + Math.round(x * 10) + 9) % 3], V(x + dx, y + 0.045, z + dz))
    put(group, new THREE.CylinderGeometry(r * 0.86, r * 0.86, 0.03, 28), dark, V(x + dx, y + 0.098, z + dz))
    // Rough, wavy concrete, like the weave of a basket.
    for (const h of [0.02, 0.045, 0.07]) put(group, new THREE.TorusGeometry(r * (0.91 + h), 0.0045, 5, 36), wall[(f + 1) % 3], V(x + dx, y + h, z + dz), [Math.PI / 2, 0, 0])
  }
  put(group, new THREE.CylinderGeometry(0.58, 0.6, 0.05, 48), mat(0xe6dccb), V(0, 0.02, -0.05), [0, 0, 0], [1, 1, 0.7])
  for (let i = 0; i < 12; i++) put(group, new THREE.SphereGeometry(0.03, 10, 8), mat(0x5fa556), V(-0.5 + i * 0.09, 0.71, -0.2 + (i % 3) * 0.12))
  return { group, box: { x: 0, y: 0.36, w: 0.98, h: 0.72 } }
}
