/** Keeps a number between 0 and 1. */
export const clamp = (x: number) => Math.max(0, Math.min(1, x))

/** From 0 to 1, slowly at both ends. */
export const smooth = (t: number) => t * t * (3 - 2 * t)

/** Anything between two numbers. */
export const rand = (a: number, b: number) => a + Math.random() * (b - a)

/** The same direction, from -180 up to 180 degrees. */
export const wrap = (a: number) => ((((a + 180) % 360) + 360) % 360) - 180

/** Numbers from 0 to 1 that look random, but are the same everywhere for the same seed. */
export function seeded(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), a | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** The same things in another order. The list itself stays as it is. */
export function shuffle<T>(list: readonly T[], random = Math.random): T[] {
  const a = [...list]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}
