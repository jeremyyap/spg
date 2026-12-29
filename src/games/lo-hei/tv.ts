import type { TvGame } from '../../tv/minigame'
import { LoHei } from './game'
import { LoHeiScene } from './scene'
import { loHeiTutorial } from './tutorial'

export const loHei: TvGame<LoHeiScene> = {
  rules: ['Prepare: copy the moves on your phone.', 'Plate: tap what the TV shows.', 'Toss: shake like it’s New Year.'],
  tie: 'Equal scores go to the faster plater.',
  scene: (renderer) => new LoHeiScene(renderer),
  tutorial: loHeiTutorial,
  play: ({ seats, scene, sound, send }, root, onDone) => new LoHei(seats, scene, sound, root, send, onDone),
}
