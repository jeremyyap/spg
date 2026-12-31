# SPG: Singapore Party Games

A 3D party game for a TV or laptop, with phones as the controllers. The minigames so far are **Lo-Prep**, **Bak Flip**, **Hu’s Counting**, **What the Fu**, **Soup Opera**, **Kopi That**, **Snap To It**, **That’s My Line** and **Check It Out**. Each one starts with a tutorial that waits until everyone is ready, then plays for a minute.

## An evening

The first person to sit down is the host. They choose what to play on their phone, or anyone can on the TV under "Change": one game, or a series of 2 to 9 games without repeats (5 unless you change it). A series picks its games in one of these ways:

| | |
| --- | --- |
| **Everyone votes** | Everyone votes before each game, and one of the votes is drawn. Three votes for a game are three chances. |
| **Last place picks** | Whoever has the fewest points chooses the next game. A random player picks the first one, and a tie for last is drawn. |
| **The host picks** | The host chooses the games at the start. |
| **Random** | The TV chooses. |
| **Special episode** | A fixed set of games. The first is Chinese New Year: Lo-Prep, Bak Flip, Hu’s Counting, What the Fu and Soup Opera. |

Games that are set at the start come in random order. Votes and picks have 20 seconds, and bots don't take part.

First place gets as many points as there are players, so 8 with a full table, and last place gets 1. Players who tie all get the higher points, so in Soup Opera with 4 against 4, every winner gets 8 and everyone else 4. The most points wins the series, a tie goes to whoever won more games, and after that they share it.

## Lo-Prep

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

## Bak Flip

Your phone is the slice of bak kwa. Hold it flat and sideways so that its words face you, with a hand on each end, and flip it the way the TV says: forward (away from you), back (towards you), left or right. For left and right, let go with one hand and grab the other end. When a slice is done, the TV says to lift it off the grill. Practice slices keep coming until everyone is ready.

- Flip when the edges glow gold. Perfect is worth 2 points, a little early or late is worth 1, and raw or burnt is worth 0. The glow fades as the time for perfect runs out, and the meat turns dark a moment later.
- A wrong flip scores nothing, and the slice moves on to its next step.
- Each slice needs 1 to 3 flips, and you don't know how many. Everyone gets the same slices in the same order.
- Thin slices cook fast, thick ones a little slower, and sugary ones are perfect for only a moment. The meat changes colour before the glow: not at all on thin slices, once on normal and sugary ones, and twice on thick ones. The wait for the glow also varies a little from side to side, the same for everyone.
- How fast you flip is never measured. The time counts from when the phone starts to move, so slow and safe scores the same.

The most points after a minute wins, and a tie goes to whoever had more perfect sides. A phone that can't feel itself turning swipes to flip and taps to lift.

## Hu’s Counting

Everyone sees the same mahjong hand of 13 tiles on the TV, and the same tiles landing one at a time. When one completes the hand, press how many doubles (tai) it is worth: 1, 2, 3, 4 or 5+.

- There are 6 hands in a minute. Each has 4.5 seconds to read it, 1.6 seconds for each tile and 1.5 seconds for the answer. The TV counts down to the first tile.
- A Hu in time is worth 2 points, and the right doubles 1 more. Speed earns nothing.
- Press **Kong** for 2 points when a tile is the fourth of a kind. If that tile also wins, only Hu is right. All four then leave the hand and stand next to it. A Kong can also come up in the winds, dragons and animals hands below.
- When a tile is neither, wait: not pressing is worth 2 points. A wrong press earns nothing for that tile, and you can carry on with the next. Animals earn nothing. The TV shows who was right only once the tile's time is up.
- After the game, the TV shows all six hands next to the ranking, in their groups, with the winning tile marked, what the doubles came from and every tile that was drawn.
- A hand needs at least 1 double. A tile that completes a hand worth nothing is a trap, and the hand carries on.
- Animal tiles add 1 double each, and a hand can have up to four. They are there from the start or take the place of a tile. A pair (cat and mouse, or rooster and centipede) can be there from the start, but an animal never arrives when its partner is already there.

| Doubles | |
| --- | --- |
| Each set of dragons, each animal | 1 |
| All triplets | 2 |
| Half flush: one suit and honours | 2 |
| Full flush: one suit only | 4 |
| Ping hu: all runs, waiting for two or more tiles, and no pair of dragons | 4, or 1 with an animal |
| Nine Gates, Thirteen Wonders, Big Four Winds, Big Three Dragons, Four Animals | 5+ |
| Small Four Winds, Small Three Dragons, only when animals and the rest make it 5 for certain | 5+ |

Any kind of hand can come up in any round, but never twice in a game. Half the time, the last hand is one of the five special hands. The winning tile is the 1st to the 5th to land. The tutorial leaves out the special hands. Hands that players could argue about, such as four hidden triplets or a set of winds, never come up.

The most points wins, a tie goes to whoever got more doubles right, and after that they share the win.

## What the Fu

The phone is a 福 paper, and everyone hangs theirs upside down for the new year. The TV shows a front door for each player, with their paper on it. The phone shows only a plain sheet, so there's no way around looking at the TV.

| Do this | To |
| --- | --- |
| Turn the phone like a steering wheel | Straighten the paper |
| Tap | Stick it, and go on to the next door |
| Swipe | Throw it away |
| Tip the phone until it is edge-on, about 60 degrees, and bring it back | Turn the paper over |

| Paper | Points |
| --- | --- |
| Upside down, at most 5 degrees off | 3 |
| At most 14 degrees off | 2 |
| At most 35 degrees off | 1 |
| Anything else, a blank side or a misprint | 0 |
| A misprint, thrown away | 1 |

Everyone gets the same papers in the same order, as many as they can hang in a minute. How far to turn is different for each one, up to 90 degrees either way from how the phone was held at the start.

- **Papers 1 to 6** have at most one twist, and the first has none. A lantern swings in front of the door, the paper comes blank side up, or it is a misprint.
- **Papers 7 to 12** can have more than one.
- **Paper 13** is the first one in a mirror, where the paper turns the wrong way. After that, anything can come together, except a misprint in a mirror, because there it would look right.

About one paper in eight is a misprint: mirrored, with an X in the window, without its dot, or with one half the other way up. A correct 福 stays at the top of the TV to compare with. The tutorial leaves out the lantern and the mirror.

The most points wins, and a tie goes to whoever hung more papers straight. A phone without motion gets a dial to drag and two buttons.

## Soup Opera

Two teams share one steamboat pot. Your phone shows a food that you want, and only a teammate has it raw, so you have to shout for it.

- The phone is a grid: what is in the pot on top, and your own raw food in the bottom row. Tap raw food to cook it (a second between one and the next, also after pressing something that is already in the pot), and tap food in the pot to scoop it out. Only the TV shows what is cooked.
- Food sinks, and floats up after 1.5, 2, 2.5 or 3 seconds, thin things first. Scoop it fresh for 2 points. After three times its cooking time in the pot it is soggy and worth 1, so quick foods spoil quickly too. It stays until someone takes it, so a pot full of food that nobody wants has to be cleared.
- There are 16 foods, four for each cooking time. In 2 v 2 there are 8 of them on the table at a time, and in bigger games 12, with a fair share of quick and slow ones.
- The pot has at most one of each food. No two players want the same food at the same time.
- Food that has just floated up has a ring of bubbles until twice its cooking time, and only someone who wants it can take it. After that, anyone can throw it out, which costs them 1.5 seconds of chewing. Trying that while it is protected locks your taps for a second. So does tapping any food before it floats, so watch the TV.
- The whole team moves together six times. The table turns at 20 and 40 seconds (swipe), topping up the soup (tip the phone), stirring (draw circles) and boiling over (tap fast) are surprises, and yam seng (raise the phone) ends the game. If the whole team does it in about 3 seconds, it earns a point for each teammate. The move takes the place of the raw food on the phone, so everyone can keep scooping. Turning the table gives everyone new raw food, starting with what wasn't on the table yet, even if they miss the move. A team that lets the pot boil over loses the food it put in.
- If nobody cooks what you want for 6 seconds, the TV shows it. Bots can't shout, so what they want always shows, and their face pops up over that food on the phone of the teammate who has it.

| People | Teams | Raw food each | Spaces in the pot |
| --- | --- | --- | --- |
| 1 or 2 | Together against 2 bots, with a bot for someone alone | 4 | 8 |
| 3 | Together against 3 bots | 4 | 8 |
| 4 | 2 v 2 | 4 | 8 |
| 5 or 6 | 3 v 3, with a bot if needed | 4 | 8 |
| 7 or 8 | 4 v 4, with a bot if needed | 3 | 9 |

Teams change every game. The higher total wins, everyone in a team gets the same points in a series, and a tie goes to the team with more fresh scoops. A bot stands in for anyone whose phone drops off. A team of only bots is a little slower than a bot that plays with people.

## Kopi That

Run a kopitiam counter from memory. The phone and the TV show a customer's order, such as "Teh-C siew dai peng", and it is gone as soon as you tap for the next one or start making the drinks.

- On the TV, the camera looks up at the customer while a player takes orders, and down at the tray while they make them.
- Take up to 6 orders, then make all the drinks, in any order. The phone doesn't show what you have made, but the TV does. A finished drink can't be changed.
- Every word of an order is one tap. Each new drink starts as a plain one, with condensed milk, so a kopi peng is Kopi, peng, Drink done. Tapping a word again takes it off.
- A right drink pays a point for every word in its order, and every extra right drink on the tray adds 1 more. A Milo dinosaur pays a point for its ice too. Wrong drinks just don't count. The TV shows ticks and crosses for about 1.5 seconds, while the phone already has the next order.
- At any point, everyone's orders have the same number of words, about the same things. The drinks are drawn at random for each player, so nobody can copy. The same drink can come twice on one tray.
- Orders 1 to 5 are a warm-up with one or two words, about milk and ice only. After that, every order is its own random draw, so several easy ones can come together: a good moment to fill the tray. Orders 6 to 10 bring in the sugar, with 20% one word, 40% two, 20% three and 20% four. From order 11 the thickness joins in, with 20% one word, 30% two, 30% three and 20% four. A dinosaur's ice counts as a word. The phone shows a picture of every word in an order.
- Whatever is on the tray when time runs out still counts.
- Afterwards each phone lists every drink, and what the wrong ones should have been. "Show on TV" puts the list next to the ranking.

The buttons, on the phone, are the words themselves with a picture:

| | | |
| --- | --- | --- |
| Kopi (coffee) | Teh (tea) | Milo |
| O (no milk), or dinosaur (a heap of Milo powder) with Milo | C (evaporated milk) | - (condensed milk, which nobody says) |
| kosong (no sugar) | siew dai (less sweet) | ga dai (sweeter) |
| poh (thinner) | gau (thicker) | peng (ice) |

When Milo is picked, the O button turns into dinosaur. A Milo dinosaur always has ice, and the customer doesn't say so. Only its picture on the phone shows that it needs peng.

People disagree about whether a plain "kopi kosong" has milk, so kosong only comes with O or C.

The most points wins, and a tie goes to whoever got more drinks right.

## Check It Out

A self-checkout for every player. Your phone is the item: hold it sideways with a hand on each end, turn it any way you like, and the item on the TV turns with it.

- The scanner stands behind the item and faces you, so a barcode scans when it points **away from you**, at the TV. Find it first, then turn it round. The scanner's red light gets brighter as it lines up.
- It has to be within 18 degrees for a quarter of a second, so waving the phone doesn't work. The barcode doesn't have to be the right way up, and how fast you turn is never measured.
- A barcode can be on any of the six sides. Everyone gets the same items in the same order, with the barcode somewhere else, but equally far to turn: a quarter turn, or half a turn. It is never in front of the scanner already.
- **From item 6**, some items are leafy vegetables without a barcode. Turn the phone back and tap the right one of four: kang kong, bayam, chye sim, kailan or xiao bai cai. A wrong tap is worth nothing, and the next item comes either way.
- **From item 8**, some items need more than a scan. Frozen food is covered in ice: shake it off to see the barcode. A crumpled packet has to be smoothed first: point its barcode at the scanner, so that the screen faces you, and spread two fingers on it twice. Beer is scanned first, and then needs someone's approval: raise the phone.
- **From item 12**, some items also have a yellow discount sticker. Scanning that is worth 2 points, and the original barcode still 1.
- Someone who gets stuck sees what to do, on the TV and for the extra moves on the phone too. It takes 3 seconds, or 6 while they look for a barcode.
- The phone has no buttons except for a vegetable. Then only a new, short tap counts, and only while the screen faces the player.

| Item | Points |
| --- | --- |
| A barcode | 1 |
| A yellow sticker | 2 |
| Frozen food, a packet or beer | 2 |
| The right vegetable | 1 |

At the end, everything the winner scored with stands on the counter next to the ranking.

The most points wins, and a tie goes to whoever got there first. A phone that can't feel itself turning drags the item round with a finger.

## That’s My Line

The TV shows an MRT station without its codes or colours, and everyone paints it by tapping its lines on their phone: NS, EW, CC, TE, DT or NE.

- There are 20 stations of 3 seconds each: 2.2 to paint and 0.8 to see the answer. Everyone gets the same station at the same time, so there is nothing to copy from a faster player.
- A station can have one, two or three lines, and nothing says how many. The TV doesn't show who has tapped until the answer is up. Then an O jumps up above everyone who got it exactly right, and an X above everyone else.
- A right line is worth a point and a wrong one costs a point, but a station never scores below 0. Getting it exactly right earns one more. You can tap all six, which always scores 0.
- Paint doesn't come off.
- The 149 stations are in three groups, from well known to obscure. A game takes 7, 7 and 6 of them at random, so some games have no interchanges. It leaves out stations from earlier games until a group runs out. Players don't see the groups. The tutorial uses Pulau Tekong, which has no MRT station.
- Afterwards each phone lists the stations the way its player painted them, with an X on each one that wasn't exactly right. "Show on TV" puts them next to the ranking, for whoever tapped it last.

The most points wins, and a tie goes to whoever tapped the right lines faster.

## Snap To It

Take tourist photos of Singapore's landmarks. Every one is a forced perspective shot, such as drinking from the Merlion or wearing the National Stadium as a hat, and it only works from the right spot. There are twelve, and everyone gets the same ones in the same order for a minute.

- The phone is the viewfinder. Swipe to move the landmark, pinch to change its size, turn the phone like a steering wheel to focus, and tap Snap. Without motion, a strip on the screen focuses instead.
- The friend stays the same size and in the middle, because the camera moves around them and zooms as it steps back. Only what is far away moves and grows, as in a real photo.
- The yellow frame is on the landmark and the white one is where it belongs. Both turn green when they match. The circle in the corner shows the landmark in two halves that slide apart when it isn't sharp.
- Changing the size also moves the angle that is sharp: bigger is always clockwise. So with practice you can zoom and focus at the same time.
- A photo is worth 3, 2, 1 or 0 points for its place, size and focus. The next shot follows a second later.
- From the sixth shot on, photobombers walk past. One in front of the landmark takes 2 points off, but never below 0. There is always a gap of a second or more between two of them.

The TV shows what every phone sees, but without the frames. At the end it shows the best photo, the best photobomb and the worst photo, and players can put all of theirs on the TV. The practice is the Merlion for as long as people like, with photobombers from the third photo.

The phone makes its own shots from a number that the TV sends, so there is no wait between them. The TV works out the points from where the camera was.

## Run it at home

Needs Node 22.19 or later.

```
npm install
npm run dev
```

Open the address marked "Local" on the big screen, then scan the QR code with phones on the same Wi-Fi. Over plain http, phone browsers don't share motion, so everyone gets the touch versions. To use motion, deploy it.

## Put it online

It runs on Cloudflare's free plan as one Worker, with one Durable Object per room.

Every push to `main` goes online by itself in a few minutes, if the tests and the build pass (`.github/workflows/deploy.yml`). Pushes that only change `.md` files don't. To deploy again without a push, open Deploy on the Actions tab and press "Run workflow".

This needs two repository secrets, under Settings > Secrets and variables > Actions. Without them, the workflow only runs the tests and the build.

- `CLOUDFLARE_API_TOKEN`: a Cloudflare API token made from the "Edit Cloudflare Workers" template, for this account only.
- `CLOUDFLARE_ACCOUNT_ID`: the ID of the Cloudflare account.

To deploy from your own computer instead, signing in only the first time:

```
npx cf auth login
npm run deploy
```

A room that is in use keeps its old code until it goes quiet, or for an hour at most, so that a deploy rarely interrupts a game. TV and phone pages that are open keep the old version until they are reloaded.

What keeps a room safe once many people play (`worker/`):

- A room code has five letters. A TV that loses its connection keeps its code for 10 minutes, so no other TV can take it.
- Phones in a room without a TV wait for 10 minutes, and then ask for a new code.
- In the lobby, tap a player on the TV twice to remove them. Reloading the TV page lets them back in.
- A phone that sends far more than any game does is cut off (`flood.ts`). Raise its limits if a new game sends more than 60 messages a second.
- One network can make 300 connections a minute (`cloudflare.config.ts`).
- One network can send about 60,000 messages a minute, over all its rooms: `TRAFFIC` in `cloudflare.config.ts` counts packs of 500. A game with eight phones sends about 10,000. Over the limit, pages show that they are reconnecting, and come back within a minute.
- All phones in one room together have a limit too. Over it, the phone that sent the most is cut off (`flood.ts`).
- A room without a TV takes only a few messages from phones.
- Opening a new room can take a check that a person is there, with Cloudflare Turnstile (`person.ts`). It is off until its keys are set. A TV that comes back to its room is never checked, and if Cloudflare can't answer, the room opens.

To turn the check on, in this order:

1. In the Cloudflare dashboard, open Turnstile and add a widget in "Managed" mode for the game's domain.
2. In the Worker's Settings, under "Variables and Secrets", add the widget's secret key as a secret named `TURNSTILE_SECRET`.
3. Put the widget's site key, which is public, in `src/shared/check.ts` and push.

To turn it off, empty `src/shared/check.ts` again.

## Where things are

| Path | What it does |
| --- | --- |
| `worker/` | The relay. It passes messages between the TV and the phones, limits who can send how much, and knows nothing about the games. |
| `src/tv/` | The big screen: room, lobby, results and sound. |
| `src/phone/` | The controller: joining, motion sensors and fingers. |
| `src/phone/draw.ts` | Drawing an avatar on the phone. `src/shared/avatar.ts` is what both sides know about a drawing. |
| `src/games/lo-hei/` | Lo-Prep. |
| `src/shared/series.ts` | A series: what the host can set, the special episodes, the order of the games, the points and the standings. |
| `src/shared/setup.ts`, `src/shared/thumbs.ts` | The settings that the phone and the TV both show, and a picture of every game. |
| `src/phone/series.ts`, `src/tv/setup.ts` | The host's settings on the phone and in the TV's lobby, and what the phones show between games. |
| `src/tv/card.ts`, `src/tv/choose.ts`, `src/tv/end.ts` | The title before each game, voting or last place picking, and the end of a series. |
| `src/tv/tutorial.ts` | The tutorial before every minigame. Each game supplies its own steps. |
| `src/tv/clock.ts` | The bar along the top with the title and the seconds left, a time bar for one turn, and "Hand 1 of 6". |
| `src/phone/round.ts` | Big buttons on the phone that open and close with each turn. |
| `src/tv/players.ts` | The row of player cards along the bottom of the TV: names, scores, and labels that jump up. Any minigame can use it. |
| `src/tv/split.ts`, `src/tv/labels.ts` | A part of the TV for every player, and the names and scores over it. |
| `src/tv/minute.ts` | The minute of play, from the first gong to the results. |
| `src/tv/beside.ts`, `src/phone/review.ts` | After a game, what one player did: next to the ranking on the TV, and in a list with "Show on TV" on their phone. |
| `src/tv/pop.ts` | Words that jump up, such as "Perfect! +3". |
| `src/phone/moves/` | Everything a phone can feel: shaking, tipping, raising, turning, flipping, tapping, swiping, pinching and circles. |
| `src/games/bak-kwa/` | Bak Flip. |
| `src/games/hu/` | Hu’s Counting |
| `src/games/fu/` | What the Fu. |
| `src/games/steamboat/` | Soup Opera. |
| `src/games/kopi/` | Kopi That. |
| `src/games/snap/` | Snap To It. |
| `src/games/checkout/` | Check It Out. |
| `src/games/paint-the-stop/` | That’s My Line. |
| `src/shared/` | Messages, ranking, points, and small helpers such as `shuffle`, used by every game. |

To tune Lo-Prep, change the times in `rules.ts`, the effort each action takes at the top of `src/phone/moves/gestures.ts` (Soup Opera uses some of them too), and the ingredients in `ingredients.ts`. The pictures are in `designs.ts`, and `arrange.ts` lays them out.

To tune Bak Flip, change the cooking times in `rules.ts` and what counts as a flip or a lift at the top of `src/phone/moves/flips.ts`.

To tune Hu’s Counting, change the times, the points, how often each hand comes up and how good the bots are in `rules.ts`. What a hand is worth is in `doubles.ts`.

To tune What the Fu, change the stages, the points and how often each twist comes up in `rules.ts`, what counts as a tip at the top of `src/phone/moves/turning.ts`, and what counts as a tap or a swipe at the top of `fingers.ts` next to it. How good the bots are is in `planBot` in `game.ts`.

To tune Soup Opera, change the times, points and team sizes at the top of `rules.ts`, how long each food cooks in `foods.ts`, what counts as each move at the top of `src/phone/moves/gestures.ts`, and how good the bots are in `bot.ts`.

To tune Kopi That, change the points, the most orders at once, how the orders get longer and how good the bots are in `rules.ts`. The words are in `drinks.ts`, and the pictures on the buttons in `art.ts`.

To tune Snap To It, change the points, how exact a photo has to be, the focus and the photobombers in `rules.ts`, and the bots in `bot.ts`. The shots are in `shots.ts`, with how each one looks in `stage.ts`. The models are in `landmarks.ts`, `merlion.ts` (measured from a photo of the statue, with its head sculpted by `sculpt.ts`), `friend.ts`, `settings.ts` and `bombers.ts`.

To tune Check It Out, change the points, how exact a scan has to be, the order of the items and how good the bots are in `rules.ts`, and how the turning is read at the top of `src/phone/moves/pose.ts`. How long it takes before someone gets help is at the top of `game.ts`. The products are in `products.ts`, and the vegetables in `vegetables.ts`.

To tune That’s My Line, change the times and points in `rules.ts`. When a station opens, add it to a group in `stations.ts`, and update the counts in `rules.test.ts`.

## Add a minigame

Each game describes itself in its own folder, `src/games/my-game/`:

| File | What it says |
| --- | --- |
| `messages.ts` | The messages between its phones and the TV. Start each `t` with a prefix of its own. |
| `tv.ts` | A `TvGame`: the lobby rules, the tie-break, and how to make its scene, tutorial and minute of play. See `src/tv/minigame.ts`. |
| `phone.ts` | A `PhoneGame`: the lobby text, the practice and what to do with messages from the TV. See `src/phone/game.ts`. |

Then add one line for it in each of these, and the lobby, title screen, tutorial, results and phones pick it up:

1. `src/shared/games.ts`: its name, and `hidden: true` until it is ready. `/?all` shows hidden games.
2. `src/shared/protocol.ts`: its messages.
3. `src/tv/games.ts` and `src/phone/games.ts`: its two sides. `npm run build` fails if one is missing.
4. `src/shared/thumbs.ts`: a picture of the game, 480 by 360, for the settings and the votes. `npm run build` fails if it is missing.

The title card before the game shows the scene's `showSample()` with the name under it, so that has to look good by itself. To add a special episode, add it to `SPECIALS` in `src/shared/series.ts`. A class called `special-` and its id in `src/tv/tv.css` gives the lobby its background.

A game with something to look back on can put it next to the ranking, and let players show their own part from their phone. See `Review` in `src/tv/minigame.ts`, and That’s My Line, Kopi That or Snap To It for an example. `beside` in `src/tv/beside.ts` makes the part next to the ranking, and `showReview` in `src/phone/review.ts` makes the phone's list with its "Show on TV" button. The game only supplies the rows.

A game of teams gives each `Result` its `team`, and says how many seats it needs with `tableFor`. See Soup Opera.

### Shared parts

Build a game from these, and only write what is new about it. `CLAUDE.md` has the whole list. Games never use each other's files, which `npm test` checks, so when a second game needs something, move it out of the first one's folder and add it here.

Every game shows its title, and its clock if it has one, with `GameBar` from `src/tv/clock.ts`. `Minute` from `src/tv/minute.ts` runs the minute with it:

```ts
this.minute = new Minute(bar, sound, seats, send, {
  play: () => this.play(),                 // every frame, until time is up
  rest: () => {},                          // optional: nothing more can count
  done: () => onDone(this.results()),
}, { late: 250, results: 2200 })           // ms after the end

// In update(), before drawing. It returns false once the results are on:
if (!this.minute.update()) return
// In onPhone():
if (!this.minute.open) return
```

It says "Time's up", accepts messages that are a little late, and sends `look-up` to the phones, which any phone understands in any game. Lo-Prep has stages of its own, and the games with turns end with their last one, so those keep their own time.

A game with a fixed number of turns shows no clock. `TurnCount` says how many are left, and `TimeBar` how long this one lasts, so it never calls `GameBar.count`. See Hu’s Counting and That’s My Line.

If every player has their own part of the TV, make the scene a `SplitScene` from `src/tv/split.ts`. It divides the screen for 1 to 8 players, moves the places, and lets the winner's grow over the others. The game says what a place is and how to look at it:

```ts
class Plate implements Place { /* group, update(dt), dispose() */ }

export class MyScene extends SplitScene<Plate> {
  constructor(renderer: THREE.WebGLRenderer) {
    super(renderer)
    this.addDaylight(5)
  }
  protected make(color: string) { return new Plate(color) }
  showSample() { this.setPlaces(['#d7232b']) }
  protected draw(plate: Plate, { w, h, won }: View) {
    this.camera.aspect = w / h
    this.lookAt(new THREE.Vector3(), { pitch: 0.9, yaw: 0, distance: 9 })
    this.camera.updateProjectionMatrix()
    this.renderer.clearDepth()
    this.renderer.render(this.scene, this.camera)
  }
}
```

`PlayerLabels` from `src/tv/labels.ts` goes over it, and `PopUp` from `src/tv/pop.ts` says how a move went:

```ts
const labels = new PlayerLabels(seats)
const pops = seats.map(() => new PopUp('pop'))
seats.forEach((_, i) => labels.add(i, pops[i].root))
labels.score(i, 12)
pops[i].show('Perfect! +3', 'perfect')     // the second word is a class for the CSS
labels.fit(scene, bar.root.offsetHeight, innerHeight)   // every frame
```

If everyone looks at the same thing on the TV, show the players with `PlayerCards` from `src/tv/players.ts`:

```ts
const cards = new PlayerCards(seats)
hud.append(cards.root)
cards.score(i, 12)                 // the number above the name
cards.label(i, '+3', 'right')      // jumps up from behind the card; 'wrong' is dark
cards.fill(i, anything)            // instead of a number
cards.pop(i, anything)             // instead of a label
```

Hu’s Counting uses it as it comes. That’s My Line puts its own signs and marks on it, and changes the look in `stop.css`.

For a game where everyone looks at the TV and presses a button in time, `src/phone/round.ts` has the phone side:

```ts
const pad = new ButtonPad('my-pad', [{ value: 'a', text: 'A' }, { value: 'b', text: 'B' }], host.sound, (value) => {
  if (round.pressedAt() === undefined) return false   // too late, or meant for the last turn
  host.send({ t: 'my-press', value })
  return true
})
const round = new TimedRound(host, 'my-screen', 'My Game', pad)

// When the TV says that a turn has begun:
pad.pick(...alreadyPressed)                      // for a phone that comes back halfway
round.open('Turn 1 of 10', { elapsed: 0, ms: 2000 })
```

A pad takes one press a turn, or with `true` at the end, one on each button. On the TV, `TimeBar` and `TurnCount` show the same turn.

Everything that detects a move of the phone or a finger is in `src/phone/moves/`, never in a game, even when only one game uses it so far. Each file starts with the numbers that decide what counts.

| The player | Use |
| --- | --- |
| Shakes (sideways or up and down), tips, raises, taps fast, swipes, cuts, pinches, spreads or draws circles | `gestureFor` in `gestures.ts` |
| Flips the phone over in one of four directions, or lifts it | `FlipReader` in `flips.ts`, and `FlipSwipeReader` without motion |
| Turns the phone like a steering wheel, or tips it away | `TurnReader` in `turning.ts`, and `DialReader` in `fingers.ts` without motion |
| Turns the phone freely, all the way round, like something in their hands | `PoseReader` in `pose.ts`, and `PoseDragReader` without motion |
| Taps once or swipes, while holding the phone | `FingerReader` in `fingers.ts` |
| Drags something with one finger and changes its size with two | `PinchReader` in `fingers.ts` |
| Shakes as hard as they can | `ForceMeter` in `force.ts`, with a touch version |

All of them take what the game's `motion()` and `touch()` get. The tests next to them show how to try one without a phone. `FlipReader` and `PoseReader` need phones that report how fast they turn, so ask `host.canFlip()` for them, and `host.canMove()` for the others.

`gestureFor` watches for one move and says how far along it is:

```ts
const gesture = gestureFor('tip', host.canMove())   // for strokes, cuts, pinches, turns and taps, a number at the end says how many
gesture.motion?.(m)                        // from the game's motion(), and touch?.(t) from its touch()
gesture.tick?.(performance.now())          // every frame
if (isDone(gesture)) next()
```

`FlipReader`, `TurnReader` and `FingerReader` call you when something happens:

```ts
const flips = new FlipReader({
  start: () => {},                          // it has begun to move
  cancel: () => {},                         // but went back
  move: (move, firstSign, clear) => {},     // 'away', 'towards', 'left', 'right' or 'lift', and when it began
})
flips.calibrate()                           // when the player holds it the way they will play
flips.arm(true)                             // before every move. With true it may be a lift too
flips.motion(m)                             // from the game's motion()
```

## Check it

`npm test` checks the rules and the actions, and `npm run build` checks the types.
