import { expect, it } from 'vitest'
import { rank } from './ranking'

it('gives everyone in a team the same place, and the next team the next one', () => {
  const [a, b] = [{ name: 'A' }, { name: 'B' }]
  const s = rank([a, b, a, b].map((team) => ({ score: team === a ? 9 : 12, tieBreak: 0, team })))
  expect(s.map((x) => x.rank)).toEqual([2, 1, 2, 1])
  expect(s.map((x) => x.points)).toEqual([3, 5, 3, 5])
})
