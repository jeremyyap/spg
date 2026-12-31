import { expect, it } from 'vitest'
import { rank } from './ranking'

const [a, b] = [{ name: 'A' }, { name: 'B' }]
const alone = (scores: number[]) => scores.map((score) => ({ score, tieBreak: 0 }))

it('pays as many points as there are players, down to 1', () => {
  expect(rank(alone([8, 7, 6, 5, 4, 3, 2, 1])).map((x) => x.points)).toEqual([8, 7, 6, 5, 4, 3, 2, 1])
  expect(rank(alone([3, 9])).map((x) => x.points)).toEqual([1, 2])
})

it('gives everyone who shares a rank the higher points', () => {
  const s = rank(alone([9, 9, 7, 3, 1]))
  expect(s.map((x) => x.rank)).toEqual([1, 1, 3, 4, 5])
  expect(s.map((x) => x.points)).toEqual([5, 5, 3, 2, 1])
})

it('gives everyone in a team the same place, and the next team the next one', () => {
  const s = rank([a, b, a, b, a, b, a, b].map((team) => ({ score: team === a ? 9 : 12, tieBreak: 0, team })))
  expect(s.map((x) => x.rank)).toEqual([2, 1, 2, 1, 2, 1, 2, 1])
  expect(s.map((x) => x.points)).toEqual([4, 8, 4, 8, 4, 8, 4, 8])
})

it('leaves out bots that only even up the teams', () => {
  const s = rank([a, a, b, b].map((team, i) => ({ score: team === a ? 9 : 12, tieBreak: 0, team, extra: i === 1 || i === 3 })))
  expect(s.map((x) => x.rank)).toEqual([2, 2, 1, 1])
  expect(s.map((x) => x.points)).toEqual([1, 0, 2, 0])
})
