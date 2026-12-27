import { swipeHeight } from '../games/lo-hei/rules'

/** Calls back with a toss height for each upward swipe on the page. */
export function onSwipeUp(done: (height: number) => void) {
  let trail: { y: number; t: number }[] = []
  let finger: number | undefined
  window.addEventListener('pointerdown', (e) => {
    if ((e.target as Element).closest('button, input')) return
    finger = e.pointerId
    trail = [{ y: e.clientY, t: e.timeStamp }]
  })
  window.addEventListener('pointermove', (e) => {
    if (e.pointerId === finger) trail.push({ y: e.clientY, t: e.timeStamp })
  })
  const release = (e: PointerEvent) => {
    if (e.pointerId !== finger) return
    finger = undefined
    // Only the last moment counts, so you can hold your finger down and wait.
    const recent = trail.filter((p) => e.timeStamp - p.t < 120)
    const from = recent[0]
    if (!from) return
    const travelled = (from.y - e.clientY) / window.innerHeight
    const seconds = Math.max(0.016, (e.timeStamp - from.t) / 1000)
    if (travelled > 0.03) done(swipeHeight(travelled / seconds))
  }
  window.addEventListener('pointerup', release)
  window.addEventListener('pointercancel', release)
}
