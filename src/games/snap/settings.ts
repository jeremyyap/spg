import * as THREE from 'three'
import { mat, put, stick, V } from './kit'
import type { Setting } from './shots'

/** Bright all the way up, and paler near the horizon. */
export function sky(top = '#3f9fe0', low = '#e4f4fb') {
  const g = new THREE.SphereGeometry(400, 32, 24)
  const [a, b, c] = [new THREE.Color(low), new THREE.Color(top), new THREE.Color()]
  const colors: number[] = []
  for (let i = 0; i < g.attributes.position.count; i++) {
    c.lerpColors(a, b, Math.max(0, Math.min(1, g.attributes.position.getY(i) / 230)))
    colors.push(c.r, c.g, c.b)
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide }))
}

const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d)
const flat = (w: number, d: number) => new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2)

function floor(g: THREE.Group, color: number, line: number) {
  put(g, box(60, 0.5, 12), mat(color), V(0, -0.25, 1.5))
  for (let i = -12; i <= 12; i++) put(g, box(0.03, 0.01, 12), mat(line), V(i * 1.2, 0.002, 1.5))
  for (const z of [-3.2, -1.6, 0]) put(g, box(60, 0.01, 0.03), mat(line), V(0, 0.002, z))
}

function palm(g: THREE.Group, x: number, z: number, h: number) {
  put(g, new THREE.CylinderGeometry(0.09, 0.17, h, 8), mat(0x8c6b48), V(x, h / 2 - 0.5, z))
  for (let i = 0; i < 9; i++) {
    const o = put(g, new THREE.ConeGeometry(0.28, 2.3, 4).translate(0, 1.1, 0), mat(i % 2 ? 0x3f9b46 : 0x2f8240), V(x, h - 0.5, z), [0, (i / 9) * Math.PI * 2, 0], [1, 1, 0.3])
    o.rotateX(1.75 + (i % 3) * 0.18)
  }
}

function tree(g: THREE.Group, x: number, z: number, h: number) {
  put(g, new THREE.CylinderGeometry(0.13, 0.22, h, 8), mat(0x7d5b3d), V(x, h / 2, z))
  for (let i = 0; i < 6; i++) put(g, new THREE.SphereGeometry(1, 12, 9), mat([0x4c9a4f, 0x3d8544, 0x5fae58][i % 3]), V(x + Math.cos(i * 2.1) * h * 0.28, h + Math.sin(i * 1.3) * 0.3, z + Math.sin(i * 2.1) * h * 0.28), [0, 0, 0], [h * 0.34, h * 0.2, h * 0.34])
}

function city(g: THREE.Group) {
  const tones = [0xb9cfdc, 0xa9c3d3, 0xc8d9e2, 0x9db9cb]
  for (let i = 0; i < 46; i++) {
    const a = (i / 45 - 0.5) * 2.6
    const r = 150 + ((i * 37) % 40)
    const h = 14 + ((i * 53) % 34)
    const w = 6 + ((i * 29) % 7)
    put(g, box(w, h, w), mat(tones[i % 4]), V(Math.sin(a) * r, h / 2 - 0.5, -Math.cos(a) * r), [0, -a + 0.3, 0])
  }
}

function water(g: THREE.Group) {
  put(g, flat(900, 900), mat(0x3f8fb0), V(0, -0.5))
  floor(g, 0xd9c9ae, 0xb7a488)
  for (let i = -10; i <= 10; i++) {
    put(g, new THREE.CylinderGeometry(0.05, 0.06, 0.5, 14), mat(0x3d4450), V(i * 1.3 + 0.6, 0.25, -4.1))
    put(g, new THREE.SphereGeometry(0.065, 14, 10), mat(0x3d4450), V(i * 1.3 + 0.6, 0.52, -4.1))
    put(g, new THREE.TorusGeometry(0.72, 0.013, 6, 20, 2.26), mat(0x59616e), V(i * 1.3 + 1.25, 0.73, -4.1), [0, 0, Math.PI + 0.44], [1, 0.5, 1])
  }
  for (const [x, z, c] of [[-14, -32, 0xd7232b], [22, -36, 0xf5b21e]]) {
    put(g, box(4.5, 0.9, 1.5), mat(0x8a5230), V(x, -0.1, z))
    put(g, box(2.9, 0.9, 1.3), mat(c), V(x + 0.3, 0.8, z))
  }
}

const PALMS = [[-9.5, -18, 4.6], [-6.6, -20, 5.3], [10.5, -19, 5], [13.5, -21, 4.3], [-15, -24, 5.5], [18, -26, 5.8]]

/** Things at every distance, because they slide past each other when the camera moves. That is what makes it a photo and not a sticker. Whatever is tall stays out of the way of the perfect shot. */
const BUILD: Record<Setting, (g: THREE.Group) => void> = {
  bay(g) {
    water(g)
    for (const [x, z, h] of PALMS) {
      palm(g, x, z, h)
      put(g, new THREE.CylinderGeometry(1.4, 1.7, 0.5, 20), mat(0x6fae55), V(x, -0.4, z))
    }
    city(g)
    put(g, box(420, 3, 6), mat(0x86b57f), V(0, 0.6, -140))
  },
  hills(g) {
    water(g)
    for (const [x, z, h] of PALMS) {
      palm(g, x, z, h)
      put(g, new THREE.CylinderGeometry(1.4, 1.7, 0.5, 20), mat(0xe6d3a3), V(x, -0.4, z))
    }
    for (const [x, z, w, h, c] of [[-60, -130, 60, 20, 0x6fa36b], [30, -150, 75, 24, 0x7fae78], [95, -120, 45, 16, 0x5f9a5f], [-120, -120, 50, 22, 0x7fae78]])
      put(g, new THREE.SphereGeometry(1, 28, 14), mat(c), V(x, -1, z), [0, 0, 0], [w, h, 25])
    // Ships in the strait.
    for (const x of [-34, 12, 48]) {
      put(g, box(12, 1.6, 3), mat(0x9b3b3b), V(x, 0.2, -85))
      for (let i = 0; i < 4; i++) put(g, box(1.8, 1.7, 2.4), mat([0x2c5fd1, 0xf5b21e, 0x74b33f, 0xe07ab0][i]), V(x - 3.6 + i * 2, 1.8, -85))
    }
  },
  garden(g) {
    put(g, flat(900, 900), mat(0x86bf6b), V(0, -0.02))
    floor(g, 0xdccfb8, 0xbfae92)
    for (const [x, z, h] of [[-7, -13, 3], [-10, -18, 3.6], [8.5, -15, 3.2], [12, -20, 4], [-17, -26, 4.4], [19, -28, 4.6], [-26, -40, 5], [29, -42, 5]]) tree(g, x, z, h)
    for (let i = 0; i < 26; i++) put(g, new THREE.SphereGeometry(0.42, 12, 9), mat([0x5fae58, 0x4c9a4f, 0xe07ab0, 0x74b33f][i % 4]), V(-8 + i * 0.64, 0.12, -5 - (i % 2) * 0.3), [0, 0, 0], [1, 0.75, 1])
    for (let i = 0; i < 40; i++) {
      const a = (i / 39 - 0.5) * 2.7
      put(g, new THREE.SphereGeometry(1, 12, 9), mat([0x6fa868, 0x5f9a5c, 0x7fb574][i % 3]), V(Math.sin(a) * 110, 1, -Math.cos(a) * 110), [0, 0, 0], [9, 5 + (i % 4), 6])
    }
    city(g)
  },
  airport(g) {
    put(g, flat(900, 900), mat(0x9fb88a), V(0, -0.04))
    put(g, flat(300, 70), mat(0x8b9198), V(0, -0.02, -36))
    floor(g, 0xc9ccd0, 0xaeb3b8)
    for (let i = -12; i <= 12; i++) put(g, box(3, 0.02, 0.3), mat(0xf5d142), V(i * 6, 0, -22))
    for (let i = -14; i <= 14; i++) if (i % 2) put(g, box(0.06, 1, 0.06), mat(0x6b7279), V(i * 0.9, 0.5, -4.5))
    for (const y of [0.4, 0.95]) put(g, box(30, 0.05, 0.04), mat(0x6b7279), V(0, y, -4.5))
    const plane = (x: number, z: number, k: number, c: number, turn: number) => {
      const p = new THREE.Group()
      const white = mat(0xf7f8f8)
      put(p, new THREE.CapsuleGeometry(0.5, 7, 8, 18), white, V(0, 1.1), [0, 0, Math.PI / 2])
      put(p, box(1.5, 0.1, 8.5), white, V(-0.2, 0.9))
      put(p, box(1, 1.7, 0.1), mat(c), V(-3.6, 2.2), [0, 0, 0.35])
      put(p, box(0.7, 0.08, 3), white, V(-3.8, 1.4))
      for (const s of [-1.7, 1.7]) put(p, new THREE.CylinderGeometry(0.27, 0.24, 0.9, 14), mat(c), V(0.4, 0.55, s), [0, 0, Math.PI / 2])
      p.position.set(x, 0, z)
      p.rotation.y = turn
      p.scale.setScalar(k)
      g.add(p)
    }
    plane(-14, -30, 1.2, 0x2c5fd1, 0.5)
    plane(17, -34, 1.3, 0xd7232b, 2.7)
    plane(-32, -56, 1.4, 0xf5b21e, -0.3)
    for (let i = 0; i < 9; i++) put(g, box(26, 7 + (i % 3) * 2, 8), mat([0xc4d2da, 0xb2c4ce, 0xd2dde2][i % 3]), V(-112 + i * 28, 3, -115))
    put(g, box(420, 5, 6), mat(0x86b57f), V(0, 1, -140))
  },
  estate(g) {
    put(g, flat(900, 900), mat(0x8fc06f), V(0, -0.02))
    floor(g, 0xc98d6b, 0xb27757)
    for (const [x, z, h] of [[-8, -14, 2.8], [9.5, -16, 3.2], [-14, -22, 3.6], [16, -25, 4], [-24, -34, 4.4], [27, -38, 4.4]]) tree(g, x, z, h)
    // Blocks of flats, with their corridors, and their numbers' colours.
    const block = (x: number, z: number, w: number, floors: number, c: number, turn: number) => {
      const b = new THREE.Group()
      const h = floors * 2.7
      put(b, box(w, h, 9), mat(0xf4efe4), V(0, h / 2))
      put(b, box(w * 0.13, h + 1.5, 9.4), mat(c), V(-w * 0.4, h / 2 + 0.7))
      put(b, box(w * 0.13, h + 1.5, 9.4), mat(c), V(w * 0.4, h / 2 + 0.7))
      for (let f = 0; f < floors; f++) {
        put(b, box(w * 0.66, 1.1, 0.3), mat(0x8fa3ad), V(0, f * 2.7 + 1.9, 4.55))
        if (f % 3 === 1) for (let k = 0; k < 4; k++) put(b, box(0.9, 0.7, 0.2), mat([0xd7232b, 0xf5b21e, 0x56b9e8, 0xffffff][(k + f) % 4]), V(-w * 0.24 + k * w * 0.15, f * 2.7 + 1.2, 4.9))
      }
      b.position.set(x, 0, z)
      b.rotation.y = turn
      g.add(b)
    }
    block(-42, -105, 40, 12, 0xe07a4a, 0.25)
    block(6, -125, 46, 14, 0x3f9b86, 0)
    block(55, -105, 40, 11, 0xf0b429, -0.3)
    block(-95, -115, 40, 13, 0x5b8fd0, 0.6)
    block(105, -110, 40, 13, 0xe07ab0, -0.6)
  },
  jewel(g) {
    put(g, flat(400, 400), mat(0xb9c7b4), V(0, -0.02))
    floor(g, 0xe9e4d8, 0xcfc8b8)
    for (let i = -14; i <= 14; i++) if (i % 2) g.add(stick(V(i * 0.8, 0, -4.4), V(i * 0.8, 0.95, -4.4), 0.025, mat(0xb8bfc2)))
    put(g, box(30, 0.06, 0.06), mat(0xb8bfc2), V(0, 0.95, -4.4))
    // A valley of plants, in steps up to the glass.
    for (let row = 0; row < 6; row++) for (let i = 0; i < 46; i++) {
      const a = (i / 45 - 0.5) * 3
      const r = 62 + row * 9
      const o = put(g, new THREE.SphereGeometry(1, 9, 7), mat([0x3f8f48, 0x5fae58, 0x2f7a40, 0x74b33f, 0x4c9a4f][(i * 3 + row) % 5]), V(Math.sin(a) * r, row * 4.4 + 0.5, -Math.cos(a) * r))
      o.scale.set(5.2, 3 + ((i + row) % 3) * 0.7, 4)
    }
    for (const [x, z, h] of [[-8, -15, 5], [9.5, -17, 5.4], [-14, -24, 6], [16, -26, 6.4]]) palm(g, x, z, h)
    // The steel net of the roof.
    const steel = mat(0xf4f8f8)
    const at = (a: number, up: number) => V(Math.sin(a) * Math.cos(up) * 150, 18 + Math.sin(up) * 95, -Math.cos(a) * Math.cos(up) * 150)
    for (let i = 0; i < 28; i++) for (let k = 0; k < 6; k++) {
      const a = (i / 27 - 0.5) * 3
      const s = 3 / 27 / 2
      const [u, v] = [k * 0.19, (k + 1) * 0.19]
      const shift = (k % 2) * s
      g.add(stick(at(a + shift, u), at(a + shift + s, v), 0.45, steel, 5), stick(at(a + shift, u), at(a + shift - s, v), 0.45, steel, 5))
    }
  },
}

export function setting(name: Setting) {
  const g = new THREE.Group()
  BUILD[name](g)
  return g
}
