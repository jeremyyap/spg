# SPG

Read "Add a minigame" and "Shared parts" in README.md before you build or change a minigame.

- Build a new minigame from the shared parts below. Write your own version of one only if the game really needs something else, and say why in a comment.
- A game never imports from another game's folder (`src/games/games.test.ts` checks this). When a second game needs something, move it to `src/tv`, `src/phone` or `src/shared`, use it in both, and add it to "Shared parts" in README.md and to the table below.
- Several games use each shared part. After changing one, play all of them, not only yours.
- Before you push: `npm test` and `npm run build`.

| The game needs | Use |
| --- | --- |
| A part of the TV for every player | `SplitScene` in `src/tv/split.ts`, with `PlayerLabels` in `src/tv/labels.ts` over it |
| One scene for everyone, with player cards along the bottom | `PlayerCards` in `src/tv/players.ts` |
| The minute: clock, "Time's up", late messages, results | `Minute` in `src/tv/minute.ts` |
| The top bar, a bar for one turn, "Hand 1 of 6" | `GameBar`, `TimeBar`, `TurnCount` in `src/tv/clock.ts` |
| Words that jump up, such as "Perfect! +3" | `PopUp` in `src/tv/pop.ts` |
| A tutorial with a Ready button | `TutorialInfo` in `src/tv/tutorial.ts` |
| Something next to the ranking, or "Show on TV" | `Review` in `src/tv/minigame.ts` |
| Teams | `team` in `Result` and `tableFor`, in `src/tv/minigame.ts` |
| Buttons to press in time on the phone | `ButtonPad` and `TimedRound` in `src/phone/round.ts` |
| Shake, tip, swipe, chop, pinch, circle | `gestureFor` in `src/phone/gestures.ts` |
| "Look up" on the phones | Send `{ t: 'look-up' }`. `Minute` does this at the end |
| Painted textures, moving values, splitting the screen | `paint`, `damp`, `cell` in `src/tv/stage.ts` |
| Shuffle, clamp, smooth, random numbers | `src/shared/maths.ts` |
| Small SVG pictures | `svg` in `src/shared/svg.ts` |
