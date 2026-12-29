import { describe, expect, it } from 'vitest'
import { button, worth } from './doubles'
import { type Call, CHANGING, deal, dealGame, finished, HANDS, isHu, judge, kongs, outcomes, partner, result, SPECIALS, SPECIALS_WITH_KONG, CHANCES, type Deal, type HandType } from './rules'
import { type Animal, countTiles, waits } from './tiles'

/** '123d 456b 789c EE RRR' and so on. R, G and W are the dragons, with W for white, and w for west. */
function hand(text: string): number[] {
  const letters: Record<string, number> = { E: 27, S: 28, w: 29, N: 30, R: 31, G: 32, W: 33 }
  return text.split(' ').flatMap((part) => {
    const suit = 'dbc'.indexOf(part.at(-1)!)
    return suit < 0 ? [...part].map((x) => letters[x]) : [...part.slice(0, -1)].map((x) => suit * 9 + Number(x) - 1)
  })
}
const t = (text: string) => hand(text)[0]
const value = (h: string, tile: string, ...animals: Animal[]) => {
  const w = worth(hand(h), t(tile), animals)
  return w && [w.doubles, w.special ?? w.parts.map(([n]) => n).join(' + ')]
}

describe('waits', () => {
  it.each([
    ['12346d 333789b 88c', '5d'],
    ['23456d 777b 23488c', '1d 4d 7d'],
    ['5556d 123789b 444c', '4d 6d 7d'],
    ['1112345678999c', '1c 2c 3c 4c 5c 6c 7c 8c 9c'],
    ['19d 19b 19c ESwNRGW', '1d 9d 1b 9b 1c 9c E S w N R G W'],
    ['19d 19b 19c ESwNRGG', 'W'],
    ['111123d 456b 789c E', 'E'],
    ['11123d 456b 789c EE', '1d 4d E'],
  ])('%s waits for %s', (h, w) => {
    expect(waits(hand(h))).toEqual(w.split(' ').map(t))
  })
})

describe('doubles', () => {
  it.each<[string, string, [number, string], Animal[]?]>([
    ['12345678889c RR', '8c', [2, 'Half flush']],
    ['12345678889c RR', 'R', [3, 'Half flush + Dragon set']],
    ['22255588899c RR', 'R', [5, 'Half flush + All triplets + Dragon set']],
    ['22255588899c RR', '9c', [4, 'Half flush + All triplets']],
    ['234678d 345b 88c RR', '8c', [0, '']],
    ['234678d 345b 88c RR', 'R', [1, 'Dragon set']],
    ['234678d 345b 88c RR', '8c', [1, 'Animal'], ['cat']],
    // Ping hu, and what animals do to it.
    ['234678d 34599b 45c', '3c', [4, 'Ping hu']],
    ['234678d 34599b 45c', '3c', [2, 'Ping hu + Animal'], ['cat']],
    ['234678d 34599b 45c', '6c', [3, 'Ping hu + 2 animals'], ['cat', 'rooster']],
    // Waiting for only one tile, it isn't a ping hu.
    ['234678d 34599b 46c', '5c', [0, '']],
    ['234678d 34599b 46c', '5c', [1, 'Animal'], ['mouse']],
    ['234678d 345b RR 45c', '3c', [0, '']],
    ['1112345678999b', '5b', [5, 'Nine Gates']],
    ['19d 19b 19c ESwNRGG', 'W', [5, 'Thirteen Wonders']],
    ['EEESSSwwwNNN 5d', '5d', [5, 'Big Four Winds']],
    ['RRRGGGWWW 45d 88b', '6d', [5, 'Big Three Dragons']],
    // Big or small, depending on the tile. Small ones only have a name when the rest makes 5.
    ['RRRGGGWW 456d 88b', 'W', [5, 'Big Three Dragons'], ['cat']],
    ['RRRGGGWW 456d 88b', '8b', [5, 'Small Three Dragons'], ['cat', 'mouse', 'rooster']],
    ['RRRGGGWW 456d 88b', '8b', [3, '2 dragon sets + Animal'], ['cat']],
    ['EEESSSwwwNN 88b', 'N', [5, 'Big Four Winds'], ['cat']],
    ['EEESSSwwwNN 88b', '8b', [5, 'Small Four Winds'], ['cat']],
    ['EEESSSwwwNN 67b', '8b', [5, 'Small Four Winds'], ['cat', 'mouse', 'rooster']],
    ['234678d 34599b 46c', '5c', [5, 'Four Animals'], ['mouse', 'cat', 'rooster', 'centipede']],
  ])('%s with %s', (h, tile, expected, animals = []) => {
    expect(value(h, tile, ...animals)).toEqual(expected)
  })

  it('counts whichever way of reading a hand is worth the most', () => {
    // Three runs or three triplets.
    expect(value('111222333d 99b EE', 'E')).toBeDefined()
    expect(value('111222333d 99b 55c', '5c')![0]).toBe(2)
  })
})

const everyType = [...Object.keys(CHANCES), 'special'] as HandType[]

it('has chances that add up to 100', () => {
  expect(Object.values(CHANCES).reduce((sum, [c]) => sum + c, 0)).toBe(100)
})

/** Checks everything that has to hold for any hand. */
function check(d: Deal) {
  expect(d.hand).toHaveLength(13)
  const ways = waits(d.hand)
  const tiles = d.turns.flatMap((x) => ('tile' in x ? [x.tile] : []))
  expect(Math.max(...countTiles([...d.hand, ...tiles]))).toBeLessThanOrEqual(4)
  const here: Animal[] = [...d.animals]
  d.turns.forEach((x, i) => {
    const last = i === d.turns.length - 1
    expect(isHu(x)).toBe(last)
    if ('animal' in x) {
      expect(here).not.toContain(partner(x.animal))
      return void here.push(x.animal)
    }
    // What each turn says about itself matches the hand and the animals at that moment.
    const w = worth(d.hand, x.tile, here, ways)
    expect(!!x.worth).toBe(!!w)
    if (w) expect(button(w)).toBe(button(x.worth!))
    // Every fourth of a kind that doesn't win is a Kong, and nothing else is.
    expect(x.kong).toBe(!w && d.hand.filter((y) => y === x.tile).length === 3)
    if (x.kong) {
      expect(kongs(d.hand)).toContain(x.tile)
      // It stays a set to the end, so the four can be taken out of the hand.
      expect(d.worth.groups).toContainEqual([x.tile, x.tile, x.tile])
    }
  })
  expect(new Set(here).size).toBe(here.length)
}

describe('deal', () => {
  it.each(everyType)('%s', (type) => {
    for (let n = 0; n < 60; n++) check(deal(type, type === 'no-tai' ? 2 + (n % 4) : 1 + (n % 5), {}))
  })

  it.each(SPECIALS)('%s', (name) => {
    for (let n = 0; n < 40; n++) {
      const d = deal('special', 2 + (n % 4), { name })
      check(d)
      expect(d.worth.special).toBe(name)
      if (name === 'Four Animals') expect(d.animals).toHaveLength(4)
    }
  })
})

describe('finished', () => {
  it('leaves the winning tile of a ping hu at an open end', () => {
    for (const type of ['ping-hu', 'ping-hu-1', 'ping-hu-2', 'ping-hu-3'] as const)
      for (let n = 0; n < 100; n++) {
        const { groups, win } = finished(deal(type, 1, {}))
        const g = groups[win.group].map((x) => (x % 9) + 1)
        expect(g[0] + 1).toBe(g[1])
        // At an end, with room on the other side: 1 2 waiting for 3 only, or 5 7 for 6, won't do.
        expect(win.at === 0 ? g[0] !== 7 : win.at === 2 && g[0] !== 1).toBe(true)
      }
  })
})

describe('small and big hands', () => {
  const deals = SPECIALS.filter((n) => /^(Small|Big)/.test(n)).flatMap((name) => Array.from({ length: 150 }, () => deal('special', 3, { name })))

  it('are worth 5 or more whichever tile wins, however people count', () => {
    for (const d of deals) {
      const animals = [...d.animals, ...d.turns.flatMap((x) => ('animal' in x ? [x.animal] : []))]
      for (const w of waits(d.hand)) {
        const v = worth(d.hand, w, animals)!
        expect(v.doubles).toBeGreaterThanOrEqual(5)
        if (v.special!.startsWith('Small')) expect(v.parts.reduce((sum, [, n]) => sum + n, 0)).toBeGreaterThanOrEqual(5)
      }
    }
  })

  it('can go either way until the winning tile lands', () => {
    for (const name of ['Big Three Dragons', 'Big Four Winds']) {
      const either = deals.filter((d) => d.worth.special === name && new Set(waits(d.hand).map((w) => worth(d.hand, w, ['cat', 'mouse', 'rooster'])!.special)).size > 1)
      expect(either.length).toBeGreaterThan(30)
    }
  })
})

describe('Kongs', () => {
  it.each(SPECIALS_WITH_KONG)('can come up in %s', (name) => {
    for (let n = 0; n < 40; n++) {
      const d = deal('special', 2 + (n % 4), { name, kong: true })
      check(d)
      expect(d.worth.special).toBe(name)
      expect(d.turns.filter((x) => 'tile' in x && x.kong)).toHaveLength(1)
    }
  })

  it('are shown whole at the end, with the winning tile in its group', () => {
    for (let n = 0; n < 60; n++) {
      const d = deal('triplets', 3, { kong: true })
      const { groups, win } = finished(d)
      const last = d.turns[2]
      expect(groups.map((g) => g.length).sort()).toEqual([2, 3, 3, 3, 4])
      expect('tile' in last && last.tile).toBe(groups[win.group][win.at])
    }
  })
})

describe('dealGame', () => {
  const games = Array.from({ length: 300 }, () => dealGame())
  const hands = games.flat()

  it('is six hands and fifteen tiles that hold up', () => {
    for (const g of games) {
      expect(g).toHaveLength(HANDS)
      expect(g.reduce((sum, d) => sum + d.turns.length, 0)).toBe(15)
      expect(new Set(g.map((d) => d.type)).size).toBe(HANDS)
      g.forEach(check)
    }
  })

  it('makes no button a safe guess', () => {
    const share = [1, 2, 3, 4, 5].map((b) => hands.filter((d) => button(d.worth) === b).length / hands.length)
    ;[0.22, 0.21, 0.2, 0.21, 0.16].forEach((s, i) => expect(Math.abs(share[i] - s)).toBeLessThan(0.05))
  })

  it('has a hand worth 5 or more before the last round in some games', () => {
    const early = games.filter((g) => g.slice(0, -1).some((d) => button(d.worth) === 5)).length / games.length
    expect(early).toBeGreaterThan(0.25)
    expect(early).toBeLessThan(0.55)
  })

  it('has hands where counting early isn’t enough', () => {
    for (const g of games) {
      const changing = g.filter((d) => {
        const ways = waits(d.hand)
        const animals = d.turns.some((x) => 'animal' in x) || d.animals.length
        return animals || new Set(ways.map((w) => button(worth(d.hand, w, d.animals, ways)!))).size > 1
      })
      expect(changing.length).toBeGreaterThanOrEqual(CHANGING)
    }
  })
})

describe('points', () => {
  const d = deal('no-tai', 3, { kong: true })
  const kong = d.turns.findIndex((x) => 'tile' in x && x.kong)
  const right = button(d.worth) as Call
  const calls = (at: Record<number, Call>) => d.turns.map((_, i) => at[i])

  const trap = 1 - kong

  it('pays 2 for a Hu, a Kong or waiting, and 1 for the doubles', () => {
    expect(result([d], [calls({ [trap]: 1, 2: right })])).toEqual({ score: 3, tieBreak: 1 })
    expect(result([d], [calls({ [trap]: 1, 2: 5 })])).toEqual({ score: 2, tieBreak: 0 })
    expect(result([d], [calls({ 2: right })])).toEqual({ score: 5, tieBreak: 1 })
    expect(result([d], [calls({ [kong]: 'kong', 2: right })])).toEqual({ score: 7, tieBreak: 1 })
  })

  it('pays nothing for a wrong call, and carries on', () => {
    expect(outcomes(d, calls({ [trap]: 1, 2: right }))).toEqual(Object.assign([], { [trap]: 'no-tai', [kong]: undefined, 2: 'exact' }))
    expect(result([d], [calls({ [trap]: 1, 2: 'kong' })]).score).toBe(0)
  })

  it('pays for waiting only when there was nothing to press', () => {
    expect(outcomes(d, calls({}))).toEqual(Object.assign([], { [trap]: 'wait', [kong]: undefined, 2: undefined }))
    expect(judge({ animal: 'cat' })).toBeUndefined()
  })

  it('calls Kong wrong on a tile that wins', () => {
    const gates = deal('special', 2, { name: 'Nine Gates' })
    expect(judge(gates.turns[1], 'kong')).toBe('false-kong')
  })
})
