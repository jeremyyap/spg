import type { TvGame } from '../../tv/minigame'
import { SoupOpera, SteamTutorial } from './game'
import { tableFor } from './rules'
import { SteamScene } from './scene'

export const steamboat: TvGame<SteamScene> = {
  rules: ['Two teams, one pot.', 'Shout for the food you want.', 'Scoop it when it floats.'],
  tie: 'Equal scores go to the team that scooped more food fresh.',
  tableFor,
  scene: (renderer) => new SteamScene(renderer),
  tutorial: ({ seats, send }) => new SteamTutorial(seats, send),
  play: ({ seats, scene, sound, send }, root, onDone) => new SoupOpera(seats, scene, sound, root, send, onDone),
}
