import * as THREE from 'three'

/** How far a point is from a shape, in metres. Below 0 is inside. */
export type Shape = (x: number, y: number, z: number) => number

/** An egg: its middle, and half its size each way. */
export const egg = (cx: number, cy: number, cz: number, rx: number, ry: number, rz: number): Shape => {
  const least = Math.min(rx, ry, rz)
  return (x, y, z) => (Math.hypot((x - cx) / rx, (y - cy) / ry, (z - cz) / rz) - 1) * least
}

/** A round bar that may be thicker at one end. */
export const bar = (a: [number, number, number], b: [number, number, number], ra: number, rb = ra): Shape => {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]
  const long = d[0] ** 2 + d[1] ** 2 + d[2] ** 2
  return (x, y, z) => {
    const t = Math.max(0, Math.min(1, ((x - a[0]) * d[0] + (y - a[1]) * d[1] + (z - a[2]) * d[2]) / long))
    return Math.hypot(x - a[0] - d[0] * t, y - a[1] - d[1] * t, z - a[2] - d[2] * t) - (ra + (rb - ra) * t)
  }
}

/** The same on both sides of z = 0. */
export const twice = (s: Shape): Shape => (x, y, z) => s(x, y, Math.abs(z))

/** Melts a shape into another, like clay. `soft` is how far the seam reaches. */
export const add = (a: Shape, b: Shape, soft: number): Shape => (x, y, z) => {
  const [p, q] = [a(x, y, z), b(x, y, z)]
  const h = Math.max(0, soft - Math.abs(p - q)) / soft
  return Math.min(p, q) - (h * h * soft) / 4
}

/** Carves a shape out of another. */
export const carve = (a: Shape, b: Shape, soft: number): Shape => {
  const gone = add((x, y, z) => -a(x, y, z), b, soft)
  return (x, y, z) => -gone(x, y, z)
}

/** The skin of a shape as a mesh, by the method called surface nets. `step` is how fine it is, and the shape has to fit inside the box. */
export function sculpt(shape: Shape, from: THREE.Vector3, to: THREE.Vector3, step: number): THREE.BufferGeometry {
  const [nx, ny, nz] = [to.x - from.x, to.y - from.y, to.z - from.z].map((d) => Math.ceil(d / step) + 1)
  const value = new Float32Array(nx * ny * nz)
  const at = (i: number, j: number, k: number) => i + nx * (j + ny * k)
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) value[at(i, j, k)] = shape(from.x + i * step, from.y + j * step, from.z + k * step)

  // One point in every small cube that the skin goes through, at the middle of where it does.
  const points: number[] = []
  const point = new Int32Array(value.length).fill(-1)
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let [x, y, z, n] = [0, 0, 0, 0]
    for (const [a, b] of EDGES) {
      const [p, q] = [value[at(i + (a & 1), j + ((a >> 1) & 1), k + (a >> 2))], value[at(i + (b & 1), j + ((b >> 1) & 1), k + (b >> 2))]]
      if (p < 0 === q < 0) continue
      const t = p / (p - q)
      x += (a & 1) + ((b & 1) - (a & 1)) * t
      y += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t
      z += (a >> 2) + ((b >> 2) - (a >> 2)) * t
      n++
    }
    if (!n) continue
    point[at(i, j, k)] = points.length / 3
    points.push(from.x + (i + x / n) * step, from.y + (j + y / n) * step, from.z + (k + z / n) * step)
  }

  const index: number[] = []
  const face = (a: number, b: number, c: number, d: number, flip: boolean) => {
    if (flip) index.push(a, c, b, a, d, c)
    else index.push(a, b, c, a, c, d)
  }
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const inside = value[at(i, j, k)] < 0
    if (inside !== value[at(i + 1, j, k)] < 0) face(point[at(i, j - 1, k - 1)], point[at(i, j, k - 1)], point[at(i, j, k)], point[at(i, j - 1, k)], !inside)
    if (inside !== value[at(i, j + 1, k)] < 0) face(point[at(i - 1, j, k - 1)], point[at(i - 1, j, k)], point[at(i, j, k)], point[at(i, j, k - 1)], !inside)
    if (inside !== value[at(i, j, k + 1)] < 0) face(point[at(i - 1, j - 1, k)], point[at(i, j - 1, k)], point[at(i, j, k)], point[at(i - 1, j, k)], !inside)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(points, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((points.length / 3) * 2), 2))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}
/** The edges of a cube, between corners that count in ones for x, twos for y and fours for z. */
const EDGES = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]]
