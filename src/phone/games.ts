import { BakKwaPhone } from '../games/bak-kwa/phone'
import { CheckoutPhone } from '../games/checkout/phone'
import { FuPhone } from '../games/fu/phone'
import { HuPhone } from '../games/hu/phone'
import { KopiPhone } from '../games/kopi/phone'
import { LoHeiPhone } from '../games/lo-hei/phone'
import { PaintPhone } from '../games/paint-the-stop/phone'
import { SnapPhone } from '../games/snap/phone'
import { SteamPhone } from '../games/steamboat/phone'
import type { GameId } from '../shared/games'
import type { PhoneGame, PhoneScreen } from './game'

/** The phone's side of every minigame. */
export const phoneGames = (host: PhoneScreen): Record<GameId, PhoneGame> => ({
  'lo-hei': new LoHeiPhone(host),
  'bak-kwa': new BakKwaPhone(host),
  'hu': new HuPhone(host),
  'fu': new FuPhone(host),
  'steamboat': new SteamPhone(host),
  'kopi': new KopiPhone(host),
  'snap': new SnapPhone(host),
  'checkout': new CheckoutPhone(host),
  'paint-the-stop': new PaintPhone(host),
})
