export interface Food {
  name: string
  /** How long it takes to float up, in ms. After twice as long in the pot anyone can throw it out, and after three times it is soggy. */
  cook: number
}

/** Four foods for each cooking time. Thin things are quick, as at home. */
export const FOODS = {
  beef: { name: 'Beef', cook: 1500 },
  cabbage: { name: 'Cabbage', cook: 1500 },
  crabstick: { name: 'Crabstick', cook: 1500 },
  luncheon: { name: 'Luncheon meat', cook: 1500 },
  prawn: { name: 'Prawn', cook: 2000 },
  tofu: { name: 'Tofu', cook: 2000 },
  taupok: { name: 'Tau pok', cook: 2000 },
  noodles: { name: 'Noodles', cook: 2000 },
  fishball: { name: 'Fishball', cook: 2500 },
  meatball: { name: 'Meatball', cook: 2500 },
  cuttlefish: { name: 'Cuttlefish ball', cook: 2500 },
  mushroom: { name: 'Mushroom', cook: 2500 },
  corn: { name: 'Corn', cook: 3000 },
  lotus: { name: 'Lotus root', cook: 3000 },
  egg: { name: 'Egg', cook: 3000 },
  dumpling: { name: 'Dumpling', cook: 3000 },
} satisfies Record<string, Food>

export type FoodId = keyof typeof FOODS
export const FOOD_IDS = Object.keys(FOODS) as FoodId[]
export const foodName = (id: FoodId) => FOODS[id].name
