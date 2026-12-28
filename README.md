# SPG: Singapore Party Games

A 3D party game for a TV or laptop, with phones as the controllers. The minigames so far are **Lo Hei** and **Bak Kwa Grill**. Each one starts with a tutorial that waits until everyone is ready, then plays for a minute.

## Lo Hei

Everyone makes their own plate of yusheng. The TV shows all the plates side by side.

It starts with a tutorial. The TV shows the controls, everyone tries them on their phone, and the game begins when everyone has tapped Ready. Then it plays for a minute, like every minigame.

1. **Prepare, 30 seconds.** Everyone gets the same ingredients in the same order. Copy the moves on your phone to prepare each one, for a point each. The phone shows the ingredient, and only shows the move after 2 seconds without progress, so remembering the moves is faster. No new ingredient comes up in the last half second. It also shows which ingredient comes next.
2. **Plate, 20 seconds.** Tap the ingredient that the TV shows, for a point each. The phone shows 9 of the 17 ingredients, and each one asked for is swapped for a new one in the same spot. The fish is always asked for. A wrong tap locks you out for half a second.
3. **Reveal, 5 seconds.** A puff of smoke covers each plate, and your score decides what comes out: from 30 points a peacock, merlion, otter or orchid, from 20 one of the 12 zodiac animals, from 10 a salmon rose, and below that a classic lo hei. The last two come without sparkles. A score of 0 leaves the plate empty. Plates only share a design when more than four players reach 30.
4. **Toss, 5 seconds.** Shake! No points, just luck.

The most points wins, and a tie goes to the faster plater.

| Ingredient | Action | On a phone without motion |
| --- | --- | --- |
| Carrot, white radish, green radish, cucumber | Grate: move the phone side to side | Rub side to side |
| Peanuts | Pound: move the phone up and down | Rub up and down |
| Plum sauce, oil | Pour: tip the phone over, to either side | Press and hold |
| Raw fish | Slice: swipe across | |
| Lime | Squeeze: pinch three times with one hand | |
| Golden crackers | Open: spread a thumb and finger three times | |
| Pomelo, grapefruit | Peel: draw a circle | |
| Coriander | Chop: swipe down or up, three times | |

Five-spice, pepper, pickled ginger and sesame come ready to use, so they only appear when plating. It seats up to 8. Someone playing alone gets a bot. To see a full table on your own, open the TV page with `/?seats=8` and bots take the empty places.

## Bak Kwa Grill

Your phone is the slice of bak kwa. Hold it flat and sideways so that its words face you, with a hand on each end, and flip it the way the TV says: forward (away from you), back (towards you), left or right. For left and right, let go with one hand and grab the other end. When a slice is done, the TV says to lift it off the grill. Practice slices keep coming until everyone is ready.

- Flip when the edges glow gold. Perfect is worth 2 points, a little early or late is worth 1, and raw or burnt is worth 0. The glow fades as the time for perfect runs out, and the meat turns dark a moment later.
- A wrong flip scores nothing, and the slice moves on to its next step.
- Each slice needs 1 to 3 flips, and you don't know how many. Everyone gets the same slices in the same order.
- Thin slices cook fast, thick ones a little slower, and sugary ones are perfect for only a moment. The meat changes colour before the glow: not at all on thin slices, once on normal and sugary ones, and twice on thick ones. The wait for the glow also varies a little from side to side, the same for everyone.
- How fast you flip is never measured. The time counts from when the phone starts to move, so slow and safe scores the same.

The most points after a minute wins, and a tie goes to whoever had more perfect sides. A phone that can't feel itself turning swipes to flip and taps to lift.

## Run it at home

Needs Node 22.19 or later.

```
npm install
npm run dev
```

Open the address marked "Local" on the big screen, then scan the QR code with phones on the same Wi-Fi. Over plain http, phone browsers don't share motion, so everyone gets the touch versions. To use motion, deploy it.

## Put it online

It runs on Cloudflare's free plan as one Worker, with one Durable Object per room.

```
npx cf auth login
npm run deploy
```

You only need to sign in once. The deploy prints the https address to open on the TV.

## Where things are

| Path | What it does |
| --- | --- |
| `worker/` | The relay. It passes messages between the TV and the phones and knows nothing about the games. |
| `src/tv/` | The big screen: room, lobby, results and sound. |
| `src/phone/` | The controller: joining, motion sensors and fingers. |
| `src/games/lo-hei/` | The minigame. |
| `src/tv/tutorial.ts` | The tutorial before every minigame. Each game supplies its own steps. |
| `src/games/bak-kwa/` | The other minigame. |
| `src/shared/` | Messages, ranking and party points, used by every game. |

To tune Lo Hei, change the times in `rules.ts`, the effort each action takes at the top of `gestures.ts`, and the ingredients in `ingredients.ts`. The pictures are in `designs.ts`, and `arrange.ts` lays them out.

To tune Bak Kwa Grill, change the cooking times in `rules.ts` and what counts as a flip or a lift at the top of `flips.ts`.

To add a minigame, list it in `src/shared/games.ts`, then give it a scene, a game and a tutorial in `src/tv/main.ts` and a phone side in `src/phone/main.ts`.

`npm test` checks the rules and the actions, and `npm run build` checks the types.
