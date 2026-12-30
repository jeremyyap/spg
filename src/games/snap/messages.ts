/** The camera, as [yaw, pitch, distance]. See `View` in rules.ts. */
export type Aim = [number, number, number]

export type SnapPhoneMsg =
  /** Where the camera of shot `n` is now, how many degrees it is out of focus, and how long ago the shot began, for the TV's live view. */
  | { t: 'snap-view'; n: number; v: Aim; f: number; ms: number }
  /** The photo of shot `n`. The TV decides what it's worth. */
  | { t: 'snap-photo'; n: number; v: Aim; f: number; ms: number }

export type SnapTvMsg =
  /**
   * Go on from shot `n` of the game with this seed. The phone deals the shots itself, so that
   * there is no wait between them. `left` is how long there is still to play, in ms, and the
   * practice has no end.
   */
  | { t: 'snap-go'; seed: number; n: number; left?: number }

/** For the player's own results: the shot, its points, how good it was from 0 to 100, and what to say about it. */
export type SnapMade = [n: number, scene: number, points: number, total: number, says: string]
