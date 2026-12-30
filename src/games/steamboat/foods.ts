export interface Food {
  name: string
  /** How long it takes to float up, in ms. Thin things are quick, as at home. */
  cook: number
}

export const FOODS = {
  prawn: { name: 'Prawn', cook: 3500 },
  fishball: { name: 'Fishball', cook: 4000 },
  tofu: { name: 'Tofu', cook: 3500 },
  mushroom: { name: 'Mushroom', cook: 4000 },
  corn: { name: 'Corn', cook: 5000 },
  cabbage: { name: 'Cabbage', cook: 3500 },
  crabstick: { name: 'Crabstick', cook: 3500 },
  dumpling: { name: 'Dumpling', cook: 4500 },
  beef: { name: 'Beef', cook: 3000 },
  egg: { name: 'Egg', cook: 4500 },
  noodles: { name: 'Noodles', cook: 4000 },
  lotus: { name: 'Lotus root', cook: 5000 },
  // These two turn up late, so that "Ball!" isn't enough any more.
  meatball: { name: 'Meatball', cook: 4000 },
  cuttlefish: { name: 'Cuttlefish ball', cook: 4000 },
} satisfies Record<string, Food>

export type FoodId = keyof typeof FOODS
export const foodName = (id: FoodId) => FOODS[id].name
export const LATE_FOODS = ['meatball', 'cuttlefish'] as const satisfies readonly FoodId[]
/** On the table from the start of a full game. */
export const FIRST_FOODS = (Object.keys(FOODS) as FoodId[]).filter((f) => !(LATE_FOODS as readonly FoodId[]).includes(f))
export const isBall = (f: FoodId) => f === 'fishball' || f === 'meatball' || f === 'cuttlefish'
