import * as THREE from 'three'
import { beginFrame, cell, type PartyScene, type Rect } from '../../tv/stage'

/** Sizes in hundredths of the screen's width, like the text on top. See tv.css. */
const FLOOR = 14
const EDGE = 1.1
const TILE = { w: 12.5, h: 6.25 }
const SIGN = { w: 21, h: 6.6, rim: 0.6 }

const flat = (color: number | string) => new THREE.MeshBasicMaterial({ color })

/** A lying capsule, one unit high, with its middle at the origin. */
function capsule(width: number) {
  const s = new THREE.Shape()
  const x = Math.max(0, width / 2 - 0.5)
  s.moveTo(-x, -0.5)
  s.lineTo(x, -0.5)
  s.absarc(x, 0, 0.5, -Math.PI / 2, Math.PI / 2, false)
  s.lineTo(-x, 0.5)
  s.absarc(-x, 0, 0.5, Math.PI / 2, (Math.PI * 3) / 2, false)
  return new THREE.ShapeGeometry(s, 24)
}

function tiles() {
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 128
  const g = c.getContext('2d')!
  g.fillStyle = '#cdd9d6'
  g.fillRect(0, 0, 256, 128)
  g.fillStyle = '#bbc6c3'
  g.fillRect(0, 0, 256, 4)
  g.fillRect(0, 0, 4, 128)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.anisotropy = 4
  return t
}

/** A station platform, seen straight on. In the lobby everyone gets a sign in their own colour. */
export class PaintScene implements PartyScene {
  private readonly scene = new THREE.Scene()
  /** In CSS pixels from the top left, like the page. */
  private readonly camera = new THREE.OrthographicCamera(0, 1, 0, 1, -10, 10)
  private readonly wall = tiles()
  private readonly back = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.wall, side: THREE.DoubleSide }))
  private readonly floor = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), flat(0x7b817f))
  private readonly edge = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), flat(0xf2c21b))
  private readonly outer = capsule(SIGN.w / SIGN.h)
  private readonly inner = capsule((SIGN.w - 2 * SIGN.rim) / (SIGN.h - 2 * SIGN.rim))
  private signs: THREE.Group[] = []
  private showSigns = true
  private area: Rect = { x: 0, y: 0, w: 1, h: 1 }

  constructor(private readonly renderer: THREE.WebGLRenderer) {
    this.back.position.z = -3
    this.floor.position.z = -2
    this.edge.position.z = -1
    this.scene.add(this.back, this.floor, this.edge)
    // The page counts down from the top, which turns every shape over.
    for (const m of [this.floor, this.edge]) (m.material as THREE.Material).side = THREE.DoubleSide
  }

  setPlaces(colors: string[]) {
    this.signs.forEach((s) => {
      this.scene.remove(s)
      s.children.forEach((c) => ((c as THREE.Mesh).material as THREE.Material).dispose())
    })
    this.signs = []
    this.showSigns = true
    colors.forEach((c) => this.addPlace(c))
  }

  addPlace(color: string) {
    const rim = new THREE.Mesh(this.outer, flat(0x1c1a1f))
    const paint = new THREE.Mesh(this.inner, flat(color))
    paint.position.z = 0.5
    for (const m of [rim, paint]) m.material.side = THREE.DoubleSide
    const sign = new THREE.Group().add(rim, paint)
    this.signs.push(sign)
    this.scene.add(sign)
  }

  showSample() {
    this.setPlaces(['#ffffff'])
  }

  /** The stops and the ranking go over the wall instead. */
  hideSigns() {
    this.showSigns = false
  }

  setArea(area: Rect) {
    this.area = area
  }

  rect(i: number): Rect {
    return cell(this.area, this.signs.length, i)
  }

  showWinner() {
    this.hideSigns()
  }

  update() {
    const { W, H } = beginFrame(this.renderer)
    const u = Math.min(W / 100, H * 0.0178)
    this.camera.right = W
    this.camera.bottom = H
    this.camera.updateProjectionMatrix()
    const box = (m: THREE.Mesh, y: number, h: number) => {
      m.position.set(W / 2, y + h / 2, m.position.z)
      m.scale.set(W, h, 1)
    }
    box(this.back, 0, H)
    this.wall.repeat.set(W / (u * TILE.w), H / (u * TILE.h))
    box(this.floor, H - FLOOR * u, FLOOR * u)
    box(this.edge, H - (FLOOR + EDGE) * u, EDGE * u)
    this.signs.forEach((s, i) => {
      s.visible = this.showSigns
      const r = this.rect(i)
      const size = Math.min(u, (r.w * 0.86) / SIGN.w, (r.h * 0.5) / SIGN.h)
      s.position.set(r.x + r.w / 2, r.y + r.h / 2, 0)
      s.children[0].scale.setScalar(SIGN.h * size)
      s.children[1].scale.setScalar((SIGN.h - 2 * SIGN.rim) * size)
    })
    this.renderer.setViewport(0, 0, W, H)
    this.renderer.setScissor(0, 0, W, H)
    this.renderer.render(this.scene, this.camera)
  }
}
