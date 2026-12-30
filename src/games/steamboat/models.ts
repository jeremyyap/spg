import * as THREE from 'three'
import type { FoodId } from './foods'

/** Each food is about 1 across, lying flat with its best side up. */
type Part = [THREE.BufferGeometry, THREE.ColorRepresentation, ((m: THREE.Mesh) => void)?]

const ball = (r: number) => new THREE.SphereGeometry(r, 28, 18)
const disc = (r: number, h: number) => new THREE.CylinderGeometry(r, r, h, 36)
const at = (x: number, y: number, z: number) => (m: THREE.Mesh) => void m.position.set(x, y, z)

/** Moves every point of a shape, for whatever isn't perfectly round. */
function bend(g: THREE.BufferGeometry, f: (p: THREE.Vector3) => void) {
  const a = g.getAttribute('position')
  const p = new THREE.Vector3()
  for (let i = 0; i < a.count; i++) {
    p.fromBufferAttribute(a, i)
    f(p)
    a.setXYZ(i, p.x, p.y, p.z)
  }
  g.computeVertexNormals()
  return g
}

function tube(points: number[][], r: number) {
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x, y, z))), 40, r, 10)
}

/** Small spots on the upper half of a ball. */
const spots = (r: number, size: number, color: string): Part[] =>
  Array.from({ length: 9 }, (_, i) => {
    const a = i * 2.4
    const tilt = 0.25 + (i / 9) * 1.05
    return [ball(size), color, at(Math.cos(a) * Math.sin(tilt) * r, Math.cos(tilt) * r, Math.sin(a) * Math.sin(tilt) * r)]
  })

const PARTS: Record<FoodId, () => Part[]> = {
  prawn: () => {
    const curl = Array.from({ length: 9 }, (_, i) => {
      const a = -0.5 + i * 0.48
      return { a, x: Math.cos(a) * 0.32, z: Math.sin(a) * 0.32, r: 0.2 - i * 0.013 }
    })
    return [
      ...curl.map(({ x, z, r }, i): Part => [ball(r), i % 2 ? '#ffb596' : '#ee6638', at(x, 0.05, z)]),
      ...[-0.35, 0.35].map((s): Part => [bend(ball(0.16), (p) => { p.y *= 0.25; p.z *= 0.45 }), '#d8431c', (m) => { m.position.set(-0.27, 0.05, -0.42 + s * 0.2); m.rotation.y = s }]),
    ]
  },
  fishball: () => [[ball(0.42), '#fff6e4']],
  tofu: () => [[new THREE.BoxGeometry(0.72, 0.34, 0.6), '#fff4cc'], [new THREE.BoxGeometry(0.73, 0.06, 0.61), '#e9c579', at(0, -0.15, 0)]],
  mushroom: () => [
    [bend(ball(0.5), (p) => { if (p.y < 0) p.y *= 0.15; else p.y *= 0.62 }), '#7d4a2a'],
    ...[0, 1].map((k): Part => [bend(new THREE.BoxGeometry(0.62, 0.05, 0.09, 12, 1, 1), (p) => { p.y += 0.3 - p.x * p.x * 0.62 }), '#f7e7c9', (m) => { m.rotation.y = Math.PI / 4 + (k * Math.PI) / 2 }]),
  ],
  corn: () => {
    const rows: Part[] = []
    for (let i = 0; i < 6; i++)
      for (let k = 0; k < 6; k++) {
        const a = (k / 5) * Math.PI
        rows.push([bend(ball(0.1), (p) => { p.x *= 0.85 }), (i + k) % 3 ? '#ffc928' : '#ffdb5c', at(-0.4 + i * 0.16, Math.sin(a) * 0.27, Math.cos(a) * 0.27)])
      }
    return [[(() => { const g = disc(0.27, 0.92); g.rotateZ(Math.PI / 2); return g })(), '#f0b51e'], ...rows]
  },
  cabbage: () => [
    [bend(new THREE.CircleGeometry(0.58, 60, 0, Math.PI * 2).rotateX(-Math.PI / 2), (p) => {
      const a = Math.atan2(p.z, p.x)
      const r = Math.hypot(p.x, p.z)
      p.x *= 0.85 + 0.06 * Math.sin(a * 7)
      p.z *= 1 + 0.05 * Math.cos(a * 9)
      p.y += r * r * 0.35 * (1 + 0.5 * Math.sin(a * 8))
    }), '#9ccc50'],
    [bend(new THREE.BoxGeometry(0.13, 0.05, 1), (p) => { p.x *= 0.65 + p.z * 0.8 }), '#f6fae0', at(0, 0.08, 0.04)],
    ...[-1, 1].flatMap((s) => [-0.2, 0.1].map((z): Part => [new THREE.BoxGeometry(0.4, 0.035, 0.05), '#eef6cf', (m) => { m.position.set(s * 0.2, 0.09, z); m.rotation.y = s * 0.6 }])),
  ],
  crabstick: () => {
    const stick = (r: number, l: number) => { const g = new THREE.CapsuleGeometry(r, l, 8, 24); g.rotateZ(Math.PI / 2); return g }
    return [[stick(0.2, 0.62), '#fffdf8'], [bend(stick(0.215, 0.6), (p) => { if (p.z < 0.02) p.z = 0.02 }), '#ea3f2c']]
  },
  dumpling: () => [
    [bend(ball(0.46), (p) => { p.z *= 0.6; p.y *= 0.62; p.z += p.x * p.x * 0.5 }), '#fbe8c2'],
    ...Array.from({ length: 7 }, (_, i): Part => {
      const x = -0.36 + i * 0.12
      return [bend(ball(0.085), (p) => { p.z *= 1.7 }), '#e6c78c', at(x, 0.22 - x * x * 0.8, -0.12 + x * x * 0.5)]
    }),
  ],
  beef: () => {
    const wave = (x: number, z: number) => 0.08 * Math.sin(x * 9 + z * 4) + 0.05 * Math.sin(z * 11)
    return [
      [bend(new THREE.CircleGeometry(0.55, 60).rotateX(-Math.PI / 2), (p) => { p.x *= 1.1; p.z *= 0.72 + 0.1 * Math.sin(p.x * 8); p.y = wave(p.x, p.z) + 0.03 }), '#a8453a'],
      ...[-0.16, 0.12].map((z): Part => [tube([-0.45, -0.2, 0.05, 0.3, 0.46].map((x, i) => { const w = z + (i % 2 ? 0.06 : -0.04); return [x, wave(x, w) + 0.05, w] }), 0.028), '#f8d8cb']),
    ]
  },
  egg: () => [[bend(ball(0.48), (p) => { p.z *= 0.8; p.y = p.y > 0 ? p.y * 0.18 : p.y * 0.55 }), '#fffdf4'], [bend(ball(0.22), (p) => { p.y *= 0.55 }), '#f79a1c', at(0, 0.06, 0)]],
  noodles: () => Array.from({ length: 7 }, (_, k): Part => {
    const r = 0.14 + k * 0.055
    return [tube(Array.from({ length: 14 }, (_, i) => { const a = (i / 13) * Math.PI * 2.1 + k; return [Math.cos(a) * r * 1.15, 0.05 + 0.09 * Math.sin(a * 3 + k), Math.sin(a) * r] }), 0.045), k % 2 ? '#f7d774' : '#e9bb45']
  }),
  lotus: () => {
    const s = new THREE.Shape().absarc(0, 0, 0.5, 0, Math.PI * 2, false)
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * Math.PI * 2
      s.holes.push(new THREE.Path().absellipse(Math.cos(a) * 0.3, Math.sin(a) * 0.3, 0.1, 0.075, 0, Math.PI * 2, false, a))
    }
    s.holes.push(new THREE.Path().absarc(0, 0, 0.055, 0, Math.PI * 2, false))
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.13, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2, curveSegments: 24 })
    g.rotateX(-Math.PI / 2)
    return [[g, '#f7e0c2'], [disc(0.44, 0.02), '#9b6d4c', at(0, 0.02, 0)]]
  },
  luncheon: () => [
    [(() => {
      const [w, d, r] = [0.44, 0.3, 0.14]
      const s = new THREE.Shape().moveTo(-w + r, -d).lineTo(w - r, -d).absarc(w - r, -d + r, r, -Math.PI / 2, 0).lineTo(w, d - r).absarc(w - r, d - r, r, 0, Math.PI / 2)
        .lineTo(-w + r, d).absarc(-w + r, d - r, r, Math.PI / 2, Math.PI).lineTo(-w, -d + r).absarc(-w + r, -d + r, r, Math.PI, Math.PI * 1.5)
      return new THREE.ExtrudeGeometry(s, { depth: 0.16, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 3 }).rotateX(-Math.PI / 2)
    })(), '#f08f90'],
    ...[[-0.28, -0.12], [-0.06, 0.14], [0.16, -0.1], [0.3, 0.12], [-0.3, 0.16], [0.02, -0.2]].map(([x, z]): Part => [disc(0.035, 0.02), '#fbd0ca', at(x, 0.19, z)]),
  ],
  // A puff, so its sides bulge.
  taupok: () => [
    [bend(new THREE.BoxGeometry(0.66, 0.44, 0.66, 14, 10, 14), (p) => {
      const lump = 1 + 0.03 * Math.sin(p.x * 19 + p.y * 13) * Math.cos(p.z * 17)
      const [x, y, z] = [p.x / 0.33, p.y / 0.22, p.z / 0.33]
      p.x *= (1 + 0.12 * (1 - y * y) * (1 - z * z)) * lump
      p.y *= (1 + 0.3 * (1 - x * x) * (1 - z * z)) * lump
      p.z *= (1 + 0.12 * (1 - y * y) * (1 - x * x)) * lump
    }), '#c67f2b'],
    ...[[-0.16, -0.12], [0.14, 0.1], [0.12, -0.18], [-0.1, 0.18]].map(([x, z]): Part => [bend(ball(0.075), (p) => { p.y *= 0.35 }), '#edb458', at(x, 0.255, z)]),
  ],
  meatball: () => [[bend(ball(0.42), (p) => { p.multiplyScalar(1 + 0.035 * Math.sin(p.x * 31) * Math.sin(p.z * 27 + p.y * 19)) }), '#8c4f2c'], ...spots(0.4, 0.045, '#bb7c4e')],
  cuttlefish: () => [[ball(0.42), '#f1e7d6'], ...spots(0.4, 0.05, '#4d3b58')],
}

const made = new Map<FoodId, THREE.Group>()
/** A new copy of a food. The shapes are shared, but each copy has its own colours, so that it can fade. */
export function model(food: FoodId): THREE.Group {
  let g = made.get(food)
  if (!g) {
    g = new THREE.Group()
    for (const [shape, color, place] of PARTS[food]()) {
      const m = new THREE.Mesh(shape, new THREE.MeshPhongMaterial({ color, shininess: 45, specular: 0x333322, side: THREE.DoubleSide }))
      m.castShadow = true
      place?.(m)
      g.add(m)
    }
    made.set(food, g)
  }
  const copy = g.clone()
  const own = new Map<THREE.Material, THREE.Material>()
  copy.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return
    if (!own.has(o.material)) own.set(o.material, o.material.clone())
    o.material = own.get(o.material)
  })
  return copy
}

/** Turns a food towards grey-brown, for when it has been in too long. */
export function tint(food: THREE.Object3D, from: FoodId, soggy: number) {
  const fresh = made.get(from)!
  food.children.forEach((c, i) => {
    const m = (c as THREE.Mesh).material as THREE.MeshPhongMaterial
    m.color.copy(((fresh.children[i] as THREE.Mesh).material as THREE.MeshPhongMaterial).color).lerp(SOGGY, soggy)
  })
}
const SOGGY = new THREE.Color('#8b7a5c')

export function disposeCopy(food: THREE.Object3D) {
  food.traverse((o) => { if (o instanceof THREE.Mesh) (o.material as THREE.Material).dispose() })
}
