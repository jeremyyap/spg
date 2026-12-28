export const ACTIONS = ['grate', 'pound', 'pour', 'slice', 'squeeze', 'open', 'peel', 'chop'] as const
export type Action = (typeof ACTIONS)[number]

export interface Ingredient {
  name: string
  /** Missing for the ones that come ready to use. */
  action?: Action
  /** Said when this goes on the plate at a real lo hei. */
  blessing?: string
  /** What it looks like on the table once it is prepared. */
  pieces: { shape: 'box' | 'ball'; size: [number, number, number]; colors: number[]; count: number }
}

const shreds = (...colors: number[]): Ingredient['pieces'] =>
  ({ shape: 'box', size: [0.52, 0.055, 0.055], colors, count: 15 })
const sauce = (...colors: number[]): Ingredient['pieces'] =>
  ({ shape: 'ball', size: [0.2, 0.035, 0.2], colors, count: 9 })
const sacs = (...colors: number[]): Ingredient['pieces'] =>
  ({ shape: 'ball', size: [0.15, 0.07, 0.08], colors, count: 14 })

export const INGREDIENTS = {
  carrot: { name: 'Carrot', action: 'grate', blessing: '鸿运当头', pieces: shreds(0xf0701c, 0xf88a34) },
  radish: { name: 'White radish', action: 'grate', blessing: '风生水起', pieces: shreds(0xfffdf4, 0xf1efdf) },
  greenRadish: { name: 'Green radish', action: 'grate', blessing: '青春常驻', pieces: shreds(0x9fce7c, 0xc6e3a4) },
  cucumber: { name: 'Cucumber', action: 'grate', pieces: shreds(0x4f9e35, 0x8fcb5c) },
  peanuts: { name: 'Peanuts', action: 'pound', blessing: '金银满屋', pieces: { shape: 'ball', size: [0.07, 0.055, 0.06], colors: [0xc98f4e, 0xe0b173, 0xa86f35], count: 18 } },
  plum: { name: 'Plum sauce', action: 'pour', blessing: '甜甜蜜蜜', pieces: sauce(0xb5411f, 0xcc5a28) },
  oil: { name: 'Oil', action: 'pour', blessing: '财源广进', pieces: sauce(0xf5c92c, 0xffdc5a) },
  fish: { name: 'Raw fish', action: 'slice', blessing: '年年有余', pieces: { shape: 'box', size: [0.46, 0.045, 0.24], colors: [0xff7f5c, 0xff9a78], count: 9 } },
  lime: { name: 'Lime', action: 'squeeze', blessing: '大吉大利', pieces: sacs(0xc9e265, 0x9ecb3a) },
  crackers: { name: 'Golden crackers', action: 'open', blessing: '满地黄金', pieces: { shape: 'box', size: [0.19, 0.1, 0.15], colors: [0xe9a52e, 0xf6c04d], count: 12 } },
  pomelo: { name: 'Pomelo', action: 'peel', blessing: '大吉大利', pieces: sacs(0xfbe3a0, 0xfff0c4) },
  grapefruit: { name: 'Grapefruit', action: 'peel', blessing: '大吉大利', pieces: sacs(0xf2647a, 0xff8a94) },
  coriander: { name: 'Coriander', action: 'chop', pieces: { shape: 'box', size: [0.15, 0.03, 0.13], colors: [0x2f8a3b, 0x49a84d], count: 14 } },
  spice: { name: 'Five-spice', blessing: '五福临门', pieces: { shape: 'ball', size: [0.05, 0.03, 0.05], colors: [0x8a4b22, 0x6e3816], count: 24 } },
  pepper: { name: 'Pepper', blessing: '招财进宝', pieces: { shape: 'ball', size: [0.045, 0.03, 0.045], colors: [0x3a332e, 0x6b6058, 0xb9ad9d], count: 24 } },
  ginger: { name: 'Pickled ginger', pieces: { shape: 'box', size: [0.4, 0.05, 0.05], colors: [0xe23a5a, 0xf0627c], count: 14 } },
  sesame: { name: 'Sesame seeds', blessing: '生意兴隆', pieces: { shape: 'ball', size: [0.055, 0.03, 0.035], colors: [0xfff3cf, 0xe9d49a], count: 26 } },
} satisfies Record<string, Ingredient>

export type IngredientId = keyof typeof INGREDIENTS
export const ingredient = (id: IngredientId): Ingredient => INGREDIENTS[id]
export const ALL_INGREDIENTS = Object.keys(INGREDIENTS) as IngredientId[]
