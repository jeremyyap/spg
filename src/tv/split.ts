import * as THREE from 'three'
import { beginFrame, cell, damp, drawIn, type PartyScene, type Rect } from './stage'

/** What stands in one player's part of the screen, such as a plate or a grill. */
export interface Place {
  /** Everything to draw. Only one place is in view at a time, so each one can be in the middle of the scene. */
  readonly group: THREE.Group
  /** `facing` is how the camera was turned, for things that always face it. */
  update(dt: number, facing: THREE.Quaternion): void
  dispose(): void
}

/** A place that is about to be drawn. */
export interface View {
  /** Which player's it is. */
  i: number
  rect: Rect
  /** The same in whole pixels. */
  w: number
  h: number
  /** A hundredth of the screen's width, like `--u` in the CSS. */
  u: number
  /** It has the whole screen, next to the results. */
  won: boolean
}

/**
 * The scene of a game that gives every player their own part of the TV. It divides
 * the screen, moves the places when that changes, and lets the winner's grow over
 * the others.
 *
 * A game says what a place is with `make`, how to look at it with `draw`, and what
 * to show on the title screen with `showSample`. `PlayerLabels` goes over it, with
 * the names and scores.
 */
export abstract class SplitScene<P extends Place> implements PartyScene {
  protected readonly scene = new THREE.Scene()
  protected readonly camera = new THREE.PerspectiveCamera(28, 1, 0.5, 90)
  /** What the places are in. */
  protected readonly world: THREE.Object3D = this.scene
  protected places: P[] = []
  private rects: Rect[] = []
  /** The first time, a place is there at once. After that it moves. */
  private settled = 0
  private area: Rect = { x: 0, y: 0, w: 1, h: 1 }
  private winner = -1
  /** Seconds since there was a winner. */
  protected wonFor = 0

  constructor(protected readonly renderer: THREE.WebGLRenderer) {}

  protected abstract make(color: string): P
  /** Points the camera at a place and draws it. Only this part of the screen changes. */
  protected abstract draw(place: P, view: View): void
  abstract showSample(): void

  setPlaces(colors: string[]) {
    for (const p of this.places) {
      this.world.remove(p.group)
      p.dispose()
    }
    this.winner = -1
    this.settled = 0
    this.rects = colors.map(() => ({ x: 0, y: 0, w: 0, h: 0 }))
    this.places = colors.map((c) => {
      const p = this.make(c)
      this.world.add(p.group)
      return p
    })
  }

  setArea(area: Rect) {
    this.area = area
  }

  place(i: number): P {
    return this.places[i]
  }

  rect(i: number): Rect {
    return this.rects[i]
  }

  /** Where a place belongs, with its row and column. `rect` may still be on its way there. */
  cell(i: number) {
    return cell(this.area, this.places.length, i)
  }

  showWinner(i: number) {
    this.winner = i
    this.wonFor = 0
  }

  update(dt: number) {
    const { W, H } = beginFrame(this.renderer)
    this.wonFor += dt
    // The winner is drawn last, so that it grows over the others.
    const order = this.places.map((_, i) => i).sort((a, b) => Number(a === this.winner) - Number(b === this.winner))
    for (const i of order) {
      const p = this.places[i]
      const won = i === this.winner
      const rect = this.rects[i]
      const to = won ? { x: 0, y: 0, w: W, h: H } : this.cell(i)
      for (const k of ['x', 'y', 'w', 'h'] as const) rect[k] = damp(rect[k], to[k], this.settled ? 6 : 1e6, dt)
      p.update(dt, this.camera.quaternion)
      for (const q of this.places) q.group.visible = q === p
      this.draw(p, { i, rect, ...drawIn(this.renderer, rect), u: Math.min(W / 100, H * 0.0178), won })
    }
    this.settled++
  }

  // ---- For scenes that look down on a table ----

  /** Daylight with soft shadows. The shadows reach this far from the middle. */
  protected addDaylight(reach: number) {
    const sun = new THREE.DirectionalLight(0xfff3dc, 1.9)
    sun.position.set(-4.5, 9, 4)
    sun.castShadow = true
    sun.shadow.mapSize.set(1024, 1024)
    Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 22 })
    sun.shadow.normalBias = 0.03
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0xd9c9b4, 2.1), sun)
  }

  /** Looks at a point from a distance: `pitch` is how far from above, and `yaw` how far from the side. */
  protected lookAt(at: THREE.Vector3, { pitch, yaw, distance }: { pitch: number; yaw: number; distance: number }) {
    this.camera.position.set(
      at.x + Math.sin(yaw) * Math.cos(pitch) * distance,
      at.y + Math.sin(pitch) * distance,
      at.z + Math.cos(yaw) * Math.cos(pitch) * distance)
    this.camera.lookAt(at)
  }
}
