import type { TvGame } from '../../tv/minigame'
import { CheckItOut, CheckoutPractice } from './game'
import { CheckoutScene } from './scene'

export const checkout: TvGame<CheckoutScene> = {
  rules: ['Your phone is the item.', 'Turn it to find the barcode.', 'Point it at the scanner.'],
  tie: 'Equal scores go to whoever got there first.',
  scene: (renderer) => new CheckoutScene(renderer),
  tutorial: ({ seats, scene, sound, send }) => new CheckoutPractice(seats, scene, sound, send),
  play: ({ seats, scene, sound, send }, root, onDone) => new CheckItOut(seats, scene, sound, root, send, onDone),
}
