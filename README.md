# SPG: Singapore Party Games

A 3D party game for a TV or laptop, with phones as the controllers. The first minigame is **Lo Hei**.

## Lo Hei

- Shake when they shout.
- The higher your toss, the more points you get, up to 100.
- Cross the red line and that toss scores zero. The line moves every toss.
- The highest total after 8 tosses wins. A tie goes to the best single toss.

Anyone whose phone can't share motion swipes up instead. It seats up to 8, and bots fill the table to 4.

## Run it at home

Needs Node 22.19 or later.

```
npm install
npm run dev
```

Open the address marked "Local" on the big screen, then scan the QR code with phones on the same Wi-Fi. Over plain http, phone browsers don't share motion, so everyone swipes. To shake, deploy it.

## Put it online

It runs on Cloudflare's free plan as one Worker, with one Durable Object per room.

```
npm run deploy
```

The first time, this asks you to sign in to Cloudflare. It then prints the https address to open on the TV.

## Where things are

| Path | What it does |
| --- | --- |
| `worker/` | The relay. It passes messages between the TV and the phones and knows nothing about the games. |
| `src/tv/` | The big screen: room, lobby, results and sound. |
| `src/phone/` | The controller: joining, shaking and swiping. |
| `src/games/lo-hei/` | The minigame. `rules.ts` holds every number worth tuning. |
| `src/shared/` | Messages, ranking and party points, used by every game. |

`npm test` checks the rules and `npm run build` checks the types.
