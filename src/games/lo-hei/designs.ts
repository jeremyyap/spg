import { shuffle } from '../../shared/maths'
import { around, blob, both, line, mirror, outward, oval, ribbon, waves, type Layer, type Point, type Shape, type Spot } from './arrange'
import type { IngredientId } from './ingredients'
import { ROSE_SCORE, SPECIAL_SCORE, ZODIAC_SCORE } from './rules'

const DEG = Math.PI / 180

/** A bed of shreds under the picture. */
const bed = (of: IngredientId, flow: Shape['flow'], not: Shape[]): Layer =>
  ({ of, in: [oval(0, 0, 80, 80, 0, flow)], not, gap: 6.6, size: 1.12, stray: flow === waves ? 0.14 : 0.3 })

/** Peppercorns for eyes, each with a sesame seed for the glint. */
const eyes = (spots: Point[], size = 2.6, up = 0.36): Layer[] => [
  { of: 'pepper', at: spots, size, up, colors: [0] },
  { of: 'sesame', at: spots.map(([x, y]): Spot => [x - size * 0.6, y - size * 0.7]), size: size * 0.27, up: up + size * 0.029, colors: [0] },
]
const pair = (x: number, y: number): Point[] => [[-x, y], [x, y]]
const ink = (at: Spot[], up = 0.36, size = 1.15): Layer => ({ of: 'pepper', at, up, size, colors: [0] })
/** Three shreds on each side. */
const whiskers = (of: IngredientId, x: number, y: number, size = 0.8, up = 0.42): Layer =>
  ({ of, at: both((s) => [-1, 0, 1].map((i): Spot => [s * x, y + i * 6, s * i * 0.22])).flat(), size, up })

// ---- The zodiac ----

const rat = (): Layer[] => {
  const head = blob([[0, -34], [26, -28], [38, -4], [28, 22], [12, 42], [0, 48], [-12, 42], [-28, 22], [-38, -4], [-26, -28]])
  const ears = both((s) => oval(s * 40, -38, 25))
  const cheese = blob([[-26, 82], [-22, 60], [0, 54], [26, 62], [28, 80], [0, 86]])
  return [
    bed('cucumber', outward(), [head, ...ears, cheese]),
    { of: 'radish', in: ears.map((e, i) => ({ ...e, flow: around(i ? -40 : 40, -38) })), gap: 4.6, size: 0.6, up: 0.06 },
    { of: 'grapefruit', in: both((s) => oval(s * 41, -38, 15)), gap: 6, size: 0.9, up: 0.16 },
    { of: 'radish', in: [{ ...head, flow: outward(0, 34) }], gap: 4.8, size: 0.75, up: 0.14 },
    { of: 'pomelo', in: [oval(0, 33, 15, 11)], gap: 6, size: 0.8, up: 0.26 },
    { of: 'ginger', at: [[0, 40, 0], [0, 43, 0], [0, 37, 0]], size: 0.36, up: 0.42 },
    whiskers('carrot', 30, 32),
    { of: 'crackers', in: [cheese], gap: 6, size: 1.05, up: 0.06, colors: [1] },
    { of: 'plum', at: [[-10, 72], [10, 66], [16, 78]], size: 0.4, up: 0.26 },
    ...eyes(pair(15, 2), 2.8),
  ]
}

const ox = (): Layer[] => {
  const face = blob([[-26, -38], [0, -44], [26, -38], [32, -8], [24, 26], [0, 34], [-24, 26], [-32, -8]])
  const muzzle = oval(0, 38, 32, 22)
  const horns = both((s) => ribbon([[s * 20, -36, 9], [s * 46, -40, 10], [s * 64, -56, 7], [s * 60, -74, 2]]))
  const ears = both((s) => oval(s * 48, -16, 20, 10, s * 0.35))
  return [
    bed('greenRadish', outward(), [face, muzzle, ...horns, ...ears]),
    { of: 'crackers', in: ears, gap: 6, up: 0.08 },
    { of: 'grapefruit', in: both((s) => oval(s * 48, -15, 12, 5, s * 0.35)), gap: 6, size: 0.7, up: 0.2 },
    { of: 'radish', in: horns, gap: 4.4, size: 0.75, up: 0.16, stray: 0.12 },
    { of: 'crackers', in: [face], gap: 6, up: 0.14 },
    { of: 'radish', in: [blob([[-9, -42], [9, -42], [5, -14], [0, 6], [-5, -14]], () => Math.PI / 2)], gap: 4, size: 0.6, up: 0.28 },
    { of: 'pomelo', in: [muzzle], gap: 6, up: 0.22 },
    ink([[-12, 32], [12, 32]], 0.42, 2),
    { of: 'plum', at: line([[-12, 38], [-13, 52], [0, 60], [13, 52], [12, 38]], 4.6), size: 0.3, up: 0.42 },
    ...eyes(pair(17, -8), 3),
  ]
}

const tiger = (): Layer[] => {
  const head = blob([[0, -50], [30, -46], [52, -18], [56, 14], [38, 44], [0, 56], [-38, 44], [-56, 14], [-52, -18], [-30, -46]], outward(0, 10))
  const ears = both((s) => oval(s * 40, -46, 18))
  const stripes: Point[][] = both((s): Point[][] => [
    [[s * 54, -8], [s * 34, -4]], [[s * 57, 8], [s * 38, 9]], [[s * 53, 24], [s * 37, 21]],
    [[s * 14, -48], [s * 11, -33]],
  ]).flat()
  return [
    bed('cucumber', outward(), [head, ...ears]),
    { of: 'carrot', in: ears, gap: 5, size: 0.6, up: 0.08 },
    { of: 'pomelo', in: both((s) => oval(s * 40, -46, 10)), gap: 6, size: 0.8, up: 0.2 },
    { of: 'carrot', in: [head], gap: 5, size: 0.75, up: 0.12 },
    { of: 'radish', in: both((s) => oval(s * 13, 28, 17, 15, 0, outward(0, 10))), gap: 4.6, size: 0.5, up: 0.26 },
    ink([...stripes, [[0, -50], [0, -30]] as Point[]].flatMap((p) => line(p, 3.6)), 0.3, 1.5),
    { of: 'ginger', at: [[0, 14, 0], [0, 17, 0], [0, 20, 0]], size: 0.42, up: 0.4 },
    ink(line([[-12, 32], [-6, 36], [0, 30], [6, 36], [12, 32]], 3), 0.42),
    whiskers('radish', 42, 32),
    ...eyes(pair(20, -8), 3.1),
  ]
}

const rabbit = (): Layer[] => {
  const head = blob([[0, -22], [26, -16], [40, 10], [32, 36], [0, 46], [-32, 36], [-40, 10], [-26, -16]], outward(0, 12))
  const ears = both((s) => ribbon([[s * 15, -8, 10], [s * 20, -38, 14], [s * 26, -66, 12], [s * 29, -82, 5]]))
  const carrot = ribbon([[-36, 70, 3], [-10, 68, 8], [24, 64, 11]])
  return [
    bed('cucumber', outward(), [head, ...ears, carrot]),
    { of: 'radish', in: ears, gap: 4.6, size: 0.8, up: 0.08, stray: 0.12 },
    { of: 'ginger', in: both((s) => ribbon([[s * 18, -26, 5], [s * 23, -50, 7], [s * 26, -68, 4]])), gap: 4.4, size: 0.7, up: 0.2, stray: 0.1 },
    { of: 'radish', in: [head], gap: 4.8, size: 0.75, up: 0.14 },
    { of: 'grapefruit', in: both((s) => oval(s * 25, 24, 8, 7)), gap: 6, size: 0.8, up: 0.3 },
    { of: 'ginger', at: [[0, 18, 0], [0, 21, 0]], size: 0.34, up: 0.36 },
    ink(line([[-10, 27], [-5, 31], [0, 26], [5, 31], [10, 27]], 3), 0.34),
    { of: 'carrot', in: [carrot], gap: 4, size: 0.8, up: 0.16, stray: 0.1 },
    { of: 'coriander', in: [oval(40, 60, 13, 10)], gap: 5, up: 0.16 },
    ...eyes(pair(16, 6), 3),
  ]
}

const dragon = (): Layer[] => {
  const spine: [number, number, number][] = [[62, -62, 2], [76, -36, 6], [70, -4, 10], [44, 10, 13], [24, 32, 14], [4, 58, 15], [-30, 64, 15], [-56, 42, 15], [-56, 10, 15], [-42, -18, 14]]
  const body = ribbon(spine)
  const back = spine.slice(1, -1).map(([x, y, h], i): Point => {
    const [a, b] = [spine[i], spine[i + 2]]
    const angle = Math.atan2(b[1] - a[1], b[0] - a[0])
    return [x + Math.sin(angle) * (h + 3), y - Math.cos(angle) * (h + 3)]
  })
  const head = blob([[-56, -34], [-46, -54], [-26, -60], [-8, -50], [14, -50], [24, -42], [18, -32], [-4, -30], [10, -22], [8, -13], [-14, -12], [-38, -14]])
  const horns = [ribbon([[-34, -54, 4], [-42, -72, 4], [-34, -84, 2]]), ribbon([[-24, -56, 4], [-24, -72, 4], [-12, -82, 2]])]
  const mane = blob([[-44, -64], [-66, -56], [-78, -34], [-76, -8], [-58, 4], [-40, -4], [-46, -30]], outward(-20, -34))
  const pearl = oval(38, -42, 13)
  return [
    bed('greenRadish', around(), [body, head, mane, pearl]),
    { of: 'ginger', at: line(back, 8).map(([x, y, a = 0]): Spot => [x, y, a + 1]), size: 0.6, up: 0.14 },
    { of: 'crackers', in: [body], gap: 6.6, size: 1.05, up: 0.1, stray: 0.15 },
    { of: 'ginger', in: [mane], gap: 5, size: 0.9, up: 0.16, stray: 0.15 },
    { of: 'radish', in: horns, gap: 3, size: 0.45, up: 0.28, stray: 0.1 },
    { of: 'crackers', in: [head], gap: 6, size: 0.95, up: 0.26 },
    { of: 'radish', at: [[-2, -28, 1.4], [6, -29, 1.4], [14, -31, 1.4]], size: 0.3, up: 0.44 },
    { of: 'carrot', at: [...line([[18, -52], [32, -62], [48, -62]], 9), ...line([[8, -14], [16, -2], [30, 0]], 9)], size: 0.6, up: 0.4 },
    ink([[15, -46]], 0.44, 1.5),
    { of: 'oil', at: [[38, -42]], size: 1.25, up: 0.2 },
    { of: 'pomelo', at: [[34, -46]], size: 0.4, up: 0.25 },
    ...eyes([[-20, -44]], 3.2, 0.44),
  ]
}

const snake = (): Layer[] => {
  const coil = ribbon(Array.from({ length: 20 }, (_, i): [number, number, number] => {
    const a = (200 + i * 38) * DEG
    const r = 66 - i * 2.75
    return [Math.cos(a) * r, Math.sin(a) * r * 0.96 + 6, i === 0 ? 1 : Math.min(9, 3 + i * 3)]
  }))
  const head = blob([[-14, 6], [-24, -14], [-20, -36], [0, -48], [20, -36], [24, -14], [14, 6]])
  return [
    { of: 'carrot', in: [oval(0, 0, 82, 82, 0, outward())], not: [oval(0, 2, 70)], gap: 5.4, size: 0.9, stray: 0.1 },
    { of: 'radish', in: [oval(0, 2, 70, 70, 0, around(0, 2))], not: [coil, head], gap: 5.6, size: 0.8 },
    { of: 'cucumber', in: [coil], gap: 4.6, size: 0.65, up: 0.1, stray: 0.14 },
    { of: 'oil', at: line(coil.outline.slice(24, coil.outline.length / 2).map(([x, y], i): Point => {
      const [u, v] = coil.outline[coil.outline.length - 25 - i]
      return [(x + u) / 2, (y + v) / 2]
    }), 17), size: 0.5, up: 0.2 },
    { of: 'greenRadish', in: [{ ...head, flow: outward(0, -34) }], gap: 4, size: 0.6, up: 0.36, stray: 0.15 },
    { of: 'lime', in: [oval(0, -34, 11, 7)], gap: 6, size: 0.8, up: 0.42 },
    { of: 'ginger', at: [[0, -56, 1.57], [-4, -68, 1.1], [4, -68, 2.04]], size: 0.6, up: 0.36 },
    ink([[-4, -40], [4, -40]], 0.54, 0.9),
    ...eyes(pair(13, -20), 3, 0.5),
  ]
}

const horse = (): Layer[] => {
  const head = blob([[14, -72], [6, -52], [-12, -42], [-34, -10], [-56, 18], [-56, 34], [-42, 42], [-26, 34], [-6, 22], [2, 44], [-10, 90], [62, 78], [60, 30], [44, -16], [28, -50]])
  const mane = ribbon([[4, -58, 7], [26, -58, 10], [46, -34, 13], [60, 0, 14], [68, 40, 13], [66, 74, 10]])
  // Down the nose, then down the neck.
  const coat = (x: number, y: number) => (x < 0 && y < 44 ? 2.3 : 1.75)
  const strands: Shape = { ...mane, flow: (x, y) => mane.flow!(x, y) - 0.7 }
  return [
    bed('cucumber', outward(), [head, mane]),
    { of: 'carrot', in: [{ ...head, flow: coat }], gap: 4.8, size: 0.8, up: 0.12, stray: 0.18 },
    { of: 'radish', in: [strands], gap: 4.6, size: 0.95, up: 0.26, stray: 0.2 },
    { of: 'radish', in: [ribbon([[-8, -36, 3], [-28, -10, 5], [-44, 10, 4]])], gap: 4, size: 0.5, up: 0.28, stray: 0.1 },
    { of: 'carrot', in: [blob([[14, -84], [22, -62], [14, -50], [6, -60]], () => 1.5)], gap: 3, size: 0.6, up: 0.38, stray: 0.1 },
    ink([[-50, 22]], 0.34, 1.7),
    ink(line([[-50, 36], [-40, 32], [-32, 32]], 3), 0.34),
    { of: 'ginger', at: [...line([[-34, 34], [-26, 14], [-20, -14]], 9), ...line([[-26, 14], [0, 14], [26, -8]], 9)], size: 0.6, up: 0.34 },
    ...eyes([[-8, -18]], 3.2, 0.34),
  ]
}

const goat = (): Layer[] => {
  const wool = Array.from({ length: 13 }, (_, i) => {
    const x = Math.cos((i / 13) * Math.PI * 2) * 41
    const y = Math.sin((i / 13) * Math.PI * 2) * 41 - 4
    return oval(x, y, 18, 18, 0, around(x, y))
  })
  const face = blob([[-25, -28], [0, -36], [25, -28], [27, 0], [15, 32], [0, 38], [-15, 32], [-27, 0]])
  const horns = both((s) => ribbon([[s * 14, -36, 9], [s * 30, -60, 9], [s * 56, -62, 8], [s * 70, -40, 7], [s * 62, -20, 5], [s * 50, -26, 3]]))
  const ear = (s: number, k: number) => blob(mirror(([[24, -20], [40, -20], [58, -2], [62, 16], [48, 12], [32, 2]] as Point[]).map(([x, y]) => [44 + (x - 44) * k, -2 + (y + 2) * k]), s), () => s * 0.75)
  return [
    bed('cucumber', outward(), [...wool, face, ...horns]),
    { of: 'radish', in: wool, not: [face], gap: 6.4, size: 0.75, up: 0.08, stray: 0.4 },
    { of: 'radish', in: [blob([[-9, 34], [9, 34], [6, 56], [0, 66], [-6, 56]], () => Math.PI / 2)], gap: 3.6, size: 0.7, up: 0.38, stray: 0.15 },
    { of: 'pomelo', in: [face], gap: 5.6, size: 0.95, up: 0.2 },
    { of: 'carrot', in: horns, gap: 4, size: 0.6, up: 0.26, stray: 0.14 },
    { of: 'pomelo', in: both((s) => ear(s, 1)), gap: 5.4, size: 0.9, up: 0.2 },
    { of: 'fish', in: both((s) => ear(s, 0.62)), gap: 6, size: 0.5, up: 0.32, scales: true },
    { of: 'grapefruit', in: both((s) => oval(s * 17, 11, 6)), gap: 5, size: 0.7, up: 0.36 },
    { of: 'spice', at: [[-4, 19], [4, 19], [0, 21], [0, 25], ...line([[-8, 27], [-4, 31], [0, 27], [4, 31], [8, 27]], 3)], size: 1.1, up: 0.42 },
    ...eyes(pair(12, -7), 2.7),
  ]
}

const monkey = (): Layer[] => {
  const head = oval(0, -4, 48, 50)
  const ears = both((s) => oval(s * 56, 0, 19, 21))
  const mask = blob([[0, -20], [16, -30], [32, -18], [30, 4], [36, 24], [20, 42], [0, 46], [-20, 42], [-36, 24], [-30, 4], [-32, -18], [-16, -30]])
  const banana = ribbon([[-34, 62, 3], [-18, 76, 8], [8, 80, 9], [32, 70, 7], [42, 58, 3]])
  return [
    bed('greenRadish', outward(), [head, ...ears, banana]),
    { of: 'carrot', in: ears.map((e, i) => ({ ...e, flow: outward(i ? -56 : 56, 0) })), gap: 4.6, size: 0.6, up: 0.06 },
    { of: 'grapefruit', in: both((s) => oval(s * 57, 0, 10, 12)), gap: 6, size: 0.8, up: 0.18 },
    { of: 'carrot', in: [{ ...head, flow: outward(0, 6) }], not: [mask], gap: 4.4, size: 0.7, up: 0.12 },
    { of: 'carrot', at: [[-6, -56, 1], [0, -58, 1.57], [6, -56, 2.1]], size: 0.8, up: 0.2 },
    { of: 'pomelo', in: [mask], gap: 5.8, up: 0.18 },
    ink([[-4, 12], [4, 12]], 0.38, 1.1),
    { of: 'plum', at: line([[-18, 24], [-9, 32], [0, 34], [9, 32], [18, 24]], 4), size: 0.26, up: 0.38 },
    { of: 'oil', in: [banana], gap: 5.6, size: 0.55, up: 0.12 },
    { of: 'spice', at: [[-35, 61], [43, 57]], size: 1.6, up: 0.2 },
    ...eyes(pair(15, -6), 3),
  ]
}

const rooster = (): Layer[] => {
  const body = blob([[-44, -48], [-30, -62], [-14, -52], [-8, -28], [14, -10], [44, -6], [42, 22], [18, 46], [-14, 46], [-38, 22], [-46, -8]], (x, y) => Math.atan2(y + 50, x + 30))
  const plumes: [IngredientId, Shape][] = [
    ['ginger', ribbon([[28, 0, 5], [36, -34, 9], [30, -66, 10], [16, -80, 5]])],
    ['oil', ribbon([[34, 2, 5], [54, -30, 8], [56, -58, 9], [46, -74, 4]])],
    ['carrot', ribbon([[38, 6, 5], [66, -16, 9], [78, -38, 9], [74, -54, 4]])],
    ['ginger', ribbon([[40, 12, 5], [68, 6, 8], [86, -10, 7]])],
  ]
  const legs = [line([[-6, 46], [-8, 74]], 7), line([[14, 46], [16, 74]], 7)]
  const feet = [-8, 16].flatMap((x): Spot[] => [[x - 7, 77, 0.3], [x, 79, 1.57], [x + 7, 77, -0.3]])
  return [
    bed('cucumber', outward(), [body, ...plumes.map((p) => p[1])]),
    ...plumes.map(([of, shape]): Layer => ({ of, in: [shape], gap: of === 'oil' ? 6 : 4.4, size: of === 'oil' ? 0.55 : 0.9, up: 0.12, stray: 0.1 })),
    { of: 'radish', in: [body], gap: 5, size: 0.75, up: 0.18, stray: 0.15 },
    { of: 'fish', in: [blob([[-10, 2], [14, 2], [36, 12], [22, 28], [2, 28], [-12, 16]], () => Math.PI)], gap: 7.5, size: 0.6, up: 0.3, scales: true },
    { of: 'grapefruit', in: [oval(-42, -64, 6, 7), oval(-31, -70, 7, 8), oval(-20, -65, 6, 7), oval(-45, -30, 5, 9)], gap: 5, size: 0.8, up: 0.26 },
    { of: 'crackers', at: [[-51, -47, 0.3], [-57, -45, 0.2]], size: 0.9, up: 0.28 },
    { of: 'carrot', at: legs.flat(), size: 0.8, up: 0.16 },
    { of: 'carrot', at: feet, size: 0.7, up: 0.18 },
    ...eyes([[-33, -48]], 2.5, 0.34),
  ]
}

const dog = (): Layer[] => {
  const head = blob([[0, -46], [28, -40], [42, -12], [38, 18], [24, 40], [0, 48], [-24, 40], [-38, 18], [-42, -12], [-28, -40]], outward(0, 6))
  const ears = both((s) => blob(mirror([[24, -46], [44, -46], [62, -22], [66, 12], [56, 30], [42, 16], [36, -14]], s)))
  const patch = oval(17, -8, 15, 18, 0.2)
  return [
    bed('cucumber', outward(), [head, ...ears]),
    { of: 'radish', in: [head], not: [patch], gap: 4.8, size: 0.75, up: 0.12 },
    { of: 'carrot', in: ears.map((e, i) => ({ ...e, flow: () => (i ? 1.75 : 1.4) })), gap: 4.2, size: 0.7, up: 0.24, stray: 0.16 },
    { of: 'carrot', in: [{ ...patch, flow: outward(0, 6) }], gap: 4, size: 0.5, up: 0.16 },
    { of: 'grapefruit', in: [blob([[-9, 34], [9, 34], [9, 50], [0, 58], [-9, 50]])], gap: 5, size: 0.8, up: 0.26 },
    ink([[0, 12]], 0.36, 3.4),
    ink(line([[-18, 26], [-10, 32], [0, 24], [10, 32], [18, 26]], 3), 0.38, 1.2),
    { of: 'ginger', in: [ribbon([[-34, 56, 4], [-14, 66, 5], [14, 66, 5], [34, 56, 4]])], gap: 4, size: 0.7, up: 0.12, stray: 0.1 },
    { of: 'oil', at: [[0, 70]], size: 0.8, up: 0.26 },
    ...eyes(pair(17, -8), 3),
  ]
}

const pig = (): Layer[] => {
  const head = oval(0, 4, 54, 48)
  const ears = both((s) => blob(mirror([[18, -40], [34, -66], [54, -62], [56, -38], [46, -18]], s)))
  const snout = oval(0, 18, 20, 14)
  return [
    bed('greenRadish', outward(), [head, ...ears]),
    { of: 'grapefruit', in: [head], gap: 6, up: 0.12, colors: [1] },
    { of: 'grapefruit', in: ears, gap: 6, up: 0.2 },
    { of: 'ginger', in: [{ ...snout, flow: () => 0 }], gap: 4.4, size: 0.6, up: 0.28, stray: 0.1, colors: [0] },
    ink([[-7, 18], [7, 18]], 0.4, 2),
    { of: 'fish', at: [[-38, 20, 0.2], [38, 20, -0.2]], size: 0.5, up: 0.26, colors: [0] },
    { of: 'plum', at: line([[-14, 38], [0, 44], [14, 38]], 4), size: 0.24, up: 0.32 },
    ...eyes(pair(24, -6), 2.9, 0.3),
  ]
}

// ---- More favourites ----

const peacock = (): Layer[] => {
  const C: Point = [0, 46]
  const fan = (inner: number, outer: number): Shape => {
    const arc = (r: number) => Array.from({ length: 50 }, (_, i): Point => [Math.cos((172 + i * 4) * DEG) * r, C[1] + Math.sin((172 + i * 4) * DEG) * r])
    return { outline: [...arc(outer), ...arc(inner).reverse()], flow: outward(...C) }
  }
  const spots = (n: number, from: number, to: number, r: number) =>
    Array.from({ length: n }, (_, i): Point => {
      const a = (from + ((to - from) * i) / (n - 1)) * DEG
      return [Math.cos(a) * r, C[1] + Math.sin(a) * r]
    })
  const dots = [...spots(9, 206, 334, 100), ...spots(8, 204, 336, 73)]
  const rings = dots.map(([x, y]) => oval(x, y, 8))
  const body = ribbon([[0, 74, 9], [0, 58, 16], [0, 40, 15], [0, 22, 8], [0, 4, 8]])
  return [
    { of: 'cucumber', in: [fan(80, 132)], not: rings, gap: 5.6, stray: 0.1 },
    { of: 'greenRadish', in: [fan(54, 84)], not: rings, gap: 5.2, up: 0.05, stray: 0.1 },
    { of: 'carrot', in: [fan(14, 58)], not: [body], gap: 5, up: 0.1, stray: 0.1 },
    { of: 'crackers', in: rings, gap: 6.4, size: 0.9, up: 0.12 },
    { of: 'pepper', at: dots, size: 2, up: 0.27, colors: [0] },
    { of: 'fish', in: [blob([[-74, 62], [-40, 60], [0, 66], [40, 60], [74, 62], [50, 82], [0, 92], [-50, 82]])], gap: 9, size: 0.75, up: 0.08, scales: true },
    { of: 'cucumber', in: [body, oval(0, 0, 10, 10, 0, () => Math.PI / 2)], gap: 3.8, size: 0.55, up: 0.28, stray: 0.14, colors: [0] },
    { of: 'coriander', at: line([[-7, -16], [0, -20], [7, -16]], 6), size: 0.7, up: 0.3 },
    { of: 'oil', at: [[0, 8]], size: 0.35, up: 0.44 },
    { of: 'radish', at: pair(5, 0), size: 0.16, up: 0.38 },
    ...eyes(pair(5.5, 0), 1.5, 0.42),
  ]
}

const merlion = (): Layer[] => {
  const body = ribbon([[8, -8, 20], [14, 16, 22], [6, 38, 19], [-14, 54, 14], [-34, 52, 9], [-42, 38, 6]])
  const mane = blob([[-14, -80], [14, -84], [40, -70], [54, -42], [48, -10], [30, 12], [6, 10], [-6, -8], [-10, -40], [-24, -62]], (x, y) => Math.atan2(y + 34, x + 4) + 0.5)
  const face = blob([[-16, -62], [4, -68], [22, -56], [24, -34], [14, -14], [-4, -8], [-18, -10], [-22, -17], [-10, -25], [-22, -30], [-36, -34], [-38, -45], [-26, -51]])
  const sea = blob([[-86, 44], [-64, 58], [-40, 66], [-10, 72], [24, 62], [52, 52], [84, 36], [80, 60], [50, 86], [0, 96], [-50, 84], [-80, 60]], (x) => Math.sin(x / 9) * 0.6)
  return [
    { of: 'cucumber', in: [sea], gap: 5, size: 0.9, up: 0.12, stray: 0.15 },
    { of: 'greenRadish', in: [ribbon([[-14, -23, 3], [-40, -22, 5], [-61, -8, 6], [-73, 16, 7], [-75, 42, 9]])], gap: 3.6, size: 0.8, up: 0.16, stray: 0.1 },
    { of: 'fish', in: [{ ...body, flow: (x, y) => body.flow!(x, y) + Math.PI }], not: [mane], gap: 7.5, size: 0.65, up: 0.16, scales: true },
    { of: 'ginger', in: [ribbon([[-42, 40, 4], [-56, 30, 8], [-60, 14, 7]]), ribbon([[-41, 38, 4], [-34, 24, 7], [-38, 10, 6]])], gap: 3.8, size: 0.9, up: 0.24, stray: 0.12 },
    { of: 'carrot', in: [mane], not: [face], gap: 4.4, size: 0.9, up: 0.24, stray: 0.16 },
    { of: 'pomelo', in: [face], gap: 5, size: 0.85, up: 0.36 },
    { of: 'fish', at: [[16, -58, -1], [19, -54, -1]], size: 0.45, up: 0.52 },
    ink([[-35, -43]], 0.5, 1.9),
    ink(line([[-18, -53], [-10, -55], [-1, -52]], 3), 0.52),
    { of: 'coriander', in: [oval(68, 26, 11)], gap: 5, up: 0.2 },
    ...eyes([[-9, -44]], 2.6, 0.5),
  ]
}

const otter = (): Layer[] => {
  const body = blob([[-20, -14], [20, -14], [31, 14], [30, 44], [16, 62], [-16, 62], [-30, 44], [-31, 14]])
  const head = blob([[-30, -34], [-20, -58], [0, -65], [20, -58], [30, -34], [22, -14], [0, -6], [-22, -14]])
  const tail = ribbon([[20, 52, 10], [44, 62, 8], [62, 52, 6], [70, 34, 3]])
  const muzzle = blob([[-14, -30], [0, -34], [14, -30], [15, -20], [0, -13], [-15, -20]])
  return [
    bed('greenRadish', waves, [body, head, tail]),
    { of: 'carrot', in: [{ ...body, flow: (x) => Math.PI / 2 - x * 0.012 }, tail], gap: 5, size: 0.75, up: 0.12, stray: 0.16 },
    { of: 'carrot', in: [{ ...head, flow: outward(0, -26) }, ...both((s) => oval(s * 27, -58, 8))], gap: 4.6, size: 0.55, up: 0.2 },
    { of: 'sesame', in: [blob([[-15, 0], [15, 0], [19, 26], [12, 50], [-12, 50], [-19, 26]])], gap: 4, size: 1.7, up: 0.28 },
    { of: 'sesame', in: [muzzle], gap: 3.6, size: 1.6, up: 0.36 },
    { of: 'fish', in: [{ ...ribbon([[-40, 14, 3], [-28, 14, 9], [-6, 14, 12], [14, 14, 8], [25, 14, 3], [40, 14, 13]]), flow: () => Math.PI }], gap: 6.5, size: 0.5, up: 0.38, scales: true },
    { of: 'carrot', in: both((s) => oval(s * 12, 23, 7, 6, 0, () => Math.PI / 2)), gap: 3, size: 0.4, up: 0.48 },
    ink([[0, -30]], 0.5, 2.4),
    ink([[-29, 11]], 0.52, 1.1),
    whiskers('radish', 25, -22, 0.7, 0.48),
    { of: 'coriander', in: [oval(-62, -38, 11), oval(62, -44, 10), oval(-66, 40, 12)], gap: 5, up: 0.12 },
    ...eyes(pair(13, -42), 2.6, 0.42),
  ]
}

const orchid = (): Layer[] => {
  const petal = (angle: number, long: number, wide: number): Shape => {
    const [c, s] = [Math.cos(angle * DEG), Math.sin(angle * DEG)]
    const at = (x: number, y: number): Point => [x * c - y * s, x * s + y * c - 4]
    return blob([at(8, 0), at(long * 0.35, wide * 0.8), at(long * 0.7, wide), at(long, wide * 0.4), at(long * 1.02, -wide * 0.2), at(long * 0.75, -wide), at(long * 0.35, -wide * 0.8)], outward(0, -4))
  }
  const back = [petal(-90, 74, 22), petal(38, 72, 19), petal(142, 72, 19)]
  const front = [petal(-18, 74, 31), petal(198, 74, 31)]
  const lip = blob([[-8, 4], [8, 4], [20, 22], [24, 44], [10, 54], [0, 48], [-10, 54], [-24, 44], [-20, 22]], () => -Math.PI / 2)
  return [
    bed('cucumber', outward(), [...back, ...front, lip]),
    { of: 'ginger', in: back, gap: 4.8, up: 0.1, stray: 0.1 },
    { of: 'grapefruit', in: front, gap: 5.8, up: 0.2, stray: 0.15 },
    { of: 'radish', in: [petal(-18, 42, 9), petal(198, 42, 9)], gap: 4.4, size: 0.7, up: 0.34, stray: 0.1 },
    { of: 'fish', in: [lip], gap: 8, size: 0.62, up: 0.32, scales: true },
    { of: 'oil', in: [oval(0, 18, 9, 11)], gap: 6, size: 0.7, up: 0.46 },
    { of: 'crackers', in: [oval(0, -3, 9)], gap: 5, size: 0.8, up: 0.4 },
    { of: 'spice', at: [-1, 0, 1].flatMap((s) => line([[s * 12, 32], [s * 14, 42]], 3)), size: 1.1, up: 0.5 },
  ]
}

// ---- For low scores ----

/** The usual way to serve it: a heap of each around the edge, with the fish in the middle. */
const classic = (): Layer[] => {
  const heaps: [IngredientId, number, number][] = [
    ['carrot', 5, 0.85], ['radish', 5, 0.85], ['cucumber', 5, 0.85], ['crackers', 6.4, 1],
    ['carrot', 5, 0.85], ['greenRadish', 5, 0.85], ['ginger', 5, 0.95], ['pomelo', 6.4, 1],
  ]
  const fish = oval(0, 0, 25)
  return [
    ...heaps.flatMap(([of, gap, size], i): Layer[] => {
      const angle = (i * 45 - 90) * DEG
      const at = (r: number) => [Math.cos(angle) * r, Math.sin(angle) * r] as const
      // A smaller one on top makes it a heap.
      return [oval(...at(54), 27, 20, angle, () => angle), oval(...at(52), 17, 12, angle, () => angle)]
        .map((shape, top) => ({ of, in: [shape], gap, size, up: top * 0.13, stray: 0.4 }))
    }),
    { of: 'fish', in: [{ ...fish, flow: around() }], gap: 9, size: 0.85, up: 0.16, scales: true },
    { of: 'coriander', in: [oval(0, 0, 8)], gap: 5, up: 0.3 },
    { of: 'sesame', in: heaps.map((_, i) => oval(Math.cos(i * 45 * DEG) * 52, Math.sin(i * 45 * DEG) * 52, 15)), gap: 11, up: 0.27 },
  ]
}

/** The fancy way to serve it: neat rings around a rose of sliced fish. */
const rose = (): Layer[] => {
  const ring = (of: IngredientId, r: number, wide: number, more: Partial<Layer> = {}): Layer =>
    ({ of, in: [{ ...oval(0, 0, r + wide), flow: outward() }], not: [oval(0, 0, r - wide)], gap: 5, size: 0.8, stray: 0.12, ...more })
  // Each round of slices leans on the one inside it, and sits between its petals.
  const petals = (count: number, r: number, size: number, up: number, color: number): Layer => ({
    of: 'fish',
    at: Array.from({ length: count }, (_, i): Spot => {
      const a = ((i + color / 2) / count) * Math.PI * 2
      return [Math.cos(a) * r, Math.sin(a) * r, a + Math.PI / 2 + 0.2]
    }),
    size, up, colors: [color],
  })
  const dots = (count: number, r: number) =>
    Array.from({ length: count }, (_, i): Spot => [Math.cos((i / count) * Math.PI * 2) * r, Math.sin((i / count) * Math.PI * 2) * r, (i / count) * Math.PI * 2])
  return [
    ring('cucumber', 77, 8),
    ring('radish', 63, 8, { up: 0.08 }),
    ring('carrot', 49, 8, { up: 0.16 }),
    { of: 'crackers', at: dots(16, 71), up: 0.26 },
    { of: 'coriander', in: [oval(0, 0, 41)], not: [oval(0, 0, 32)], gap: 5, up: 0.27 },
    { of: 'fish', in: [{ ...oval(0, 0, 26), flow: around() }], gap: 8, up: 0.2, colors: [0] },
    petals(9, 28, 1.15, 0.36, 1),
    petals(8, 20, 0.95, 0.44, 0),
    petals(6, 12.5, 0.8, 0.52, 1),
    petals(5, 6, 0.55, 0.6, 0),
    petals(3, 2, 0.32, 0.67, 1),
    { of: 'sesame', in: [oval(0, 0, 66)], not: [oval(0, 0, 44)], gap: 12, up: 0.3 },
  ]
}

const ZODIAC = { rat, ox, tiger, rabbit, dragon, snake, horse, goat, monkey, rooster, dog, pig }
const SPECIAL = { peacock, merlion, otter, orchid }
/** What the plates can turn into. */
export const DESIGNS = { ...ZODIAC, ...SPECIAL, classic, rose }
export type DesignId = keyof typeof DESIGNS
/** Pictures come with sparkles. The plates for lower scores don't. */
export const isPicture = (id?: DesignId) => !!id && id !== 'classic' && id !== 'rose'

/**
 * The better the score, the rarer the design. A score of 0 gets none. Plates only
 * share a design when more players earn an extra-special one than there are.
 */
export function pickDesigns(scores: number[], random = Math.random): (DesignId | undefined)[] {
  const zodiac = shuffle(Object.keys(ZODIAC) as DesignId[], random)
  const special = shuffle(Object.keys(SPECIAL) as DesignId[], random)
  let z = 0
  let s = 0
  return scores.map((score) => {
    if (score >= SPECIAL_SCORE) return special[s++ % special.length]
    if (score >= ZODIAC_SCORE) return zodiac[z++ % zodiac.length]
    if (score >= ROSE_SCORE) return 'rose'
    return score ? 'classic' : undefined
  })
}
