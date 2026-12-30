import type { Movement } from '../../phone/moves/gestures'

/** What a whole team does together. Yam seng always ends the game. */
export const MOVES = {
  turn: { title: 'Turn the table!', how: 'Swipe sideways', movement: 'swipe-sideways' },
  soup: { title: 'Top up the soup!', how: 'Tip your phone to pour', movement: 'tip' },
  stir: { title: 'Stir!', how: 'Draw circles', movement: 'circle' },
  boil: { title: 'Boiling over!', how: 'Tap fast', movement: 'tap' },
  yamseng: { title: 'Yam seng!', how: 'Raise your phone', movement: 'raise' },
} as const satisfies Record<string, { title: string; how: string; movement: Movement }>
export type Move = keyof typeof MOVES
/** These come in any order, at times that nobody knows. */
export const SURPRISES = ['soup', 'stir', 'boil'] as const satisfies readonly Move[]
