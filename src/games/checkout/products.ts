/**
 * Something to do besides scanning: shake off the ice before the barcode can be read,
 * smooth out a packet, or raise a hand for beer after the scan.
 */
export type Extra = 'shake' | 'smooth' | 'raise'

export interface Product {
  name: string
  shape: 'box' | 'can' | 'packet' | 'bottle'
  extra?: Extra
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
  { ...box('Fish Balls', 1.3, 1.15, 0.75, '#2f8fd0', '#ffffff'), extra: 'shake' },
  { ...box('Frozen Prata', 1.35, 1.3, 0.7, '#c9302c', '#ffe08a'), extra: 'shake' },
  { ...can('Durian Ice Cream', 1.3, 0.95, '#f3dc6b', '#4f7f2a', '#35591a'), extra: 'shake' },
  { ...box('Prawn Crackers', 1.35, 1.6, 0.6, '#f07a3a', '#fff0c9'), shape: 'packet', extra: 'smooth' },
  { ...box('Fish Skin', 1.3, 1.55, 0.6, '#1d2f57', '#e9b949'), shape: 'packet', extra: 'smooth' },
  { ...box('Potato Chips', 1.35, 1.65, 0.65, '#d7a917', '#8f1d1d', '#6b1212'), shape: 'packet', extra: 'smooth' },
  { ...can('Lager', 0.85, 1.45, '#e9eef2', '#1f7a4d', '#14573a'), extra: 'raise' },
  { ...can('Stout', 0.72, 1.85, '#f2e6c8', '#1c1a1f', '#1c1a1f'), shape: 'bottle', extra: 'raise' },
]
