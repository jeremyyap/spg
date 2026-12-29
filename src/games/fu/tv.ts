import type { TvGame } from '../../tv/minigame'
import { FuPractice, WhatTheFu } from './game'
import { FuScene } from './scene'

export const fu: TvGame<FuScene> = {
  rules: ['Your phone is the Fu paper.', 'Turn it until Fu is upside down.', 'Tap to stick it, straight.'],
  tie: 'Equal scores go to whoever hung more papers straight.',
  scene: (renderer) => new FuScene(renderer),
  tutorial: ({ seats, scene, sound, send }) => new FuPractice(seats, scene, sound, send),
  play: ({ seats, scene, sound, send }, root, onDone) => new WhatTheFu(seats, scene, sound, root, send, onDone),
}
