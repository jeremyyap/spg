import * as THREE from 'three'
import { paint } from '../../tv/stage'

const V = (x: number, y: number, z = 0) => new THREE.Vector3(x, y, z)
const mat = (color: THREE.ColorRepresentation, shininess = 20) => new THREE.MeshPhongMaterial({ color, shininess, specular: 0x333333 })

/** A tube that gets thicker and thinner along a smooth line. */
function limb(points: THREE.Vector3[], radii: number[], material: THREE.Material, steps = 28, round = 18) {
  const curve = new THREE.CatmullRomCurve3(points)
  const g = new THREE.TubeGeometry(curve, steps, 1, round)
  const at = g.attributes.position
  const p = V(0, 0)
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    // The curve runs evenly along its length, so find the same spot between the points.
    const u = curve.getUtoTmapping(t, 0) * (radii.length - 1)
    const k = Math.min(radii.length - 2, Math.floor(u))
    const f = u - k
    const r = radii[k] + (radii[k + 1] - radii[k]) * f * f * (3 - 2 * f)
    const c = curve.getPointAt(t)
    for (let j = 0; j <= round; j++) {
      const n = i * (round + 1) + j
      p.fromBufferAttribute(at, n).sub(c).multiplyScalar(r).add(c)
      at.setXYZ(n, p.x, p.y, p.z)
    }
  }
  g.computeVertexNormals()
  const group = new THREE.Group()
  group.add(new THREE.Mesh(g, material))
  for (const [q, r] of [[points[0], radii[0]], [points.at(-1)!, radii.at(-1)!]] as const) group.add(ball(r, q, material))
  return group
}

function ball(r: number, at: THREE.Vector3, material: THREE.Material, [x, y, z] = [1, 1, 1]) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 28, 20), material)
  m.position.copy(at)
  m.scale.set(x, y, z)
  return m
}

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
  const stone = mat(0xf8f5ec, 30)
  const shade = mat(0xe2ddcd, 20)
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
  const wave = mat(0xcfe6ee, 60)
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
const JET = { x: -0.17, y: 0.735, step: 0.062, fall: 3.1 }

/** Two theatres with spiky roofs. The nearer one is the durian: its middle is at 0, and it is about 1 wide. */
export function esplanade(): Landmark {
  const group = new THREE.Group()
  const glass = mat(0x8fae9b, 80)
  const spike = mat(0xb3b465, 30)
  const tip = mat(0xd9d58d, 30)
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

export interface Pose {
  /** Where the head is, and how far it leans back, in radians. */
  head: THREE.Vector3
  back: number
  open: boolean
  /** Shoulder, elbow and hand. The first arm is on the far side. */
  arms: [THREE.Vector3[], THREE.Vector3[]]
  /** Which way each palm faces. */
  palms: [THREE.Vector3, THREE.Vector3]
}

/** The player's drawing goes on the shirt. Until the game has real players, a plain face stands in. */
const print = () => paint(256, (c, n) => {
  c.clearRect(0, 0, n, n)
  c.fillStyle = '#ffffff'
  c.beginPath()
  c.arc(n / 2, n / 2, n * 0.46, 0, 7)
  c.fill()
  c.fillStyle = c.strokeStyle = '#1c1a1f'
  for (const x of [0.36, 0.64]) {
    c.beginPath()
    c.ellipse(n * x, n * 0.42, n * 0.045, n * 0.08, 0, 0, 7)
    c.fill()
  }
  c.lineWidth = n * 0.05
  c.lineCap = 'round'
  c.beginPath()
  c.arc(n / 2, n * 0.52, n * 0.22, 0.4, Math.PI - 0.4)
  c.stroke()
})

/** Someone who stands on the left and looks to the right. */
export function friend(pose: Pose, color: string) {
  const group = new THREE.Group()
  const skin = mat(0xe0a477)
  const shirt = mat(color)
  const hair = mat(0x2a2024, 60)
  const dark = mat(0x3a1518)
  const { head } = pose
  const neck = V(head.x - 0.03, head.y - 0.17)
  const hip = V(neck.x - 0.03, 0.62)

  group.add(limb([V(neck.x - 0.01, neck.y - 0.07), V(neck.x - 0.02, neck.y - 0.17), V(hip.x, hip.y + 0.12), hip], [0.09, 0.142, 0.132, 0.135], shirt))
  for (const z of [-0.07, 0.07]) group.add(limb([V(hip.x, 0.6, z), V(hip.x + 0.02, 0.32, z), V(hip.x, 0.06, z)], [0.095, 0.075, 0.06], mat(0x2f3b58)))
  group.add(limb([V(neck.x - 0.01, neck.y - 0.06), V(head.x, head.y - 0.06)], [0.055, 0.055], skin))
  const badge = new THREE.Mesh(new THREE.CircleGeometry(0.085, 40), new THREE.MeshBasicMaterial({ map: print(), transparent: true }))
  badge.position.set(neck.x - 0.03, neck.y - 0.31, 0.155)
  group.add(badge)

  // The face looks along x, and a little towards the camera.
  const face = new THREE.Group()
  face.add(ball(0.15, V(0, 0), skin, [0.97, 1.06, 0.95]))
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.161, 32, 20, 0, Math.PI * 2, 0, Math.PI * 0.56), hair)
  cap.scale.set(1, 1.05, 1)
  cap.rotation.z = 0.75
  face.add(cap)
  for (const z of [-1, 1]) {
    face.add(ball(0.019, V(0.131, 0.035, z * 0.056), hair, [0.6, 1.3, 1]))
    face.add(ball(0.033, V(-0.005, -0.005, z * 0.147), skin, [0.8, 1.15, 0.5]))
  }
  face.add(ball(0.022, V(0.152, -0.008), skin, [1.1, 0.9, 0.9]))
  if (pose.open) {
    face.add(ball(0.047, V(0.118, -0.072), dark, [0.75, 0.95, 1]))
    const lips = new THREE.Mesh(new THREE.TorusGeometry(0.041, 0.0095, 10, 28), mat(0xb5524a))
    lips.position.set(0.139, -0.074, 0)
    lips.rotation.set(0, Math.PI / 2, 0)
    lips.rotateX(0.5)
    face.add(lips)
  } else {
    const smile = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.008, 8, 20, 2.2), dark)
    smile.rotation.set(0, Math.PI / 2, 0)
    smile.rotateZ(Math.PI + 0.47)
    smile.position.set(0.131, -0.035, 0)
    face.add(smile)
  }
  face.position.copy(head)
  face.rotation.set(0, -0.5, 0)
  face.rotateZ(pose.back)
  group.add(face)

  pose.arms.forEach((a, i) => {
    const [s, e, h] = a
    group.add(limb([s, s.clone().lerp(e, 0.5), s.clone().lerp(e, 0.8)], [0.062, 0.058, 0.06], shirt, 10))
    group.add(limb([s.clone().lerp(e, 0.7), e, h], [0.04, 0.038, 0.03], skin, 20))
    group.add(hand(h, h.clone().sub(e).normalize(), pose.palms[i], skin))
  })
  return group
}

/** A flat palm with four fingers that curl a little towards what it holds, and a thumb. */
function hand(at: THREE.Vector3, along: THREE.Vector3, palm: THREE.Vector3, skin: THREE.Material) {
  const side = new THREE.Vector3().crossVectors(along, palm).normalize()
  const up = new THREE.Vector3().crossVectors(side, along).normalize()
  const g = new THREE.Group()
  const spot = (a: number, u: number, s: number) => at.clone().addScaledVector(along, a).addScaledVector(up, u).addScaledVector(side, s)
  const middle = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), skin)
  middle.position.copy(spot(0.045, 0, 0))
  middle.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(along, up, side))
  middle.scale.set(0.055, 0.021, 0.044)
  g.add(middle)
  for (let i = 0; i < 4; i++) {
    const s = (i - 1.5) * 0.021
    const l = [0.075, 0.09, 0.086, 0.065][i]
    g.add(limb([spot(0.08, 0, s), spot(0.08 + l * 0.55, 0.002, s * 1.15), spot(0.08 + l, 0.02, s * 1.2)], [0.012, 0.0115, 0.0095], skin, 8, 10))
  }
  g.add(limb([spot(0.02, 0.005, 0.035), spot(0.05, 0.02, 0.06), spot(0.085, 0.035, 0.062)], [0.014, 0.0125, 0.01], skin, 8, 10))
  return g
}
