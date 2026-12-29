import type { TvGame } from '../../tv/minigame'
import { PaintTheStop, paintTutorial } from './game'
import { PaintScene } from './scene'

export const paintTheStop: TvGame<PaintScene> = {
  rules: ['The TV shows an MRT station.', 'Tap its lines on your phone.', 'Wrong lines cost a point.'],
  tie: 'Equal scores go to the faster painter.',
  scene: (renderer) => new PaintScene(renderer),
  tutorial: paintTutorial,
  play: ({ seats, scene, sound, send }, root, onDone) => {
    scene.hideSigns()
    return new PaintTheStop(seats, sound, root, send, onDone)
  },
}
