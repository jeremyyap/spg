import * as THREE from 'three'

const PUFFS = 40
/** The smoke hides the whole plate from here until it starts to clear. */
export const COVERED_SECONDS = 0.55
const CLEARING_SECONDS = 0.6
const SMOKE_SECONDS = 2.2

const rand = (a: number, b: number) => a + Math.random() * (b - a)
const clamp = (x: number) => Math.max(0, Math.min(1, x))
const easeOut = (t: number) => 1 - (1 - t) ** 3

interface Puff {
  x: number
  z: number
  /** From 0 in the middle to 1 at the edge. */
  r: number
  height: number
  size: number
  delay: number
  spin: number
  turn: number
  rise: number
}

/** A round, ragged cloud: how thick the smoke is at each point. */
function cloudTexture() {
  const N = 256
  const grid = Array.from({ length: 64 * 64 }, Math.random)
  const at = (x: number, y: number) => grid[(y & 63) * 64 + (x & 63)]
  const smooth = (t: number) => t * t * (3 - 2 * t)
  const noise = (x: number, y: number) => {
    const [i, j] = [Math.floor(x), Math.floor(y)]
    const [u, v] = [smooth(x - i), smooth(y - j)]
    return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v
  }
  const data = new Uint8Array(N * N)
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      let cloud = 0
      for (let o = 0, scale = 4, gain = 0.5; o < 5; o++, scale *= 2, gain /= 2) cloud += noise((x / N) * scale + o * 9, (y / N) * scale + o * 5) * gain
      const r = Math.hypot(x / N - 0.5, y / N - 0.5) * 2
      const edge = clamp((1 - r) / 0.75)
      data[y * N + x] = 255 * clamp(smooth(edge) * (0.3 + cloud * 1.15))
    }
  const texture = new THREE.DataTexture(data, N, N, THREE.RedFormat)
  texture.magFilter = THREE.LinearFilter
  texture.minFilter = THREE.LinearMipmapLinearFilter
  texture.generateMipmaps = true
  texture.needsUpdate = true
  return texture
}

let ink: THREE.ShaderMaterial | undefined
const material = () =>
  (ink ??= new THREE.ShaderMaterial({
    transparent: true,
    depthTest: false,
    depthWrite: false,
    uniforms: { cloud: { value: cloudTexture() } },
    vertexShader: /* glsl */ `
      attribute vec3 look;
      varying vec2 at;
      varying vec3 vLook;
      void main() {
        at = position.xy;
        vLook = look;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
      }`,
    // look: how far it has worn away, which way it is turned, and how solid it is.
    fragmentShader: /* glsl */ `
      uniform sampler2D cloud;
      varying vec2 at;
      varying vec3 vLook;
      float thick(vec2 p) {
        float c = cos(vLook.y), s = sin(vLook.y);
        return texture2D(cloud, mat2(c, s, -s, c) * p * 0.5 + 0.5).r;
      }
      void main() {
        float d = thick(at);
        float a = smoothstep(vLook.x, vLook.x + 0.42, d) * vLook.z;
        if (a < 0.004) discard;
        // Lit from the top left: darker where there is more smoke in the way.
        float light = clamp(0.62 + (d - thick(at + vec2(-0.13, 0.17))) * 1.5 + at.y * 0.22, 0.0, 1.0);
        gl_FragColor = vec4(mix(vec3(0.70, 0.71, 0.78), vec3(1.0, 0.995, 0.98), light), a);
      }`,
  }))

const dummy = new THREE.Object3D()

/** A puff of smoke over one plate. */
export class Smoke {
  readonly mesh: THREE.InstancedMesh
  private readonly look = new THREE.InstancedBufferAttribute(new Float32Array(PUFFS * 3), 3)
  // Evenly spread, so that nothing shows through.
  private readonly puffs = Array.from({ length: PUFFS }, (_, i): Puff => {
    const r = Math.sqrt((i + 0.5) / PUFFS)
    const a = i * 2.4
    return {
      x: Math.cos(a) * r,
      z: Math.sin(a) * r,
      r,
      height: 0.55 - r * 0.25 + rand(0, 0.25),
      size: rand(0.85, 1.15),
      delay: rand(0, 0.12),
      spin: rand(0, 6.3),
      turn: rand(-0.7, 0.7),
      rise: rand(0.35, 0.95),
    }
  }).sort(() => Math.random() - 0.5)

  constructor() {
    const plane = new THREE.PlaneGeometry(2, 2)
    plane.setAttribute('look', this.look)
    this.mesh = new THREE.InstancedMesh(plane, material(), PUFFS)
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = 1
    this.mesh.count = 0
  }

  /** `age` is in seconds since the puff, and `facing` is the camera's. */
  update(age: number, facing: THREE.Quaternion) {
    this.mesh.count = age >= 0 && age < SMOKE_SECONDS ? PUFFS : 0
    if (!this.mesh.count) return
    this.puffs.forEach((p, i) => {
      // It bursts out from the middle, billows, then wears away from the middle outwards.
      const burst = easeOut(clamp((age - p.delay) / 0.5))
      const drift = Math.max(0, age - COVERED_SECONDS)
      const clear = clamp((age - CLEARING_SECONDS - p.r * 0.35 - p.delay) / 1)
      const spread = burst * 1.62 + easeOut(clamp(drift / 2.4)) * 0.5
      dummy.position.set(p.x * spread, p.height * burst + drift * p.rise * 0.5, p.z * spread + burst * 0.18)
      dummy.quaternion.copy(facing)
      dummy.scale.setScalar(p.size * (0.25 + burst * 0.75 + drift * 0.16))
      dummy.updateMatrix()
      this.mesh.setMatrixAt(i, dummy.matrix)
      this.look.setXYZ(i, 0.02 + clear * 0.75, p.spin + age * p.turn, clamp((age - p.delay) / 0.12) * (1 - clear ** 2))
    })
    this.mesh.instanceMatrix.needsUpdate = true
    this.look.needsUpdate = true
  }

  dispose() {
    this.mesh.geometry.dispose()
    this.mesh.dispose()
  }
}
