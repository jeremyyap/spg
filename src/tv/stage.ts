import * as THREE from 'three'

/** Part of the screen, in CSS pixels from the top left. */
export interface Rect { x: number; y: number; w: number; h: number }

/**
 * A minigame's 3D view, with a place on the screen for each player. The lobby covers it.
 */
export interface PartyScene {
  setPlaces(colors: string[]): void
  /** One finished place that stands in for the players before anyone joins. */
  showSample(): void
  /** The part of the screen that the places share. */
  setArea(area: Rect): void
  /** Where a place is on the screen right now. */
  rect(i: number): Rect
  showWinner(i: number): void
  update(dt: number): void
}

export const damp = (from: number, to: number, rate: number, dt: number) => to + (from - to) * Math.exp(-rate * dt)

/** How many places go in each row. */
const ROWS: Record<number, number[]> = {
  1: [1], 2: [2], 3: [2, 1], 4: [2, 2], 5: [3, 2], 6: [3, 3], 7: [4, 3], 8: [4, 4],
}

export interface Cell extends Rect { row: number; rows: number; col: number; cols: number }

/** Splits an area between `count` places and returns the part for place `i`. */
export function cell(a: Rect, count: number, i: number): Cell {
  const rows = ROWS[count] ?? [1]
  let row = 0
  let col = i
  while (col >= rows[row]) col -= rows[row++]
  const w = a.w / rows[row]
  const h = a.h / rows.length
  return { x: a.x + col * w, y: a.y + row * h, w, h, row, rows: rows.length, col, cols: rows[row] }
}

/** One renderer for all the games, because a canvas can only have one. */
export function createRenderer(canvas: HTMLCanvasElement) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true })
  renderer.shadowMap.enabled = true
  renderer.autoClear = false
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
  renderer.setClearColor(0xfff8e9)
  return renderer
}

/** Draws on this part of the screen from now on, and leaves the rest alone. Returns its size in whole pixels. */
export function drawIn(renderer: THREE.WebGLRenderer, r: Rect) {
  const x = Math.round(r.x)
  const y = Math.round(r.y)
  const w = Math.max(1, Math.round(r.x + r.w) - x)
  const h = Math.max(1, Math.round(r.y + r.h) - y)
  const up = renderer.domElement.clientHeight - y - h
  renderer.setViewport(x, up, w, h)
  renderer.setScissor(x, up, w, h)
  return { w, h }
}

/** Fills the part of the screen that is being drawn on. */
export function fill(renderer: THREE.WebGLRenderer, color: THREE.ColorRepresentation) {
  const before = renderer.getClearColor(new THREE.Color())
  renderer.setClearColor(color)
  renderer.clear()
  renderer.setClearColor(before)
}

/** Clears the screen and gets ready to draw one place at a time. Returns the size in CSS pixels. */
export function beginFrame(renderer: THREE.WebGLRenderer) {
  const el = renderer.domElement
  const W = el.clientWidth
  const H = el.clientHeight
  const size = renderer.getSize(new THREE.Vector2())
  if (size.x !== W || size.y !== H) renderer.setSize(W, H, false)
  renderer.setScissorTest(false)
  renderer.clear()
  renderer.setScissorTest(true)
  return { W, H }
}

/** A square picture, painted once, for the materials of a scene. */
export function paint(size: number, draw: (c: CanvasRenderingContext2D, n: number) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  draw(canvas.getContext('2d')!, size)
  const t = new THREE.CanvasTexture(canvas)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}
