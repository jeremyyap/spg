export interface Food {
  name: string
  /** How long it takes to float up, in ms. Thin things are quick, as at home. */
  cook: number
}

export const FOODS = {
  prawn: { name: 'Prawn', cook: 2250 },
  fishball: { name: 'Fishball', cook: 2500 },
  tofu: { name: 'Tofu', cook: 2250 },
  mushroom: { name: 'Mushroom', cook: 2500 },
  corn: { name: 'Corn', cook: 3000 },
  cabbage: { name: 'Cabbage', cook: 2250 },
  crabstick: { name: 'Crabstick', cook: 2250 },
  dumpling: { name: 'Dumpling', cook: 2750 },
  beef: { name: 'Beef', cook: 2000 },
  egg: { name: 'Egg', cook: 2750 },
  noodles: { name: 'Noodles', cook: 2500 },
  lotus: { name: 'Lotus root', cook: 3000 },
  // These two turn up late, so that "Ball!" isn't enough any more.
  meatball: { name: 'Meatball', cook: 2500 },
  cuttlefish: { name: 'Cuttlefish ball', cook: 2500 },
} satisfies Record<string, Food>

export type FoodId = keyof typeof FOODS
export const foodName = (id: FoodId) => FOODS[id].name
export const LATE_FOODS = ['meatball', 'cuttlefish'] as const satisfies readonly FoodId[]
/** On the table from the start of a full game. */
export const FIRST_FOODS = (Object.keys(FOODS) as FoodId[]).filter((f) => !(LATE_FOODS as readonly FoodId[]).includes(f))
export const isBall = (f: FoodId) => f === 'fishball' || f === 'meatball' || f === 'cuttlefish'
