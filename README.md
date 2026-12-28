# SPG: Singapore Party Games

A 3D party game for a TV or laptop, with phones as the controllers. The first minigame is **Lo Hei**.

## Lo Hei

Everyone makes their own plate of yusheng. The TV shows all the plates side by side.

It starts with a tutorial. The TV shows the controls, everyone tries them on their phone, and the game begins when everyone has tapped Ready. Then it plays for 45 seconds, like every minigame.

1. **Prepare, 23 seconds.** Everyone gets the same ingredients in the same order. Copy the hand on your phone to prepare each one, for a point each.
2. **Plate, 12 seconds.** Tap the ingredient that the TV shows, for a point each. The phone shows 9 of the 17 ingredients, and each one asked for is swapped for a new one in the same spot. The fish is always asked for. A wrong tap locks you out for half a second.
3. **Reveal, 5 seconds.** A puff of smoke covers each plate, and the ingredients turn into a picture: one of the 12 zodiac animals, a peacock, a merlion, an otter or an orchid. No two plates get the same picture. A score below 10 gets a classic lo hei instead.
4. **Toss, 5 seconds.** Shake! No points, just luck.

The most points wins, and a tie goes to the faster plater.

| Ingredient | Action | On a phone without motion |
| --- | --- | --- |
| Carrot, white radish, green radish, cucumber | Grate: move the phone side to side | Rub side to side |
| Peanuts | Pound: move the phone up and down | Rub up and down |
| Plum sauce, oil | Pour: tip the phone over | Press and hold |
| Raw fish | Slice: swipe across | |
| Lime | Squeeze: pinch | |
| Golden crackers | Open: pull two fingers apart | |
| Pomelo, grapefruit | Peel: draw a circle | |
| Coriander | Chop: tap fast | |

Five-spice, pepper, pickled ginger and sesame come ready to use, so they only appear when plating. It seats up to 8. Someone playing alone gets a bot.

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
| `src/shared/` | Messages, ranking and party points, used by every game. |

To tune Lo Hei, change the times in `rules.ts`, the effort each action takes at the top of `gestures.ts`, and the ingredients in `ingredients.ts`. The pictures are in `designs.ts`, and `arrange.ts` lays them out.

`npm test` checks the rules and the actions, and `npm run build` checks the types.
