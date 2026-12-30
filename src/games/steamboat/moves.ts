/** What a whole team does together. Yam seng always ends the game. */
export const MOVES = {
  turn: { title: 'Turn the table!', how: 'Swipe sideways' },
  soup: { title: 'Top up the soup!', how: 'Tip your phone to pour' },
  stir: { title: 'Stir!', how: 'Draw circles' },
  boil: { title: 'Boiling over!', how: 'Tap fast' },
  photo: { title: 'Ah Ma’s taking a photo!', how: 'Freeze' },
  yamseng: { title: 'Yam seng!', how: 'Raise your phone' },
} as const
export type Move = keyof typeof MOVES
export const SURPRISES = ['turn', 'soup', 'stir', 'boil', 'photo'] as const satisfies readonly Move[]
