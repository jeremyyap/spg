import type { TvGame } from '../../tv/minigame'
import { SnapPractice, SnapToIt } from './game'
import { SnapScene } from './scene'

export const snap: TvGame<SnapScene> = {
  rules: ['Your phone is the camera.', 'Line up friend and landmark.', 'Focus, and mind the photobombers.'],
  tie: 'Equal scores go to whoever took better photos.',
  scene: (renderer) => new SnapScene(renderer),
  tutorial: ({ seats, scene, sound, send }) => new SnapPractice(seats, scene, sound, send),
  play: ({ seats, scene, sound, send }, root, onDone) => new SnapToIt(seats, scene, sound, root, send, onDone),
}
