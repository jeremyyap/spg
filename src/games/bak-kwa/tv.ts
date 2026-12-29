import type { TvGame } from '../../tv/minigame'
import { BakKwa, BakKwaPractice } from './game'
import { BakKwaScene } from './scene'

export const bakKwa: TvGame<BakKwaScene> = {
  rules: ['Your phone is the meat. Use both hands.', 'Flip it the way the arrow points.', 'Go when the edges glow gold.'],
  tie: 'Equal scores go to whoever had more perfect sides.',
  scene: (renderer) => new BakKwaScene(renderer),
  tutorial: ({ seats, scene, sound, send }) => new BakKwaPractice(seats, scene, sound, send),
  play: ({ seats, scene, sound, send }, root, onDone) => new BakKwa(seats, scene, sound, root, send, onDone),
}
