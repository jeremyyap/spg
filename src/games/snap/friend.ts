import * as THREE from 'three'
import { ball, limb, mat, put, stick, V } from './kit'

export interface Pose {
  /** Where the head is, how far it leans back, and which way it looks: 0 is right, and towards the camera is below 0. In radians. */
  head: THREE.Vector3
  back?: number
  look?: number
  mouth?: 'smile' | 'open' | 'sing'
  /** Shoulder, elbow and hand. The first arm is on the far side. */
  arms: [THREE.Vector3[], THREE.Vector3[]]
  /** Which way each palm faces, or a fist around something that points this way. */
  palms: [Hold, Hold]
  hip?: THREE.Vector3
  /** Knee and foot. Without them, they stand. */
  legs?: [THREE.Vector3[], THREE.Vector3[]]
  eyesShut?: boolean
}
type Hold = THREE.Vector3 | { fist: THREE.Vector3 }

const skin = mat(0xe0a477)

/** Someone who stands on the left and looks to the right, in the player's colour and with their drawing on the shirt. */
export function friend(pose: Pose, shirt: THREE.Material, print: THREE.Material) {
  const group = new THREE.Group()
  const hair = mat(0x2a2024)
  const dark = mat(0x3a1518)
  const jeans = mat(0x2f3b58)
  const { head } = pose
  const neck = V(head.x - 0.03, head.y - 0.17)
  const hip = pose.hip ?? V(neck.x - 0.03, 0.62)
  const chest = neck.clone().lerp(hip, 0.3)

  group.add(limb([V(neck.x - 0.01, neck.y - 0.07), chest, neck.clone().lerp(hip, 0.75), hip], [0.09, 0.142, 0.132, 0.135], shirt))
  const legs = pose.legs ?? [[V(hip.x + 0.02, 0.32, -0.07), V(hip.x, 0.06, -0.07)], [V(hip.x + 0.02, 0.32, 0.07), V(hip.x, 0.06, 0.07)]]
  group.add(ball(0.139, hip.clone().add(V(0, -0.03)), jeans))
  legs.forEach(([knee, foot], i) => {
    group.add(limb([V(hip.x, hip.y - 0.02, i ? 0.07 : -0.07), knee, foot], [0.095, 0.075, 0.058], jeans))
    group.add(limb([foot.clone().add(V(-0.03, -0.035)), foot.clone().add(V(0.11, -0.045))], [0.045, 0.036], mat(0xf4f1ea), 6))
  })
  group.add(limb([V(neck.x - 0.01, neck.y - 0.06), V(head.x, head.y - 0.06)], [0.055, 0.055], skin))
  const badge = put(group, new THREE.CircleGeometry(0.085, 40), print, V(chest.x + (hip.x - neck.x) * 0.15, neck.y + (hip.y - neck.y) * 0.45, 0.157))
  badge.rotation.z = Math.atan2(neck.x - hip.x, neck.y - hip.y) * -0.6

  // The face looks along x.
  const face = new THREE.Group()
  face.add(ball(0.15, V(0, 0), skin, [0.97, 1.06, 0.95]))
  const cap = put(face, new THREE.SphereGeometry(0.161, 32, 20, 0, Math.PI * 2, 0, Math.PI * 0.56), hair, V(0, 0), [0, 0, 0.75], [1, 1.05, 1])
  cap.name = 'hair'
  for (const z of [-1, 1]) {
    if (pose.eyesShut) put(face, new THREE.TorusGeometry(0.02, 0.005, 6, 12, Math.PI), hair, V(0.132, 0.038, z * 0.056), [Math.PI, Math.PI / 2 - z * 0.38, 0])
    else face.add(ball(0.019, V(0.131, 0.035, z * 0.056), hair, [0.6, 1.3, 1]))
    face.add(ball(0.033, V(-0.005, -0.005, z * 0.147), skin, [0.8, 1.15, 0.5]))
  }
  face.add(ball(0.022, V(0.152, -0.008), skin, [1.1, 0.9, 0.9]))
  if (pose.mouth === 'open' || pose.mouth === 'sing') {
    face.add(openMouth(pose.mouth === 'sing' ? [0.17, 0.22] : [0.23, 0.3], dark))
  } else {
    const smile = put(face, new THREE.TorusGeometry(0.045, 0.008, 8, 20, 2.2), dark, V(0.131, -0.035), [0, Math.PI / 2, 0])
    smile.rotateZ(Math.PI + 0.47)
  }
  face.position.copy(head)
  face.rotation.set(0, pose.look ?? -0.5, 0)
  face.rotateZ(pose.back ?? 0)
  group.add(face)

  pose.arms.forEach(([s, e, h], i) => {
    group.add(limb([s, s.clone().lerp(e, 0.5), s.clone().lerp(e, 0.8)], [0.062, 0.058, 0.06], shirt, 10))
    group.add(limb([s.clone().lerp(e, 0.7), e, h], [0.04, 0.038, 0.03], skin, 20))
    const hold = pose.palms[i]
    group.add('fist' in hold ? fist(h, hold.fist) : hand(h, h.clone().sub(e).normalize(), hold))
  })
  return group
}

/** It lies on the skin all the way round, so that it doesn't stick out from the side. `size` is half its width and height, in radians around the head. */
function openMouth([w, h]: [number, number], inside: THREE.Material) {
  const g = new THREE.Group()
  // On the head at this part of the way to the edge, and this far outside it.
  const on = (a: number, part: number, out: number, down = 0) => {
    const side = Math.cos(a) * w * part
    // Wider at the top than at the bottom, like a jaw that drops.
    const up = -0.5 + down + Math.sin(a) * h * part
    const narrow = side * (1 + Math.sin(a) * 0.18 * part)
    return V(Math.cos(up) * Math.cos(narrow) * (0.1455 + out), Math.sin(up) * (0.159 + out), Math.cos(up) * Math.sin(narrow) * (0.1425 + out))
  }
  const patch = (part: number, tall: number, out: number, down: number, material: THREE.Material) => {
    const at: THREE.Vector3[] = []
    const [rings, round] = [4, 28]
    const spot = (r: number, i: number) => {
      const a = (i / round) * Math.PI * 2
      const p = on(a, (r / rings) * part, out, down)
      return tall === 1 ? p : p.lerp(on(a, 0, out, down).setZ(p.z), 1 - tall)
    }
    for (let r = 0; r < rings; r++) for (let i = 0; i < round; i++) {
      const [a, b, c, d] = [spot(r, i), spot(r + 1, i), spot(r + 1, i + 1), spot(r, i + 1)]
      at.push(a, c, b, a, d, c)
    }
    const shape = new THREE.BufferGeometry().setFromPoints(at)
    shape.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(at.length * 2), 2))
    shape.computeVertexNormals()
    put(g, shape, material, V(0, 0))
  }
  patch(1, 1, 0.001, 0, inside)
  patch(0.6, 0.6, 0.003, -h * 0.5, mat(0xd9626a))
  const edge = new THREE.CatmullRomCurve3(Array.from({ length: 20 }, (_, i) => on((i / 20) * Math.PI * 2, 1, 0.001)), true)
  put(g, new THREE.TubeGeometry(edge, 48, 0.0062, 8, true), mat(0xbf6a58), V(0, 0))
  return g
}

/** A flat palm with four fingers that curl a little towards what it holds, and a thumb. */
function hand(at: THREE.Vector3, along: THREE.Vector3, palm: THREE.Vector3) {
  const side = new THREE.Vector3().crossVectors(along, palm).normalize()
  const up = new THREE.Vector3().crossVectors(side, along).normalize()
  const g = new THREE.Group()
  const spot = (a: number, u: number, s: number) => at.clone().addScaledVector(along, a).addScaledVector(up, u).addScaledVector(side, s)
  const middle = put(g, new THREE.SphereGeometry(1, 20, 14), skin, spot(0.045, 0, 0), [0, 0, 0], [0.055, 0.021, 0.044])
  middle.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(along, up, side))
  for (let i = 0; i < 4; i++) {
    const s = (i - 1.5) * 0.021
    const l = [0.075, 0.09, 0.086, 0.065][i]
    g.add(limb([spot(0.08, 0, s), spot(0.08 + l * 0.55, 0.002, s * 1.15), spot(0.08 + l, 0.02, s * 1.2)], [0.012, 0.0115, 0.0095], skin, 8, 10))
  }
  g.add(limb([spot(0.02, 0.005, 0.035), spot(0.05, 0.02, 0.06), spot(0.085, 0.035, 0.062)], [0.014, 0.0125, 0.01], skin, 8, 10))
  return g
}

/** Closed around something thin that points along `axis`. The fingers are on the camera's side. */
function fist(at: THREE.Vector3, axis: THREE.Vector3) {
  const g = new THREE.Group()
  g.add(ball(0.04, V(0, 0, -0.012), skin, [0.95, 1.1, 0.8]))
  for (let i = 0; i < 4; i++) g.add(limb([V(-0.034, (i - 1.5) * 0.021, 0.004), V(0, (i - 1.5) * 0.021, 0.028), V(0.032, (i - 1.5) * 0.021, 0.008)], [0.0115, 0.012, 0.011], skin, 8, 10))
  g.add(limb([V(-0.02, 0.045, 0.012), V(0.004, 0.05, 0.026), V(0.026, 0.045, 0.018)], [0.012, 0.012, 0.0105], skin, 8, 10))
  g.position.copy(at)
  g.quaternion.setFromUnitVectors(V(0, 1), axis.clone().normalize())
  return g
}

// ---- What they hold, wear or sit on ----

const steel = mat(0x8d979d)
const black = mat(0x26262b)

/** Mooring posts like the ones along the water, one under each foot. They are narrow, to keep the landmark in view. */
export function posts(...feet: THREE.Vector3[]) {
  const g = new THREE.Group()
  const iron = mat(0x3d4450)
  for (const { x, y, z } of feet) {
    put(g, new THREE.CylinderGeometry(0.036, 0.042, y, 16), iron, V(x, y / 2, z))
    put(g, new THREE.CylinderGeometry(0.06, 0.05, 0.04, 20), iron, V(x, y - 0.02, z))
    put(g, new THREE.CylinderGeometry(0.075, 0.085, 0.04, 20), iron, V(x, 0.02, z))
  }
  return g
}

/** A bicycle without its front wheel, on its back one and a repair stand. The front wheel would be around `axle`. */
export function bicycle(axle: THREE.Vector3) {
  const g = new THREE.Group()
  const red = mat(0xd7232b)
  const back = V(-0.42, 0.29)
  put(g, new THREE.TorusGeometry(0.25, 0.022, 10, 44), black, back)
  put(g, new THREE.TorusGeometry(0.225, 0.008, 8, 44), steel, back)
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2
    g.add(stick(back, back.clone().add(V(Math.cos(a) * 0.225, Math.sin(a) * 0.225)), 0.003, steel, 5))
  }
  const pedals = V(-0.13, 0.42)
  const seat = V(-0.36, 0.76)
  const front = V(0.07, 0.98)
  for (const [a, b] of [[back, pedals], [back, seat], [pedals, seat], [pedals, front], [seat.clone().lerp(pedals, 0.15), front]]) g.add(stick(a, b, 0.016, red, 12))
  const bars = V(0.03, 1.08)
  for (const z of [-0.035, 0.035]) g.add(stick(front.clone().setZ(z), axle.clone().setZ(z), 0.011, steel, 10))
  g.add(stick(front, bars, 0.014, steel, 10), stick(bars.clone().setZ(-0.2), bars.clone().setZ(0.2), 0.012, black, 10))
  put(g, new THREE.CylinderGeometry(0.022, 0.022, 0.1, 16), steel, axle, [Math.PI / 2, 0, 0])
  put(g, new THREE.CylinderGeometry(0.055, 0.055, 0.02, 24), steel, pedals, [Math.PI / 2, 0, 0])
  // Without this it would tip over.
  g.add(stick(pedals, V(pedals.x, 0.02), 0.014, steel, 10))
  for (const z of [-0.2, 0.2]) g.add(stick(V(pedals.x, 0.16), V(pedals.x + 0.06, 0.012, z), 0.011, steel, 8))
  g.add(stick(V(pedals.x, 0.16), V(pedals.x + 0.24, 0.012), 0.011, steel, 8))
  put(g, new THREE.SphereGeometry(1, 16, 12), black, seat.clone().add(V(0, 0.02)), [0, 0, 0.35], [0.1, 0.028, 0.06])
  return g
}

/** From a hand to the middle of the strings. */
export function racket(from: THREE.Vector3, to: THREE.Vector3) {
  const g = new THREE.Group()
  const way = to.clone().sub(from)
  const long = way.length()
  const neck = long - 0.125
  g.add(stick(V(0, -0.04), V(0, 0.09), 0.014, black, 12), stick(V(0, 0.09), V(0, neck), 0.0055, steel, 8))
  put(g, new THREE.TorusGeometry(0.115, 0.007, 8, 44), mat(0xf5b21e), V(0, long), [0, 0, 0], [0.92, 1.12, 1])
  const string = mat(0xffffff)
  for (let i = -5; i <= 5; i++) {
    const k = Math.sqrt(1 - (i / 6) ** 2)
    g.add(stick(V(i * 0.0177, long - 0.128 * k), V(i * 0.0177, long + 0.128 * k), 0.0013, string, 4))
    g.add(stick(V(-0.105 * k, long + i * 0.0213), V(0.105 * k, long + i * 0.0213), 0.0013, string, 4))
  }
  g.position.copy(from)
  g.quaternion.setFromUnitVectors(V(0, 1), way.normalize())
  return g
}

/** A stiff one, like those for walking an invisible dog, because the end that seems to be on the dragon is on nothing. */
export function leash(from: THREE.Vector3, to: THREE.Vector3) {
  const g = new THREE.Group()
  const red = mat(0xd7232b)
  g.add(stick(from, to, 0.009, red))
  put(g, new THREE.TorusGeometry(0.035, 0.008, 8, 20), red, from.clone().add(V(-0.01, 0)))
  return g
}

/** Soap on their hair, and a brush for their back. */
export function soap(head: THREE.Vector3, brush: THREE.Vector3) {
  const g = new THREE.Group()
  const foam = mat(0xffffff)
  for (let i = 0; i < 34; i++) {
    const a = i * 2.4
    const up = 0.35 + (i / 34) * 0.65
    const r = 0.165 * Math.sqrt(1 - up * up)
    g.add(ball(0.035 + (i % 4) * 0.008, head.clone().add(V(Math.cos(a) * r, 0.165 * up, Math.sin(a) * r)), foam))
  }
  for (const [x, y, k] of [[0.24, 0.1, 0.022], [-0.26, 0.02, 0.016], [0.3, -0.08, 0.013], [-0.3, 0.2, 0.02], [0.2, 0.26, 0.014]]) g.add(ball(k, head.clone().add(V(x, y, 0.1)), mat(0xdff3fb)))
  put(g, new THREE.CylinderGeometry(0.009, 0.009, 0.34, 10), mat(0xb9824c), brush.clone().add(V(0, 0.08)))
  put(g, new THREE.BoxGeometry(0.05, 0.12, 0.03), mat(0xb9824c), brush.clone().add(V(0, 0.27)))
  put(g, new THREE.BoxGeometry(0.035, 0.11, 0.045), foam, brush.clone().add(V(0.03, 0.27)))
  return g
}

/** Two handles that come together in a hand. */
export function straps(from: THREE.Vector3, to: THREE.Vector3, wide: number) {
  const g = new THREE.Group()
  const leather = mat(0x7d4f27)
  for (const s of [-1, 1]) g.add(limb([from, from.clone().lerp(to, 0.45).add(V(s * wide * 0.85, 0)), to.clone().add(V(s * wide, 0))], [0.012, 0.012, 0.012], leather, 20, 8))
  return g
}

/** Chopsticks from a hand, with a siew mai at the end. */
export function dimSum(from: THREE.Vector3, to: THREE.Vector3) {
  const g = new THREE.Group()
  const wood = mat(0x6e3b22)
  const way = to.clone().sub(from)
  const start = from.clone().addScaledVector(way, -0.45)
  for (const s of [-1, 1]) g.add(stick(start.clone().add(V(0.01 * s, 0.03 * s, 0.02)), to.clone().add(V(0.0, 0.042 * s, 0.035)), 0.007, wood, 8))
  put(g, new THREE.CylinderGeometry(0.058, 0.044, 0.075, 18), mat(0xf4cf5b), to)
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2
    g.add(ball(0.013, to.clone().add(V(Math.cos(a) * 0.056, 0.036, Math.sin(a) * 0.056)), mat(0xf9dd84)))
  }
  g.add(ball(0.046, to.clone().add(V(0, 0.035)), mat(0xd9917a), [1, 0.5, 1]), ball(0.016, to.clone().add(V(0, 0.062)), mat(0xf0701f)))
  return g
}
