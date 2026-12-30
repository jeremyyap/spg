import type { TvGame } from '../../tv/minigame'
import { KopiOrder, kopiTutorial } from './game'
import { KopiScene } from './scene'

export const kopi: TvGame<KopiScene> = {
  rules: ['Take orders on your phone.', 'Make the drinks from memory.', 'Bigger trays are worth more.'],
  tie: 'Equal scores go to whoever got more drinks right.',
  scene: (renderer) => new KopiScene(renderer),
  tutorial: kopiTutorial,
  play: ({ seats, scene, sound, send }, root, onDone) => new KopiOrder(seats, scene, sound, root, send, onDone),
}
