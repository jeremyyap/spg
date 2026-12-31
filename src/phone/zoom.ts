/** Two taps this close together would zoom the page on an iPhone. */
const DOUBLE_TAP_MS = 400

const zoomed = () => (visualViewport?.scale ?? 1) > 1.01

/**
 * Keeps the page from zooming, because fast taps and pinches are moves in the
 * games. iPhones ignore the limits in the viewport tag and sometimes zoom in
 * spite of `touch-action`, so this also turns down the touches themselves.
 * Pointer events and motion still get through.
 */
export function preventZoom() {
  let last: { button: Element; at: number } | undefined

  const refuse = (e: TouchEvent) => {
    // If it zoomed in anyway, two fingers have to be able to zoom out again.
    if (zoomed() && e.touches.length > 1) return
    const target = e.target as Element
    if (target.closest('input')) return
    // These lists have to scroll.
    if (e.type !== 'touchend' && e.touches.length < 2 && target.closest('.mine, .setup, .grid, .games')) return
    const button = target.closest('button')
    // Buttons need the first tap to become a click, except on the tray, the pads and the easel, which don't wait for one.
    if (button && !button.closest('.tray, .pad, .easel')) {
      if (e.type !== 'touchend') return
      const quick = last?.button === button && e.timeStamp - last.at < DOUBLE_TAP_MS
      last = { button, at: e.timeStamp }
      if (!quick) return
    }
    if (e.cancelable) e.preventDefault()
  }
  for (const type of ['touchstart', 'touchmove', 'touchend'] as const)
    document.addEventListener(type, refuse, { passive: false })

  // Safari's own events for two fingers.
  for (const type of ['gesturestart', 'gesturechange'])
    document.addEventListener(type, (e) => zoomed() || e.preventDefault(), { passive: false })
  document.addEventListener('dblclick', (e) => e.preventDefault())

  visualViewport?.addEventListener('resize', () => document.documentElement.classList.toggle('zoomed', zoomed()))
}
