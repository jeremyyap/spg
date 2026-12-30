/** What a whole team does together. Yam seng always ends the game. */
export const MOVES = {
  turn: { title: 'Turn the table!', how: 'Swipe sideways' },
  soup: { title: 'Top up the soup!', how: 'Tip your phone to pour' },
  stir: { title: 'Stir!', how: 'Draw circles' },
  boil: { title: 'Boiling over!', how: 'Tap fast' },
  yamseng: { title: 'Yam seng!', how: 'Raise your phone' },
} as const
export type Move = keyof typeof MOVES
/** These come in any order, at times that nobody knows. */
export const SURPRISES = ['soup', 'stir', 'boil'] as const satisfies readonly Move[]
