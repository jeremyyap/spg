/** Keeps a number between 0 and 1. */
export const clamp = (x: number) => Math.max(0, Math.min(1, x))

/** From 0 to 1, slowly at both ends. */
export const smooth = (t: number) => t * t * (3 - 2 * t)

/** Anything between two numbers. */
export const rand = (a: number, b: number) => a + Math.random() * (b - a)

/** The same direction, from -180 up to 180 degrees. */
export const wrap = (a: number) => ((((a + 180) % 360) + 360) % 360) - 180

/** The same things in another order. The list itself stays as it is. */
export function shuffle<T>(list: readonly T[], random = Math.random): T[] {
  const a = [...list]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}
