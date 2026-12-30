import * as THREE from 'three'
import { avatarCanvas, drawAvatar } from '../../shared/avatar'
import type { Seat } from '../../tv/minigame'
import { SplitScene, type Place, type View as Part } from '../../tv/split'
import { damp, fill } from '../../tv/stage'
import { bomberAt, type Photo, type Shot, type View } from './rules'
import { SCENES } from './shots'
import { type Player, printOf, Stage } from './stage'

/** How blurry the picture gets, in parts of its height for each degree out of focus. */
const BLUR = 0.0011
const softness = (blur: number) => Math.min(0.018, Math.max(0, Math.abs(blur) - 1) * BLUR)

/** One player's view: what their phone sees right now, or the photo they have just taken. */
export class Viewer implements Place {
  /** Everything is in the shared `Stage`, so there is nothing here. */
  readonly group = new THREE.Group()
  shot?: Shot
  /** What to draw. It follows `aim`, because the phone doesn't send every frame. */
  view: View = SCENES[0].right
  aim: View = SCENES[0].right
  blur = 0
  private sharpen = 0
  /** When the shot began, by the clock of this page. */
  from = 0
  /** Standing still. */
  photo?: Photo

  begin(shot: Shot) {
    this.shot = shot
    this.view = this.aim = shot.start
    this.blur = this.sharpen = 0
    this.from = performance.now()
    this.photo = undefined
  }

  /** News from the phone. */
  see({ view, blur, ms }: Photo) {
    this.aim = view
    this.sharpen = blur
    // Messages can be late but never early, so the earliest one is right.
    this.from = Math.min(this.from, performance.now() - ms)
  }

  take(photo: Photo) {
    this.photo = photo
    this.view = this.aim = photo.view
    this.blur = this.sharpen = photo.blur
  }

  /** A photo from before, instead of what the phone sees. */
  hang(shot: Shot, photo: Photo) {
    // Without the people who were just passing.
    this.shot = bomberAt(shot, photo.ms) ? shot : { ...shot, crossings: [] }
    this.take(photo)
  }

  get ms() {
    return this.photo?.ms ?? performance.now() - this.from
  }

  update(dt: number) {
    const { view: v, aim: a } = this
    this.view = { yaw: damp(v.yaw, a.yaw, 14, dt), pitch: damp(v.pitch, a.pitch, 14, dt), distance: damp(v.distance, a.distance, 14, dt) }
    this.blur = damp(this.blur, this.sharpen, 14, dt)
  }

  dispose() {}
}

const SAMPLE: Shot = { scene: 0, start: SCENES[0].right, sharp: 0, crossings: [] }

export class SnapScene extends SplitScene<Viewer> {
  private stage?: Stage
  private players: Player[] = []
  private readonly soft = new Soft()

  protected make() {
    return new Viewer()
  }

  /** The scenes are only made when this game comes up for the first time. */
  private get set() {
    return (this.stage ??= new Stage())
  }

  override setPlaces(colors: string[]) {
    super.setPlaces(colors)
    this.dress(colors.map((color) => ({ avatar: [], color, ink: '#ffffff' })))
  }

  /** Everyone wears their colour, with their drawing on the front. */
  dress(looks: Pick<Seat, 'avatar' | 'color' | 'ink'>[]) {
    this.players.forEach((p) => p.print.dispose())
    this.players = looks.map((look) => {
      const face = avatarCanvas(256)
      drawAvatar(face, look)
      return { color: look.color, print: printOf(face) }
    })
  }

  showSample() {
    this.setPlaces(['#f5b21e'])
    this.place(0).shot = SAMPLE
  }

  prepare(scene: number) {
    this.set.prepare(scene)
  }

  protected draw(place: Viewer, { i, w, h }: Part) {
    const { shot } = place
    if (!shot) return fill(this.renderer, '#8db7c9')
    const draw = () => {
      this.renderer.clear()
      this.set.draw(this.renderer, shot, place.view, shot === SAMPLE ? 0 : place.ms, this.players[i], w / h)
    }
    const soft = softness(place.blur)
    if (soft < 0.0008) draw()
    else this.soft.draw(this.renderer, w, h, soft, draw)
  }

  /** A finished photo, on a canvas of its own. */
  print(i: number, shot: Shot, photo: Photo, w = 360, h = 440): HTMLCanvasElement {
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const pixels = this.soft.read(this.renderer, w, h, softness(photo.blur), () => {
      this.renderer.clear()
      this.set.draw(this.renderer, shot, photo.view, photo.ms, this.players[i], w / h)
    })
    const image = new ImageData(w, h)
    // Upside down, as far as a canvas is concerned.
    for (let y = 0; y < h; y++) image.data.set(pixels.subarray(y * w * 4, (y + 1) * w * 4), (h - 1 - y) * w * 4)
    canvas.getContext('2d')!.putImageData(image, 0, 0)
    return canvas
  }
}

/** Draws something out of focus: first to one side, and then smeared onto the screen. */
class Soft {
  /** One for each size, because changing the size of one for every player takes long. */
  private readonly from = new Map<string, THREE.WebGLRenderTarget>()
  private readonly to = new THREE.WebGLRenderTarget(4, 4)
  private readonly material = new THREE.ShaderMaterial({
    uniforms: { map: { value: null }, r: { value: new THREE.Vector2() }, bake: { value: false } },
    vertexShader: 'varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `
      varying vec2 at; uniform sampler2D map; uniform vec2 r; uniform bool bake;
      void main() {
        vec3 sum = texture2D(map, at).rgb; float n = 1.;
        // Points on a spiral, close together enough for a soft and even smear.
        for (int i = 1; i < 40; i++) {
          float a = float(i) * 2.39996; float d = sqrt(float(i) / 39.);
          float k = 1. - d * .55;
          sum += texture2D(map, clamp(at + vec2(cos(a), sin(a)) * d * r, .002, .998)).rgb * k; n += k;
        }
        gl_FragColor = vec4(sum / n, 1.);
        if (bake) gl_FragColor = sRGBTransferOETF(gl_FragColor);
        else {
          #include <colorspace_fragment>
        }
      }`,
    depthTest: false, depthWrite: false,
  })
  private readonly quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.material)
  private readonly camera = new THREE.Camera()

  constructor() {
    this.quad.frustumCulled = false
  }

  draw(renderer: THREE.WebGLRenderer, w: number, h: number, soft: number, picture: () => void) {
    this.first(renderer, w, h, soft, renderer.getPixelRatio(), picture)
    renderer.setRenderTarget(null)
    this.material.uniforms.bake.value = false
    renderer.render(this.quad, this.camera)
  }

  read(renderer: THREE.WebGLRenderer, w: number, h: number, soft: number, picture: () => void) {
    this.first(renderer, w, h, soft, 2, picture)
    this.to.setSize(w, h)
    renderer.setRenderTarget(this.to)
    this.material.uniforms.bake.value = true
    renderer.render(this.quad, this.camera)
    const pixels = new Uint8Array(w * h * 4)
    renderer.readRenderTargetPixels(this.to, 0, 0, w, h, pixels)
    renderer.setRenderTarget(null)
    return pixels
  }

  private first(renderer: THREE.WebGLRenderer, w: number, h: number, soft: number, dpr: number, picture: () => void) {
    // A little too large doesn't show, and then all the players can use the same one.
    const [W, H] = [w, h].map((x) => Math.ceil((x * dpr) / 32) * 32)
    const key = `${W} ${H}`
    let from = this.from.get(key)
    if (!from) {
      if (this.from.size > 5) {
        this.from.forEach((t) => t.dispose())
        this.from.clear()
      }
      from = new THREE.WebGLRenderTarget(W, H, { samples: 4, type: THREE.HalfFloatType })
      this.from.set(key, from)
    }
    renderer.setRenderTarget(from)
    picture()
    const { r, map } = this.material.uniforms
    map.value = from.texture
    r.value.set((soft * h) / w, soft)
  }
}

