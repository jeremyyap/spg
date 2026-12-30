interface Info {
  name: string
  /** Finished, but waiting for the rest of its pack. The TV only offers it at `/?all`. */
  hidden?: boolean
}

/**
 * Every minigame, in the order the TV offers them. Each one describes the rest of
 * itself in its own folder: see `tv.ts` and `phone.ts` in `src/games/`.
 */
export const GAMES = {
  'lo-hei': { name: 'Lo-Prep' },
  'bak-kwa': { name: 'Bak Flip' },
  'hu': { name: 'Waiting for Hu' },
  'fu': { name: 'What the Fu' },
  'steamboat': { name: 'Soup Opera' },
  'kopi': { name: 'Kopi That' },
  'snap': { name: 'Snap To It' },
  'paint-the-stop': { name: 'Whose Line Is It' },
  'checkout': { name: 'Check Me Out' },
} satisfies Record<string, Info>

export type GameId = keyof typeof GAMES
export const ALL_GAME_IDS = Object.keys(GAMES) as GameId[]
export const GAME_IDS = ALL_GAME_IDS.filter((id) => !(GAMES[id] as Info).hidden)
/** The game after this one, for buttons that switch. */
export const otherGame = (id: GameId) => GAME_IDS[(GAME_IDS.indexOf(id) + 1) % GAME_IDS.length]
