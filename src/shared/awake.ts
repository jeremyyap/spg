/**
 * Keeps the screen on while the page is open. It needs https, and a phone may
 * refuse when its battery is low. The browser drops the lock whenever the page
 * is hidden, so it is asked for again each time the page comes back.
 */
export function keepAwake(onChange: (awake: boolean) => void = () => {}) {
  let lock: WakeLockSentinel | undefined
  const ask = async () => {
    if (document.hidden || (lock && !lock.released)) return
    try {
      lock = await navigator.wakeLock.request('screen')
      onChange(true)
    } catch {
      // Includes browsers without wake locks, where the property is missing.
      onChange(false)
    }
  }
  document.addEventListener('visibilitychange', ask)
  // A refusal can be over by the next tap, for example once a charger is in.
  document.addEventListener('pointerdown', ask)
  return ask()
}
