import type { View } from './rules'

/** The middle of the picture, in metres above the ground. */
export const MIDDLE = 1.2

export type Setting = 'bay' | 'garden' | 'airport' | 'estate' | 'jewel' | 'hills'

/** One photo to take. How it looks is in `stage.ts`. */
export interface Scene {
  title: string
  /** The camera of the perfect photo. */
  right: View
  /** Where the landmark's own 0 seems to be then, in metres next to the friend, and how big its 1 is. */
  at: { x: number; y: number; size: number }
  setting: Setting
}

/** The camera at this height, 2 metres away. Whatever stands on the ground far away seems to stand at that height too. */
const from = (height: number): View => ({ yaw: 0, pitch: Math.asin((height - MIDDLE) / 2), distance: 2 })
const scene = (title: string, setting: Setting, height: number, x: number, size: number, y = height): Scene => ({ title, setting, right: from(height), at: { x, y, size } })

/** The first one is also the practice. */
export const SCENES = [
  scene('Drink from the Merlion', 'bay', 0.9, 0.21, 0.86),
  scene('Hold the Esplanade durian', 'bay', 1.13, 0.24, 0.52),
  scene('Toast with a Supertree', 'garden', 0.78, 0.24, 1.08),
  scene('Surf on Marina Bay Sands', 'bay', 0.44, 0, 1),
  scene('Ride the Singapore Flyer', 'bay', 0.42, 0.29, 0.6, 0.78),
  scene('Smash the ArtScience Museum', 'bay', 1.38, 0.35, 0.38),
  scene('Sing into the control tower', 'airport', 0.78, 0.05, 0.72),
  scene('Wear the National Stadium', 'bay', 1.35, 0, 0.7),
  scene('Shower at Jewel', 'jewel', 0.92, 0, 0.98),
  scene('Walk the dragon playground', 'estate', 0.5, 0.17, 0.56),
  scene('Carry a cable car', 'hills', 0.4, 0.1, 0.52, 0.52),
  scene('Lunch at The Hive', 'garden', 0.86, 0.24, 0.62),
]
