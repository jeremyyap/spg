import type { TvGame } from '../../tv/minigame'
import { Hu, huTutorial } from './game'
import { HuScene } from './scene'

export const hu: TvGame<HuScene> = {
  rules: ['Wait for the winning mahjong tile.', 'When it lands, press the doubles.', 'Four of a kind? Press Kong.'],
  tie: 'Equal scores go to whoever got more doubles right.',
  scene: (renderer) => new HuScene(renderer),
  tutorial: huTutorial,
  play: ({ seats, scene, sound, send }, root, onDone) => new Hu(seats, scene, sound, root, send, onDone),
}
