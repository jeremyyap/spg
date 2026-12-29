/** What the TV and the phones both need to know about each minigame. */
export const GAMES = {
  'lo-hei': { name: 'Lo Hei' },
  'bak-kwa': { name: 'Bak Kwa Grill' },
  'paint-the-stop': { name: 'Paint the Stop' },
} as const

export type GameId = keyof typeof GAMES
export const GAME_IDS = Object.keys(GAMES) as GameId[]
/** The game after this one, for buttons that switch. */
export const otherGame = (id: GameId) => GAME_IDS[(GAME_IDS.indexOf(id) + 1) % GAME_IDS.length]
