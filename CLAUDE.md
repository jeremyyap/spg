# SPG

Read "Add a minigame" and "Shared parts" in README.md before you build or change a minigame.

- Build a new minigame from the shared parts below. Write your own version of one only if the game really needs something else, and say why in a comment.
- A game never imports from another game's folder (`src/games/games.test.ts` checks this). When a second game needs something, move it to `src/tv`, `src/phone` or `src/shared`, use it in both, and add it to "Shared parts" in README.md and to the table below.
- Code that detects a move of the phone or a finger always goes in `src/phone/moves`, with a test, even if only one game uses it.
- Several games use each shared part. After changing one, play all of them, not only yours.
- A game with a fixed number of turns shows no clock, only which turn it is.
- Before you push: `npm test` and `npm run build`. A push to `main` goes live by itself, so only push there what is ready to play.

| The game needs | Use |
| --- | --- |
| A part of the TV for every player | `SplitScene` in `src/tv/split.ts`, with `PlayerLabels` in `src/tv/labels.ts` over it |
| One scene for everyone, with player cards along the bottom | `PlayerCards` in `src/tv/players.ts` |
| The minute: clock, "Time's up", late messages, results | `Minute` in `src/tv/minute.ts` |
| The top bar, a bar for one turn, "Hand 1 of 6" | `GameBar`, `TimeBar`, `TurnCount` in `src/tv/clock.ts` |
| Words that jump up, such as "Perfect! +3" | `PopUp` in `src/tv/pop.ts` |
| A tutorial with a Ready button | `TutorialInfo` in `src/tv/tutorial.ts` |
| Something next to the ranking, or "Show on TV" | `Review` in `src/tv/minigame.ts`, with `beside` in `src/tv/beside.ts` and `showReview` in `src/phone/review.ts` |
| A new game's picture, for the settings and votes | `src/shared/thumbs.ts`, 480 by 360 |
| Teams | `team` in `Result` and `tableFor`, in `src/tv/minigame.ts` |
| Buttons to press in time on the phone | `ButtonPad` and `TimedRound` in `src/phone/round.ts` |
| Shake, tip, raise, tap fast, swipe, cut, pinch, circle | `gestureFor` in `src/phone/moves/gestures.ts` |
| Flip the phone over, or lift it | `FlipReader` in `src/phone/moves/flips.ts` |
| Turn the phone like a steering wheel, or tip it away | `TurnReader` in `src/phone/moves/turning.ts` |
| Turn the phone freely, all the way round, like the thing in your hands | `PoseReader` in `src/phone/moves/pose.ts`, with a touch version |
| Tap or swipe while holding the phone, or drag a dial | `FingerReader`, `DialReader` in `src/phone/moves/fingers.ts` |
| Drag with one finger and pinch with two, for as long as they like | `PinchReader` in `src/phone/moves/fingers.ts` |
| How hard someone shakes | `ForceMeter` in `src/phone/moves/force.ts` |
| "Look up" on the phones | Send `{ t: 'look-up' }`. `Minute` does this at the end |
| Painted textures, moving values, splitting the screen | `paint`, `damp`, `cell` in `src/tv/stage.ts` |
| How something is turned, as a quaternion, without three.js | `src/shared/quat.ts` |
| Shuffle, clamp, smooth, random numbers | `src/shared/maths.ts` |
| Small SVG pictures | `svg` in `src/shared/svg.ts` |
