export interface Product {
  name: string
  shape: 'box' | 'can'
  /** Width, height and depth, or for a can its width twice and its height in the middle. */
  size: [number, number, number]
  /** The packet, a second colour for it, and its words. */
  color: string
  second: string
  ink: string
}

const box = (name: string, w: number, h: number, d: number, color: string, second: string, ink = '#ffffff'): Product =>
  ({ name, shape: 'box', size: [w, h, d], color, second, ink })
const can = (name: string, w: number, h: number, color: string, second: string, ink = '#ffffff'): Product =>
  ({ name, shape: 'can', size: [w, h, w], color, second, ink })

/** Everything with a barcode. None of these are real brands. */
export const PRODUCTS: readonly Product[] = [
  can('Kaya', 1.1, 1.15, '#7fa83a', '#f4d35e', '#1c1a1f'),
  box('Cream Crackers', 1.25, 1.35, 0.85, '#f2b632', '#c8321f', '#7a1710'),
  can('Sardines', 1.05, 1.35, '#d0342c', '#f7d84b'),
  box('Instant Mee', 1.5, 1.2, 0.8, '#e8622c', '#ffd23f'),
  box('Teabags', 1.35, 0.95, 0.95, '#1f6b4a', '#f0c95a'),
  can('Condensed Milk', 1.05, 1.1, '#f6f1e4', '#2b62b8', '#1d3f8f'),
  box('Curry Powder', 1, 1.45, 0.75, '#c2491d', '#f6b83c'),
  box('Chicken Rice Mix', 1.35, 1.1, 0.75, '#fff0c9', '#d7232b', '#a5141b'),
  box('Tissue', 1.55, 0.85, 0.95, '#6cbfe0', '#ffffff', '#12405c'),
  box('Washing Powder', 1.2, 1.45, 0.85, '#2857c4', '#ff7f3f'),
  can('Pineapple Tarts', 1.3, 1, '#c8191f', '#ffc83d'),
  box('Coconut Milk', 0.9, 1.5, 0.8, '#f7fbf6', '#3f9b56', '#22653a'),
]
