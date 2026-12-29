import { describe, expect, it } from 'vitest'
import { LINES, type Line } from './lines'
import { botTaps, drawStops, EXAMPLE, isInterchange, MIN_INTERCHANGES, PAINT_MS, PER_GROUP, points, result, STOPS } from './rules'
import { GROUPS, lineOf, linesOf, STATIONS } from './stations'

const station = (name: string) => STATIONS.find((s) => s.name === name)!

describe('stations', () => {
  it('has all 149 once, 26 of them interchanges', () => {
    expect(new Set(STATIONS.map((s) => s.name)).size).toBe(149)
    expect(STATIONS).toHaveLength(149)
    expect(STATIONS.filter(isInterchange)).toHaveLength(26)
  })

  it('has every line, without a code twice or a line twice at one stop', () => {
    const codes = STATIONS.flatMap((s) => s.codes)
    expect(new Set(codes).size).toBe(codes.length)
    for (const c of codes) expect(c).toMatch(/^(NS|EW|CG|NE|CC|DT|TE)\d+$/)
    for (const s of STATIONS) expect(new Set(linesOf(s)).size).toBe(s.codes.length)
    const stops = (l: Line) => codes.filter((c) => lineOf(c) === l).length
    expect(LINES.map(stops)).toEqual([27, 35, 33, 29, 37, 17])
  })
})

describe('drawStops', () => {
  it('goes through the groups in order, with enough interchanges and without the example', () => {
    for (let n = 0; n < 300; n++) {
      const stops = drawStops(new Set())
      expect(stops).toHaveLength(STOPS)
      stops.forEach((s, i) => expect(GROUPS[Math.floor(i / PER_GROUP)]).toContain(s))
      expect(new Set(stops).size).toBe(STOPS)
      expect(stops.filter(isInterchange).length).toBeGreaterThanOrEqual(MIN_INTERCHANGES)
      expect(stops.map((s) => s.name)).not.toContain(EXAMPLE.name)
    }
  })

  it('doesn’t repeat a stop until a group runs out, and then carries on', () => {
    const used = new Set<string>()
    const first = Array.from({ length: 7 }, () => drawStops(used)).flat()
    expect(new Set(first).size).toBe(first.length)
    for (let n = 0; n < 50; n++) expect(new Set(drawStops(used)).size).toBe(STOPS)
  })
})

describe('points', () => {
  it.each<[string, Line[], number]>([
    ['Yew Tee', [], 0],
    ['Yew Tee', ['NS'], 2],
    ['Yew Tee', ['NS', 'EW'], 0],
    ['Yew Tee', ['DT'], 0],
    ['Bishan', ['CC', 'NS'], 3],
    ['Bishan', ['NS'], 1],
    ['Bishan', ['NS', 'CC', 'DT'], 1],
    ['Dhoby Ghaut', ['NS', 'NE', 'CC'], 4],
    ['Expo', ['EW', 'DT'], 3],
  ])('%s painted %j is worth %i', (name, painted, worth) => {
    expect(points(station(name), painted)).toBe(worth)
  })

  it('never rewards painting everything', () => {
    for (const s of STATIONS) expect(points(s, LINES)).toBe(0)
  })
})

describe('result', () => {
  const stops = [station('Yew Tee'), station('Bishan')]
  it('adds up, and gives ties to the faster painter', () => {
    const slow = result(stops, [[{ line: 'NS', ms: 2000 }], [{ line: 'CC', ms: 1000 }]])
    const fast = result(stops, [[{ line: 'NS', ms: 900 }], [{ line: 'NS', ms: 1000 }]])
    expect([slow.score, fast.score]).toEqual([3, 3])
    expect(fast.tieBreak).toBeGreaterThan(slow.tieBreak)
  })

  it('doesn’t count the time of wrong lines', () => {
    expect(result(stops, [[], [{ line: 'DT', ms: 5 }]])).toEqual({ score: 0, tieBreak: -Infinity })
  })
})

it('bots paint in time, and each line once', () => {
  for (const s of STATIONS) {
    const taps = botTaps(s, 0)
    expect(new Set(taps.map((t) => t.line)).size).toBe(taps.length)
    for (const t of taps) expect(t.ms).toBeLessThan(PAINT_MS)
  }
})
