import * as THREE from 'three'
import { beginFrame, cell, drawIn, fill, type PartyScene, type Rect } from '../../tv/stage'
import { LINE_COLORS } from './lines'

/** Sizes in hundredths of the screen's width, like the text on top. See tv.css. */
const FLOOR = 14
const EDGE = 1.1
const TILE = { w: 12.5, h: 6.25 }
const SIGN = { w: 21, h: 6.6, rim: 0.6 }
/** The painted sign that shows before anyone joins. */
const SAMPLE = { color: '#2f5fd0', left: LINE_COLORS.EW.color, right: LINE_COLORS.CC.color }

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

/** Two lines side by side, for the inside of a sign. */
function stripes() {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 128
  const g = c.getContext('2d')!
  const half = (color: string, from: number, to: number) => {
    g.fillStyle = color
    g.beginPath()
    // At a slant, like the signs in the game.
    g.moveTo(from + 12, 0)
    g.lineTo(to + 12, 0)
    g.lineTo(to - 12, 128)
    g.lineTo(from - 12, 128)
    g.fill()
  }
  g.fillStyle = '#fff8e9'
  g.fillRect(0, 0, 512, 128)
  half(SAMPLE.left, -20, 252)
  half(SAMPLE.right, 260, 540)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  // The page counts down from the top, and a capsule is centred on its origin.
  t.flipY = false
  t.repeat.set((SIGN.h - 2 * SIGN.rim) / (SIGN.w - 2 * SIGN.rim), 1)
  t.offset.set(0.5, 0.5)
  return t
}

/** A station platform, seen straight on. In the lobby everyone gets a blank sign. */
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
  private readonly stripes = stripes()
  private readonly signs: { group: THREE.Group; color: string }[] = []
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
    for (const { group } of this.signs.splice(0)) {
      this.scene.remove(group)
      group.children.forEach((c) => ((c as THREE.Mesh).material as THREE.Material).dispose())
    }
    this.showSigns = true
    colors.forEach((c) => this.addPlace(c))
  }

  private addPlace(color: string) {
    const rim = new THREE.Mesh(this.outer, flat(0x1c1a1f))
    const paint = new THREE.Mesh(this.inner, flat(0xffffff))
    paint.position.z = 0.5
    for (const m of [rim, paint]) m.material.side = THREE.DoubleSide
    const group = new THREE.Group().add(rim, paint)
    this.signs.push({ group, color })
    this.scene.add(group)
  }

  showSample() {
    this.setPlaces([SAMPLE.color])
    const paint = this.signs[0].group.children[1] as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>
    paint.material.map = this.stripes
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
    const lobby = this.showSigns && this.signs.length > 0
    this.back.visible = this.floor.visible = this.edge.visible = !lobby
    this.signs.forEach(({ group, color }, i) => {
      group.visible = lobby
      if (!lobby) return
      const r = this.rect(i)
      const size = Math.min((r.w * 0.72) / SIGN.w, (r.h * 0.5) / SIGN.h)
      group.position.set(r.x + r.w / 2, r.y + r.h / 2, 0)
      group.children[0].scale.setScalar(SIGN.h * size)
      group.children[1].scale.setScalar((SIGN.h - 2 * SIGN.rim) * size)
      drawIn(this.renderer, r)
      fill(this.renderer, color)
      this.renderer.setViewport(0, 0, W, H)
      this.renderer.render(this.scene, this.camera)
    })
    if (lobby) return
    drawIn(this.renderer, { x: 0, y: 0, w: W, h: H })
    this.renderer.render(this.scene, this.camera)
  }
}
