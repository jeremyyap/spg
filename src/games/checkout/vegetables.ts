type Point = [number, number]

export interface Vegetable {
  name: string
  leaf: string
  /** The middle of the leaf. */
  vein: string
  stem: string
  /** How thick a stem is, and how much of its height is below the leaf. */
  thick: number
  bare: number
  /** Leaf width and length. */
  wide: number
  long: number
  /** Half of the outline, from the stem to the tip. */
  half: Point[]
  flowers?: string
}

/** They look alike on purpose. */
export const VEGETABLES: readonly Vegetable[] = [
  { name: 'Kang kong', leaf: '#3f8f35', vein: '#7dbb58', stem: '#9ccc6a', thick: 0.045, bare: 0.5, wide: 0.75, long: 0.72, half: [[0.05, 0], [0.24, -0.16], [0.2, 0.06], [0.13, 0.35], [0.08, 0.7], [0, 1]] },
  { name: 'Bayam', leaf: '#4a9a3c', vein: '#b3305e', stem: '#d98a9a', thick: 0.045, bare: 0.42, wide: 1, long: 0.55, half: [[0.06, 0], [0.3, 0.08], [0.42, 0.35], [0.34, 0.65], [0.16, 0.88], [0, 0.97]] },
  { name: 'Chye sim', leaf: '#5fae3a', vein: '#cfe8a0', stem: '#b9dc86', thick: 0.085, bare: 0.48, wide: 0.85, long: 0.62, half: [[0.06, 0], [0.2, 0.1], [0.3, 0.4], [0.25, 0.7], [0.12, 0.92], [0, 1]], flowers: '#ffd21f' },
  { name: 'Kailan', leaf: '#23694a', vein: '#8cc09a', stem: '#6fae6a', thick: 0.12, bare: 0.44, wide: 1.1, long: 0.6, half: [[0.05, 0], [0.32, 0.02], [0.4, 0.34], [0.36, 0.7], [0.18, 0.93], [0, 0.98]], flowers: '#ffffff' },
  { name: 'Xiao bai cai', leaf: '#2f7d33', vein: '#f3f7e6', stem: '#f6f8ea', thick: 0.2, bare: 0.4, wide: 1.15, long: 0.58, half: [[0.12, 0], [0.26, 0.12], [0.42, 0.42], [0.38, 0.74], [0.2, 0.96], [0, 1]] },
]

/** The whole outline of a leaf, 1 long, with its stem at 0, 0. */
export function leafOutline({ half, wide }: Vegetable, steps = 5): Point[] {
  const p = [...half, ...half.slice(0, -1).reverse().map(([x, y]): Point => [-x, y])]
  const at = (i: number) => p[(i + p.length) % p.length]
  // A curve through all of the points.
  const bend = (a: number, b: number, c: number, d: number, t: number) =>
    0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3)
  return p.flatMap((_, i) => Array.from({ length: steps }, (_, k): Point => {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)]
    return [bend(a[0], b[0], c[0], d[0], k / steps) * wide, bend(a[1], b[1], c[1], d[1], k / steps)]
  }))
}

/** The stems of a bunch: how far each one leans, in degrees, how tall it is, and which way it goes round the bunch on the TV. */
export const BUNCH = [
  { lean: -24, tall: 0.86, round: 200 }, { lean: 24, tall: 0.88, round: 330 },
  { lean: -11, tall: 1, round: 110 }, { lean: 13, tall: 0.97, round: 20 }, { lean: 1, tall: 0.9, round: 265 },
]
