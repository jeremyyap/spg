import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

/** What the models are made of. */
export const V = (x: number, y: number, z = 0) => new THREE.Vector3(x, y, z)
export const mat = (color: THREE.ColorRepresentation) => new THREE.MeshPhongMaterial({ color, shininess: 30, specular: 0x333333 })

/** Puts one shape somewhere, turned by these angles. */
export function put(into: THREE.Group, geometry: THREE.BufferGeometry, material: THREE.Material, at: THREE.Vector3, turn: [number, number, number] = [0, 0, 0], size: [number, number, number] = [1, 1, 1]) {
  const m = new THREE.Mesh(geometry, material)
  m.position.copy(at)
  m.rotation.set(...turn)
  m.scale.set(...size)
  into.add(m)
  return m
}

/** A straight stick between two points. */
export function stick(a: THREE.Vector3, b: THREE.Vector3, r: number, material: THREE.Material, round = 8) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, a.distanceTo(b), round), material)
  m.position.copy(a).lerp(b, 0.5)
  m.quaternion.setFromUnitVectors(V(0, 1), b.clone().sub(a).normalize())
  return m
}

/** Small things need fewer corners to look round. */
const sides = (r: number) => (r > 0.09 ? 18 : r > 0.035 ? 12 : r > 0.015 ? 8 : 6)

/** A tube that gets thicker and thinner along a smooth line. */
export function limb(points: THREE.Vector3[], radii: number[], material: THREE.Material, steps = 28, round = sides(Math.max(...radii))) {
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

export function ball(r: number, at: THREE.Vector3, material: THREE.Material, [x, y, z] = [1, 1, 1]) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, sides(r) * 1.5, sides(r)), material)
  m.position.copy(at)
  m.scale.set(x, y, z)
  return m
}

/**
 * The same thing in as few pieces as possible, because the TV draws eight of these
 * scenes at once. Plain colours all become one mesh. Pictures, and the materials in
 * `keep`, stay what they are.
 */
export function bake(group: THREE.Object3D, keep: THREE.Material[] = []): THREE.Group {
  const out = new THREE.Group()
  const piles = new Map<THREE.Material | null, THREE.BufferGeometry[]>()
  group.updateMatrixWorld(true)
  const back = group.matrixWorld.clone().invert()
  group.traverse((o) => {
    const m = o as THREE.Mesh
    if (!m.isMesh) return
    const material = m.material as THREE.MeshPhongMaterial
    const at = back.clone().multiply(m.matrixWorld)
    if ((m as THREE.InstancedMesh).isInstancedMesh) {
      const copy = m.clone()
      at.decompose(copy.position, copy.quaternion, copy.scale)
      return void out.add(copy)
    }
    const plain = !material.map && !material.transparent && !keep.includes(material)
    const g = (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()).applyMatrix4(at)
    if (plain) {
      g.deleteAttribute('uv')
      const { r, g: green, b } = material.color
      const n = g.attributes.position.count
      const colors = new Float32Array(n * 3)
      for (let i = 0; i < n; i++) colors.set([r, green, b], i * 3)
      g.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    }
    const key = plain ? null : material
    piles.set(key, [...(piles.get(key) ?? []), g])
  })
  for (const [material, list] of piles)
    out.add(new THREE.Mesh(mergeGeometries(list), material ?? new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 30, specular: 0x333333 })))
  return out
}
