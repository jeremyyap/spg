import { expect, test } from 'vitest'
import { change, changes, decode, encode, isStroke, MAX_POINTS, PAINTS, type Stroke } from './avatar'

const line = (n: number, seed = 0) => encode(seed % PAINTS.length, seed % 3, Array.from({ length: n }, (_, i) => ({ x: (i * 7 + seed) % 512, y: (i * 13) % 512 })))

test('a stroke comes back as it was drawn', () => {
  const points = [{ x: 0, y: 511 }, { x: 511, y: 0 }, { x: 300, y: 77 }]
  expect(decode(encode(13, 2, points))).toEqual({ paint: 13, brush: 2, points })
})

test('a finger off the paper stays on its edge', () => {
  expect(decode(encode(0, 0, [{ x: -40, y: 900.4 }])).points).toEqual([{ x: 0, y: 511 }])
})

test('only strokes count as strokes', () => {
  PAINTS.forEach((_, i) => expect(isStroke(encode(i, 1, [{ x: 1, y: 2 }]))).toBe(true))
  for (const bad of ['', '00', '0012', 'z0abc', '03abc', '00ab!', 7, null, line(MAX_POINTS + 1)]) expect(isStroke(bad)).toBe(false)
})

const send = (tv: Stroke[], before: Stroke[], after: Stroke[]) => changes(before, after).reduce(change, tv)

test('the TV follows drawing, undoing, clearing and undoing that', () => {
  const [a, b, c] = [line(4, 1), line(5, 2), line(6, 3)]
  let tv: Stroke[] = []
  let phone: Stroke[] = []
  for (const next of [[a], [a, b], [a], [a, c], [], [a, c]]) {
    tv = send(tv, phone, next)
    phone = next
    expect(tv).toEqual(next)
  }
})

test('a big drawing fits through the relay, and replaces what was there', () => {
  const big = Array.from({ length: 60 }, (_, i) => line(1 + ((i * 97) % MAX_POINTS), i))
  for (const m of changes([], big)) expect(JSON.stringify({ t: 'avatar', ...m }).length).toBeLessThanOrEqual(2048)
  expect(send([line(3)], [], big)).toEqual(big)
})

test('nonsense changes nothing', () => {
  const tv = [line(3)]
  for (const m of [{ from: 5, strokes: [] }, { from: -1, strokes: [] }, { from: 0, strokes: ['?'] }, { from: 0 }]) expect(change(tv, m as never)).toBe(tv)
})
