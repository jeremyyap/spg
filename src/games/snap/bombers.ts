import * as THREE from 'three'
import { ball, limb, mat, put, stick, V } from './kit'
import type { Bomber } from './rules'

/** Everyone who walks into a photo goes to the right. The scene turns them round for the other way. */
const skins = [0xe0a477, 0xc98a5b, 0xf0c49c, 0x9a6440]

/** From the shoulder: where the elbow and the hand are. The right arm is on the side of the camera, z above 0, until the scene turns them round. */
type Arm = [elbow: THREE.Vector3, hand: THREE.Vector3]
/** Swinging along, each with the other side's leg. */
const SWING: { right: Arm; left: Arm } = { right: [V(-0.11, 0.95, 0.2), V(-0.1, 0.75, 0.21)], left: [V(0.05, 0.93, -0.2), V(0.19, 0.79, -0.2)] }
/** Where a walker's left hand holds an umbrella. */
const GRIP = V(0.18, 1.2, -0.17)
const HOLD: Arm = [V(0.05, 0.98, -0.23), GRIP]

function walker(x: number, z: number, { shirt, tall = 1, skin = 0, hat, right = SWING.right, left = SWING.left }: { shirt: number; tall?: number; skin?: number; hat?: number; right?: Arm; left?: Arm }) {
  const g = new THREE.Group()
  const body = mat(shirt)
  const s = mat(skins[skin])
  const trousers = mat(0x4a4f5e)
  g.add(limb([V(0, 1.24), V(0, 1.1), V(0, 0.75)], [0.1, 0.17, 0.16], body, 14, 14))
  g.add(limb([V(0, 0.78, 0.07), V(0.14, 0.42, 0.07), V(0.2, 0.06, 0.07)], [0.1, 0.08, 0.06], trousers, 12, 12))
  g.add(limb([V(0, 0.78, -0.07), V(-0.05, 0.42, -0.07), V(-0.24, 0.12, -0.07)], [0.1, 0.08, 0.06], trousers, 12, 12))
  for (const [side, [elbow, hand]] of [[0.17, right], [-0.17, left]] as const) g.add(limb([V(0, 1.17, side), elbow, hand], [0.06, 0.05, 0.035], s, 12, 10), ball(0.042, hand, s))
  g.add(ball(0.15, V(0.02, 1.44), s, [1, 1.08, 1]), ball(0.158, V(-0.01, 1.48), mat(0x2a2024), [1, 0.95, 1.03]), ball(0.028, V(0.17, 1.43), s))
  for (const e of [-0.055, 0.055]) g.add(ball(0.018, V(0.155, 1.475, e), mat(0x1c1a1f)))
  if (hat) {
    put(g, new THREE.CylinderGeometry(0.17, 0.18, 0.1, 20), mat(hat), V(0, 1.6))
    put(g, new THREE.CylinderGeometry(0.27, 0.27, 0.02, 24), mat(hat), V(0, 1.55))
  }
  g.position.set(x, 0, z)
  g.scale.setScalar(tall)
  return g
}

/** In the left hand of the walker at `x` and `z`. */
function umbrella(g: THREE.Group, x: number, z: number, tall: number, color: number) {
  const hand = GRIP.clone().multiplyScalar(tall).add(V(x, 0, z))
  // It leans, so that it is over their head and covers as much on the way in as on the way out.
  const top = V(x + 0.03, 2.17, z - 0.06)
  g.add(stick(hand.clone().lerp(top, -0.1), top, 0.012, mat(0x3d4450)))
  put(g, new THREE.SphereGeometry(0.5, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.4), mat(color), top.clone().add(V(0, -0.52)))
}

const BUILD: Record<Bomber, (g: THREE.Group, high: boolean) => void> = {
  uncle(g, high) {
    // Out for a walk with his newspaper, and not looking.
    g.add(walker(0, 0, { shirt: 0xffffff, tall: 1.05, right: [V(0.13, 0.97, 0.22), V(0.34, 1.07, 0.19)], ...(high && { left: HOLD }) }))
    put(g, new THREE.BoxGeometry(0.03, 0.36, 0.4), mat(0xe9e6dc), V(0.4, 1.2, 0.06))
    if (high) umbrella(g, 0, 0, 1.05, 0xd7232b)
  },
  tour(g, high) {
    // The guide holds up a flag, and the others follow in the same hats.
    const left = high ? HOLD : SWING.left
    g.add(
      walker(0.52, 0, { shirt: 0xf07c1f, hat: 0xf07c1f, skin: 1, tall: 1.05, right: [V(0.02, 0.96, 0.23), V(0.14, 1.12, 0.19)] }),
      walker(0, 0.15, { shirt: 0x56b9e8, hat: 0xf07c1f, skin: 2, left }),
      walker(-0.5, -0.05, { shirt: 0xe07ab0, hat: 0xf07c1f, skin: 0, tall: 0.94, left }))
    g.add(stick(V(0.66, 1, 0.2), V(0.74, 2.05, 0.2), 0.012, mat(0x3d4450)))
    put(g, new THREE.BoxGeometry(0.36, 0.24, 0.015), mat(0xf5b21e), V(0.55, 1.93, 0.2))
    if (high) {
      umbrella(g, 0, 0.15, 1, 0x2c5fd1)
      umbrella(g, -0.5, -0.05, 0.94, 0x74b33f)
    }
  },
  cyclist(g) {
    const [black, steel] = [mat(0x26262b), mat(0x8d979d)]
    for (const x of [-0.45, 0.45]) {
      put(g, new THREE.TorusGeometry(0.29, 0.024, 8, 36), black, V(x, 0.31))
      for (let i = 0; i < 6; i++) put(g, new THREE.BoxGeometry(0.56, 0.006, 0.006), steel, V(x, 0.31), [0, 0, (i / 6) * Math.PI])
    }
    const green = mat(0x3f9b46)
    for (const [a, b] of [[V(-0.45, 0.31), V(-0.2, 0.86)], [V(-0.45, 0.31), V(0, 0.36)], [V(0, 0.36), V(-0.2, 0.86)], [V(0, 0.36), V(0.33, 0.88)], [V(-0.18, 0.8), V(0.33, 0.88)], [V(0.45, 0.31), V(0.32, 1.02)]]) g.add(stick(a, b, 0.018, green))
    const s = mat(skins[3])
    g.add(limb([V(0.12, 1.36), V(0.02, 1.24), V(-0.2, 0.94)], [0.1, 0.16, 0.15], mat(0xf5b21e), 14, 14))
    g.add(limb([V(-0.18, 0.95, 0.08), V(0.14, 0.74, 0.1), V(0.03, 0.34, 0.1)], [0.1, 0.075, 0.055], mat(0x1c1a1f), 12, 12))
    g.add(limb([V(-0.18, 0.95, -0.08), V(0.2, 0.9, -0.1), V(0.06, 0.54, -0.1)], [0.1, 0.075, 0.055], mat(0x1c1a1f), 12, 12))
    g.add(stick(V(0.33, 1.02, -0.22), V(0.33, 1.02, 0.22), 0.014, black))
    for (const e of [-1, 1]) {
      g.add(limb([V(0.1, 1.3, e * 0.15), V(0.22, 1.1, e * 0.2), V(0.34, 1.03, e * 0.18)], [0.055, 0.045, 0.035], s, 12, 10))
      g.add(ball(0.017, V(0.365, 1.555, e * 0.052), mat(0x1c1a1f)))
    }
    g.add(ball(0.026, V(0.382, 1.52), s))
    g.add(ball(0.14, V(0.24, 1.54), s), ball(0.165, V(0.21, 1.6), mat(0xd7232b), [1.1, 0.75, 1]))
  },
  otters(g) {
    // A family, nose to tail, on their hind legs for the camera.
    for (const [x, k, z] of [[0.55, 1, 0], [0.12, 0.82, 0.1], [-0.25, 0.86, -0.08], [-0.6, 0.62, 0.05]]) {
      const o = new THREE.Group()
      const [fur, pale] = [mat(0x7a5236), mat(0xd9bd99)]
      o.add(limb([V(-0.36, 0.05), V(-0.12, 0.08), V(0, 0.26), V(0.03, 0.62)], [0.02, 0.07, 0.15, 0.11], fur, 20, 14))
      o.add(ball(0.1, V(0.075, 0.4), pale, [0.6, 1.9, 0.8]))
      o.add(ball(0.125, V(0.07, 0.76), fur, [1.1, 0.9, 1]), ball(0.075, V(0.17, 0.73), pale, [1, 0.75, 1]), ball(0.024, V(0.24, 0.755), mat(0x26201f)))
      for (const e of [-1, 1]) {
        o.add(ball(0.018, V(0.155, 0.805, e * 0.06), mat(0x1c1a1f)), ball(0.03, V(0.0, 0.85, e * 0.09), fur))
        o.add(limb([V(0.08, 0.55, e * 0.09), V(0.2, 0.5, e * 0.08), V(0.24, 0.57, e * 0.05)], [0.035, 0.03, 0.025], fur, 8, 8))
      }
      o.position.set(x, 0, z)
      o.scale.setScalar(k * 1.15)
      g.add(o)
    }
  },
  mynah(g) {
    const black = mat(0x2b2326)
    const yellow = mat(0xf5b21e)
    g.add(ball(0.17, V(0, 0), black, [1.45, 0.85, 0.85]), ball(0.105, V(0.24, 0.09), black))
    put(g, new THREE.ConeGeometry(0.035, 0.13, 10), yellow, V(0.39, 0.08), [0, 0, -Math.PI / 2])
    g.add(ball(0.03, V(0.29, 0.125, 0.075), yellow), ball(0.014, V(0.3, 0.128, 0.1), mat(0x111111)))
    put(g, new THREE.BoxGeometry(0.26, 0.02, 0.12), black, V(-0.32, 0.02), [0, 0, -0.15])
    // Spread and raised, with the white patch that shows when they fly.
    const wing = (points: [number, number][], thick: number) => new THREE.ExtrudeGeometry(new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y))), { depth: thick, bevelEnabled: false }).translate(0, 0, -thick / 2)
    const feathers: [number, number][] = [[0.13, 0], [0.12, 0.2], [0.03, 0.4], [-0.12, 0.56], [-0.13, 0.48], [-0.2, 0.47], [-0.19, 0.39], [-0.25, 0.36], [-0.22, 0.28], [-0.26, 0.23], [-0.2, 0.15], [-0.2, 0]]
    const patch: [number, number][] = [[0.045, 0.24], [0, 0.35], [-0.15, 0.4], [-0.16, 0.33], [-0.2, 0.3], [-0.1, 0.25]]
    for (const side of [1, -1]) {
      put(g, wing(feathers, 0.02), black, V(0, 0.06, side * 0.08), [side * 0.55, 0, 0])
      put(g, wing(patch, 0.028), mat(0xffffff), V(0, 0.06, side * 0.08), [side * 0.55, 0, 0])
    }
    for (const z of [-0.05, 0.05]) g.add(stick(V(-0.05, -0.1, z), V(-0.14, -0.2, z), 0.01, yellow))
  },
}

export function bomber(kind: Bomber, high: boolean) {
  const g = new THREE.Group()
  BUILD[kind](g, high)
  return g
}
