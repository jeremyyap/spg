import * as THREE from 'three'
import { smooth } from '../../shared/maths'
import { paint } from '../../tv/stage'
import { ball, limb, mat, put, stick, V } from './kit'
import type { Landmark } from './landmarks'
import { add, bar, carve, egg, sculpt, type Shape, twice } from './sculpt'

/** Where the water leaves the mouth. The friend's mouth is lined up with the end of it. */
const JET = { x: -0.17, y: 0.735, step: 0.0705, fall: 3.1 }

/**
 * The statue is measured from a photo of its left side, in pixels: x to the right and y
 * down. This turns them into the landmark's own size, with the mouth at `JET`.
 */
const PX = 0.00059
const at = (x: number, y: number, z = 0) => V(JET.x + (x - 240) * PX, JET.y + (390 - y) * PX, z)
const spot = (x: number, y: number, z = 0) => at(x, y, z).toArray()

/** Somewhere between the values of a list of [where, value, value...], which goes up. */
function between(list: number[][], where: number): number[] {
  let i = list.findIndex((row) => row[0] >= where)
  if (i < 0) i = list.length - 1
  if (i === 0) return list[0].slice(1)
  const [a, b] = [list[i - 1], list[i]]
  const t = Math.min(1, (where - a[0]) / (b[0] - a[0]))
  return a.slice(1).map((v, k) => v + (b[k + 1] - v) * t)
}

/** The face, without the mane. */
function head(): Shape {
  const lump = (x: number, y: number, z: number, rx: number, ry: number, rz: number) => egg(...spot(x, y, z), rx * PX, ry * PX, rz)
  let s = lump(480, 262, 0, 205, 195, 0.122)
  const join = (b: Shape, soft: number) => { s = add(s, b, soft) }
  // A long broad nose, and the big square muzzle under it.
  join(twice(bar(spot(360, 178, 0.014), spot(192, 218, 0.014), 0.034, 0.026)), 0.032)
  join(twice(bar(spot(390, 272, 0.03), spot(218, 278, 0.026), 0.055, 0.049)), 0.03)
  join(lump(160, 236, 0, 32, 38, 0.038), 0.012)
  join(twice(lump(430, 330, 0.07, 110, 125, 0.05)), 0.05)
  // The jaw hangs open.
  join(twice(bar(spot(420, 430, 0.03), spot(256, 482, 0.016), 0.052, 0.034)), 0.03)
  s = carve(s, lump(232, 392, 0, 136, 46, 0.066), 0.012)
  // Eyes that lie deep, under brows that run up towards the ears.
  s = carve(s, twice(lump(338, 200, 0.095, 62, 30, 0.036)), 0.03)
  join(twice(bar(spot(300, 158, 0.05), spot(412, 172, 0.094), 0.015, 0.013)), 0.025)
  // Small pointed ears, open to the front.
  join(twice(bar(spot(474, 158, 0.096), spot(492, 78, 0.118), 0.035, 0.007)), 0.012)
  s = carve(s, twice(bar(spot(440, 160, 0.124), spot(478, 100, 0.132), 0.02, 0.005)), 0.006)
  return s
}

/** How far to the side the skin is here. */
function reach(s: Shape, p: THREE.Vector3) {
  let z = 0.16
  while (z > 0 && s(p.x, p.y, z) > 0) z -= 0.001
  return z
}

/** It faces left, stands at 0 and is about 1 high. The water falls into the bay, unless someone is in front of it. */
export function merlion(): Landmark {
  const group = new THREE.Group()
  const stone = mat(0xe9e5da)
  const shade = mat(0xbdb7a8)
  const dark = mat(0x3d3833)

  const face = head()
  put(group, sculpt(face, at(95, 560, -0.15), at(720, 45, 0.15), 0.0072), stone, V(0, 0))
  group.add(ball(0.05, at(285, 392), dark, [1.05, 0.62, 0.95]))
  for (const side of [-1, 1]) {
    const on = (x: number, y: number, out = 0) => {
      const p = at(x, y)
      return p.setZ(side * (reach(face, p) + out))
    }
    group.add(ball(0.0225, on(342, 198, -0.011), stone, [1.15, 0.85, 1]), ball(0.0115, on(334, 198, 0.007), dark, [1, 1, 0.8]))
    // Whiskers, the nostrils, and the teeth at the corners.
    for (const [x, y, x2, y2] of [[248, 240, 306, 246], [245, 256, 308, 266], [246, 272, 306, 286], [252, 288, 302, 304]]) group.add(stick(on(x, y), on(x2, y2), 0.0022, shade, 6))
    // The nostrils are at the very front.
    const nose = at(100, 254, side * 0.021)
    while (face(nose.x, nose.y, nose.z) > 0) nose.x += 0.001
    group.add(ball(0.0105, nose, dark, [0.25, 0.8, 1.05]))
    for (const [x, y, long, up] of [[258, 362, 0.036, false], [212, 366, 0.02, false], [264, 424, 0.028, true]] as const)
      put(group, new THREE.ConeGeometry(0.0085, long, 8), stone, at(x, y, side * (up ? 0.032 : 0.044)), [up ? 0 : Math.PI, 0, 0])
  }

  mane(group, stone)
  body(group, stone, shade)
  tail(group, stone)
  waves(group)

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
  const path = [V(-0.13, 0.733), ...Array.from({ length: 8 }, (_, i) => V(JET.x - i * JET.step, JET.y - JET.fall * (i * JET.step) ** 2))]
  group.add(limb(path, path.map((_, i) => 0.017 + i * 0.0038), new THREE.MeshPhongMaterial({ map: flow, shininess: 90, transparent: true, opacity: 0.92 }), 44, 12))
  return { group, box: { x: -0.02, y: 0.45, w: 0.56, h: 0.99 }, update: (t) => { flow.offset.x = -t * 1.6 } }
}

/** What the mane looks like from above, at each height: its front, its back, and half its width. */
const MANE = [
  [60, 530, 570, 0.01], [68, 470, 625, 0.05], [90, 455, 660, 0.083], [130, 468, 692, 0.107], [190, 495, 716, 0.127], [260, 505, 730, 0.138], [340, 480, 742, 0.145],
  [420, 430, 750, 0.149], [500, 330, 758, 0.15], [570, 252, 765, 0.15], [650, 238, 772, 0.15], [760, 250, 785, 0.15], [860, 266, 800, 0.151], [960, 276, 818, 0.152],
]

/** Long hair that hangs like heavy cloth, in folds, and is cut off straight at the ends. */
function mane(group: THREE.Group, stone: THREE.Material) {
  const FOLD = 24
  const point = (deg: number, y: number, out: number) => {
    const [front, back, wide] = between(MANE, y)
    const a = (deg * Math.PI) / 180
    // Every fold rises slowly and drops at once. There are none at the very top.
    const t = (((deg + 360) / FOLD) % 1 + 1) % 1
    const rise = t < 0.82 ? smooth(t / 0.82) : 1 - smooth((t - 0.82) / 0.18)
    const r = 1 + (rise - 0.6) * 0.075 * smooth(Math.min(1, (y - 60) / 260))
    const middle = (front + back) / 2
    const p = at(middle - Math.cos(a) * ((back - front) / 2) * r, y, Math.sin(a) * wide * r)
    return p.add(V(-Math.cos(a) * out, 0, Math.sin(a) * out))
  }
  /** From one angle to another, 0 at the chest and 180 at the back, and down to a line that may slope. */
  const sheet = (from: number, to: number, top: number, bottom: (part: number) => number, out: number) => {
    const cols = Math.round((to - from) / 4)
    const rows = 26
    const grid: THREE.Vector3[] = []
    // Down the outside, and up again on the inside.
    for (let j = 0; j <= rows * 2 + 1; j++) for (let i = 0; i <= cols; i++) {
      const inside = j > rows
      const part = Math.min(1, (inside ? rows * 2 + 1 - j : j) / rows)
      const deg = from + ((to - from) * i) / cols
      grid.push(point(deg, top + (bottom(i / cols) - top) * part, out - (inside ? 0.022 : 0)))
    }
    const index: number[] = []
    const w = cols + 1
    for (let j = 0; j < rows * 2 + 1; j++) for (let i = 0; i < cols; i++) index.push(j * w + i, (j + 1) * w + i, j * w + i + 1, j * w + i + 1, (j + 1) * w + i, (j + 1) * w + i + 1)
    // The two sides.
    for (let j = 0; j < rows; j++) for (const [i, turn] of [[0, false], [cols, true]] as const) {
      const [a, b, c, d] = [j * w + i, (j + 1) * w + i, (rows * 2 + 1 - j) * w + i, (rows * 2 - j) * w + i]
      index.push(...(turn ? [a, b, c, b, d, c] : [a, c, b, b, c, d]))
    }
    const g = new THREE.BufferGeometry().setFromPoints(grid)
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(grid.length * 2), 2))
    g.setIndex(index)
    // Sharp where it is cut off, and soft everywhere else.
    put(group, crisp(g), stone, V(0, 0))
  }
  const line = (a: number, b: number, dip = 0) => (part: number) => a + (b - a) * part + Math.sin(part * Math.PI) * dip
  sheet(-78, 78, 60, (part) => 818 + Math.sin(part * Math.PI) * 85, 0.004)
  for (const side of [1, -1]) {
    const turn = (from: number, to: number) => (side > 0 ? [from, to] : [-to, -from]) as [number, number]
    const flip = (f: (part: number) => number) => (side > 0 ? f : (part: number) => f(1 - part))
    sheet(...turn(77, 109), 60, flip(line(722, 712, -28)), 0)
    sheet(...turn(108, 180), 60, flip(line(862, 945)), 0.004)
    sheet(...turn(126, 180), 60, flip(line(672, 700)), 0.013)
    sheet(...turn(144, 180), 60, flip(line(470, 485)), 0.021)
  }
}

/** Smooth, but with an edge wherever it turns by more than this. */
function crisp(g: THREE.BufferGeometry, most = 0.75) {
  const flat = g.toNonIndexed()
  const from = g.index!
  const p = flat.attributes.position
  const [a, b, c] = [V(0, 0), V(0, 0), V(0, 0)]
  const faces: THREE.Vector3[] = []
  const around = new Map<number, number[]>()
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i)
    b.fromBufferAttribute(p, i + 1).sub(a)
    c.fromBufferAttribute(p, i + 2).sub(a)
    faces.push(b.clone().cross(c))
    for (let k = 0; k < 3; k++) around.set(from.getX(i + k), [...(around.get(from.getX(i + k)) ?? []), i / 3])
  }
  const units = faces.map((f) => f.clone().normalize())
  const normals = new Float32Array(p.count * 3)
  for (let i = 0; i < p.count; i++) {
    const mine = units[Math.floor(i / 3)]
    const n = V(0, 0)
    for (const f of around.get(from.getX(i))!) if (units[f].dot(mine) > Math.cos(most)) n.add(faces[f])
    n.normalize().toArray(normals, i * 3)
  }
  flat.setAttribute('normal', new THREE.BufferAttribute(normals, 3))
  return flat
}

/** Down the back, round at the bottom, and up again in front, with half its height as seen from the side. */
const BODY = [
  [610, 640, 145], [605, 800, 146], [600, 950, 146], [608, 1100, 144], [606, 1230, 136], [560, 1345, 122], [462, 1400, 100], [350, 1370, 86], [298, 1270, 74], [292, 1170, 64], [296, 1090, 56],
]

/** The fish: a coat of ribbed scales that lie over each other, tips towards the tail. */
function body(group: THREE.Group, stone: THREE.Material, shade: THREE.Material) {
  const spine = new THREE.CatmullRomCurve3(BODY.map(([x, y]) => at(x, y)))
  const thick = (t: number) => between(BODY.map(([, , r], i) => [i / (BODY.length - 1), r * PX]), t)[0]
  // Wider than it is deep.
  const WIDE = 1.16
  const core = limb(spine.points, BODY.map(([, , r]) => r * PX - 0.004), shade, 40, 20)
  core.scale.z = WIDE
  group.add(core)

  const rows = 25
  for (let row = 2; row < rows; row++) {
    const u = row / rows
    const t = spine.getUtoTmapping(u, 0)
    const middle = spine.getPoint(t)
    const ahead = spine.getTangent(t)
    const right = V(-ahead.y, ahead.x)
    const r = thick(t)
    const n = Math.max(9, Math.round((r * Math.PI * 2) / 0.064))
    const size = ((r * Math.PI * 2) / n) * 0.6
    for (let i = 0; i < n; i++) {
      const a = ((i + (row % 2) / 2) / n) * Math.PI * 2
      const out = right.clone().multiplyScalar(Math.cos(a)).add(V(0, 0, Math.sin(a)))
      // Nobody gets to see the back of it.
      if (out.z < -0.75) continue
      const turn = new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(ahead, out), ahead, out)
      for (const [part, material] of [[FAN.top, stone], [FAN.rim, shade]] as const)
        put(group, part, material, middle.clone().addScaledVector(out, r - 0.004).multiply(V(1, 1, WIDE)), [0, 0, 0], [size, 0.046, 0.0155]).quaternion.setFromRotationMatrix(turn)
    }
  }
}

/** One scale: a shell with ribs, from its root at 0 to an edge that stands off the body. */
const FAN = (() => {
  const ribs = 6
  const [top, rim]: number[][] = [[], []]
  const edge = Array.from({ length: ribs * 2 + 1 }, (_, i) => {
    const a = (i / (ribs * 2) - 0.5) * 2.9
    const k = i % 2 ? 1 : 0.94
    return [Math.sin(a) * k, Math.cos(a) * k - 0.1, (i % 2 ? 0.7 : 0.56) * (0.6 + 0.4 * Math.cos(a))]
  })
  for (let i = 0; i < edge.length - 1; i++) {
    const [a, b] = [edge[i], edge[i + 1]]
    const [c, d] = [a, b].map(([x, y]) => [x * 0.95, y * 0.95, -0.1])
    top.push(0, -0.45, 0.1, ...b, ...a)
    rim.push(...a, ...b, ...d, ...a, ...d, ...c)
  }
  const [face, side] = [top, rim].map((p) => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((p.length / 3) * 2), 2))
    g.computeVertexNormals()
    return g
  })
  return { top: face, rim: side }
})()

/** The tail ends up in front of the chest: one broad blade, two at its sides, and a fan that curls back to the body. */
function tail(group: THREE.Group, stone: THREE.Material) {
  /** `points` are x, y and half the thickness, in pixels. */
  const petal = (points: number[][], z: number, wide: number) => {
    const m = limb(points.map(([x, y]) => at(x, y)), points.map(([, , r]) => r * PX), stone, 22, 14)
    m.scale.z = wide
    m.position.z = z
    group.add(m)
  }
  petal([[300, 1130, 56], [274, 1000, 50], [250, 870, 46], [196, 750, 40], [146, 690, 26]], 0, 1.8)
  petal([[330, 1150, 60], [345, 1020, 86], [370, 860, 95]], 0, 1.35)
  for (const side of [1, -1]) {
    petal([[300, 1110, 34], [288, 960, 44], [268, 800, 38], [222, 706, 26]], side * 0.05, 1)
    petal([[326, 1130, 14], [342, 1010, 46], [360, 880, 56]], side * 0.07, 0.6)
    petal([[338, 1140, 12], [392, 1030, 46], [432, 950, 48], [440, 915, 34]], side * 0.076, 0.6)
    petal([[348, 1146, 12], [428, 1074, 42], [494, 1040, 50], [520, 1034, 38]], side * 0.082, 0.6)
    petal([[352, 1155, 12], [446, 1128, 40], [514, 1142, 48], [532, 1156, 36]], side * 0.086, 0.6)
    petal([[360, 1170, 10], [440, 1180, 32], [490, 1226, 40], [482, 1290, 22]], side * 0.08, 0.7)
    petal([[372, 1178, 10], [420, 1215, 24], [436, 1280, 32], [396, 1326, 20]], side * 0.066, 1)
  }
}

/** A mound of water in stripes of blue and cream tiles. */
function waves(group: THREE.Group) {
  const TOP = [[-60, 1520], [60, 1462], [170, 1446], [320, 1466], [470, 1500], [640, 1498], [780, 1452], [890, 1446], [1000, 1496], [1100, 1580]]
  const colours = [0x2388b8, 0xdcd5c1, 0x1b7fb4, 0xdcd5c1, 0x2a92bd, 0x5450ae, 0x1b7fb4, 0x3f45a0]
  const crest = new THREE.SplineCurve(TOP.map(([x, y]) => new THREE.Vector2(x, y)))
  const round = 72
  const point = (i: number, s: number) => {
    const a = (i / round) * Math.PI * 2
    const x = 520 + Math.cos(a) * (430 + 110 * s)
    const top = crest.getPoint((Math.cos(a) + 1) / 2).y
    // The stripes run higher and lower too, less so towards the foot.
    const y = top + (1700 - top) * s
    return at(x, y, Math.sin(a) * (0.17 + 0.075 * s))
  }
  const band = (rows: THREE.Vector3[][], colour: number) => {
    const p: THREE.Vector3[] = []
    for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < rows[0].length - 1; i++) {
      const [a, b, c, d] = [rows[j][i], rows[j][i + 1], rows[j + 1][i], rows[j + 1][i + 1]]
      p.push(a, b, c, b, d, c)
    }
    const g = new THREE.BufferGeometry().setFromPoints(p)
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(p.length * 2), 2))
    g.computeVertexNormals()
    put(group, g, mat(colour), V(0, 0))
  }
  const ring = (s: number) => Array.from({ length: round + 1 }, (_, i) => point(i, s))
  colours.forEach((colour, k) => band([ring(k / 8), ring((k + 1) / 8)], colour))
  // The top, from the back to the front.
  const half = Array.from({ length: round / 2 + 1 }, (_, i) => i)
  band([half.map((i) => point(-i, 0)), half.map((i) => point(i, 0))], 0x4d5bb0)
  put(group, new THREE.CylinderGeometry(0.35, 0.36, 0.035, 48), mat(0x6f7480), at(520, 1722), [0, 0, 0], [1, 1, 0.74])
}
