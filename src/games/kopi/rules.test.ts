import { describe, expect, it } from 'vitest'
import { CODES, decode, encode, isCode, isDinosaur, nameOf, PLAIN, wordsOf } from './drinks'
import { botDrink, botMakes, botReads, botTraySize, differences, isClear, judge, MOST, orderLists, REVEAL_MS, shapes, squares } from './rules'

const all = Array.from({ length: CODES }, (_, i) => i)
const kopi = (d: Partial<typeof PLAIN> = {}) => encode({ ...PLAIN, ...d })
const games = Array.from({ length: 100 }, () => {
  const s = shapes()
  return { s, lists: orderLists(s, 8) }
})

describe('drinks', () => {
  it('survive being turned into a number', () => {
    expect(CODES).toBe(216)
    for (const c of all) expect(encode(decode(c))).toBe(c)
    expect([-1, CODES, 1.5, '3', null, undefined, NaN].some(isCode)).toBe(false)
  })

  it('come as a dinosaur, with ice that nobody mentions', () => {
    const dinosaur = { ...PLAIN, base: 'milo', milk: 'none', ice: 'yes' } as const
    expect(nameOf(dinosaur)).toBe('Milo dinosaur')
    expect(nameOf({ ...dinosaur, sugar: 'less' })).toBe('Milo dinosaur siew dai')
    expect(nameOf({ ...dinosaur, ice: 'no' })).toBe('Milo dinosaur without ice')
  })

  it('have the names people use, each a different one', () => {
    expect(nameOf(PLAIN)).toBe('Kopi')
    expect(nameOf({ ...PLAIN, base: 'teh', milk: 'evaporated', sugar: 'less', ice: 'yes' })).toBe('Teh-C siew dai peng')
    expect(nameOf({ ...PLAIN, milk: 'none', sugar: 'none', strength: 'thick' })).toBe('Kopi-O kosong gau')
    expect(new Set(all.map((c) => nameOf(decode(c)))).size).toBe(CODES)
  })
})

describe('orders', () => {
  it('are as long for everyone, with other drinks', () => {
    for (const { s, lists } of games) {
      for (const l of lists) expect(l.map((c) => squares(c) - 1)).toEqual(s.map((x) => x.length))
      expect(new Set(lists.map((l) => l.join())).size).toBe(8)
    }
  })

  it('never ask for the same drink twice on one tray, or for something people argue about', () => {
    for (const l of games.flatMap((g) => g.lists)) {
      l.forEach((_, i) => {
        const tray = l.slice(i, i + MOST)
        expect(new Set(tray).size).toBe(tray.length)
      })
      expect(l.every((c) => isClear(decode(c)))).toBe(true)
    }
  })

  it('always want ice in a dinosaur, and never kosong', () => {
    const dinosaurs = games.flatMap((g) => g.lists).flat().map(decode).filter(isDinosaur)
    expect(dinosaurs.length).toBeGreaterThan(100)
    expect(dinosaurs.every((d) => d.ice === 'yes' && d.sugar !== 'none')).toBe(true)
  })

  it('are different for everyone, except when there are too few drinks', () => {
    for (const { s } of games) {
      const lists = orderLists(s, 4)
      s.forEach((shape, i) => {
        const different = new Set(lists.map((l) => l[i])).size
        // There are only three plain drinks, and three with nothing but ice.
        if (shape.length > 1) expect(different).toBe(4)
        else expect(different).toBeGreaterThan(1)
      })
    }
  })

  it('start with milk and ice, then sugar, and strength from order 11', () => {
    for (const { s } of games) {
      expect(s[0]).toEqual([])
      expect(s.slice(0, 5).flat()).not.toContain('sugar')
      expect(s.slice(5, 10).flat()).toContain('sugar')
      expect(s.slice(0, 10).flat()).not.toContain('strength')
      expect(s.slice(10, 20).flat()).toContain('strength')
    }
  })

  it('stay a mix of easy and hard, up to four squares', () => {
    const lengths = (s: unknown[][], from: number, to: number) => s.slice(from - 1, to).map((x) => x.length + 1).sort().join('')
    for (const { s } of games) {
      expect(lengths(s, 1, 5)).toBe('12222')
      expect(lengths(s, 6, 10)).toBe('12234')
      for (let from = 11; from + 9 <= s.length; from += 10) expect(lengths(s, from, from + 9)).toBe('1122233344')
    }
  })

  it('fit in one message', () => {
    for (const l of games.flatMap((g) => g.lists)) expect(JSON.stringify(l).length).toBeLessThan(1200)
  })
})

describe('a tray', () => {
  const [a, b, c, d, e] = [kopi(), kopi({ milk: 'none' }), kopi({ ice: 'yes' }), kopi({ base: 'teh' }), kopi({ sugar: 'less' })]

  it('pays for the right drinks, in any order', () => {
    expect(judge([c, a, b], [a, b, c])).toMatchObject({ right: 3, points: 7, wanted: [c, a, b] })
    expect(judge([e, d, c, b, a], [a, b, c, d, e]).points).toBe(12)
  })

  it('only leaves out the wrong ones', () => {
    const wrong = kopi({ sugar: 'more' })
    expect(judge([a, b, c, d, wrong], [a, b, c, d, e])).toMatchObject({ right: 4, points: 9, wanted: [a, b, c, d, e] })
  })

  it('counts a drink once when it was made twice', () => {
    expect(judge([a, a], [a, b])).toMatchObject({ right: 1, points: 1, wanted: [a, b] })
  })

  it('compares a wrong drink to the closest order', () => {
    const nearlyC = kopi({ ice: 'yes', strength: 'thick' })
    const nearlyD = kopi({ base: 'teh', sugar: 'more' })
    expect(judge([nearlyC, nearlyD], [d, c]).wanted).toEqual([c, d])
    expect(differences(nearlyC, c)).toBe(1)
  })

  it('pays more for longer orders', () => {
    const long = kopi({ milk: 'none', sugar: 'less', strength: 'thick', ice: 'yes' })
    const dinosaur = kopi({ base: 'milo', milk: 'none', ice: 'yes' })
    expect(judge([long], [long]).points).toBe(5)
    expect(judge([long, a], [a, long]).points).toBe(7)
    expect(judge([dinosaur], [dinosaur]).points).toBe(3)
  })

  it('can be cut short when time is up', () => {
    expect(judge([b], [a, b, c])).toMatchObject({ right: 1, points: 2 })
    expect(judge([], [a, b])).toMatchObject({ right: 0, points: 0 })
  })
})

it('has bots that play like a beginner', () => {
  const scores = Array.from({ length: 2000 }, () => {
    const [orders] = orderLists(shapes(), 1)
    let [ms, at, score] = [0, 0, 0]
    for (;;) {
      const tray = orders.slice(at, at + botTraySize())
      const made: number[] = []
      for (const _ of tray) ms += botReads()
      for (const o of tray) {
        ms += botMakes(wordsOf(decode(o)).length)
        if (ms < 60_000) made.push(botDrink(o, tray.length))
      }
      score += judge(made, tray).points
      at += tray.length
      ms += REVEAL_MS
      if (ms >= 60_000) return score
    }
  })
  const mean = scores.reduce((x, y) => x + y) / scores.length
  expect(mean).toBeGreaterThan(22)
  expect(mean).toBeLessThan(34)
})
