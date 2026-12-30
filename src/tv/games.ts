import { bakKwa } from '../games/bak-kwa/tv'
import { checkout } from '../games/checkout/tv'
import { fu } from '../games/fu/tv'
import { hu } from '../games/hu/tv'
import { kopi } from '../games/kopi/tv'
import { loHei } from '../games/lo-hei/tv'
import { paintTheStop } from '../games/paint-the-stop/tv'
import { snap } from '../games/snap/tv'
import { steamboat } from '../games/steamboat/tv'
import type { GameId } from '../shared/games'
import type { TvGame } from './minigame'

/** The TV's side of every minigame. */
export const TV_GAMES: Record<GameId, TvGame> = {
  'lo-hei': loHei,
  'bak-kwa': bakKwa,
  'hu': hu,
  'fu': fu,
  'steamboat': steamboat,
  'kopi': kopi,
  'snap': snap,
  'checkout': checkout,
  'paint-the-stop': paintTheStop,
}
