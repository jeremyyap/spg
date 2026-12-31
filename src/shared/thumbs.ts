import type { GameId } from './games'
import bakKwa from './thumbs/bak-kwa.jpg'
import checkout from './thumbs/checkout.jpg'
import fu from './thumbs/fu.jpg'
import hu from './thumbs/hu.jpg'
import kopi from './thumbs/kopi.jpg'
import loHei from './thumbs/lo-hei.jpg'
import paintTheStop from './thumbs/paint-the-stop.jpg'
import snap from './thumbs/snap.jpg'
import steamboat from './thumbs/steamboat.jpg'

/** A small picture of every minigame, 480 by 360, cut from its title card. */
export const THUMBS: Record<GameId, string> = {
  'lo-hei': loHei,
  'bak-kwa': bakKwa,
  'hu': hu,
  'fu': fu,
  'steamboat': steamboat,
  'kopi': kopi,
  'snap': snap,
  'paint-the-stop': paintTheStop,
  'checkout': checkout,
}
