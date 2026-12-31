import { expect, test } from 'vitest'
import { MAX_STROKES } from '../src/shared/avatar'
import { FloodGuard, ROOM_SHARE, TV_SHARE } from './flood'

/** How many messages get through at this many a second. */
function sent(guard: FloodGuard, perSecond: number, seconds: number, from = 0) {
  for (let i = 0; i < perSecond * seconds; i++) if (!guard.allows(from + (i * 1000) / perSecond)) return i
  return perSecond * seconds
}

test('the busiest game never runs into it', () => {
  expect(sent(new FloodGuard(0), 30, 600)).toBe(18_000)
})

test('a phone can join with the biggest drawing, and play at once', () => {
  const guard = new FloodGuard(0)
  for (let i = 0; i < MAX_STROKES + 5; i++) expect(guard.allows(0)).toBe(true)
  expect(sent(guard, 30, 60)).toBe(1800)
})

test('a flood is noticed within seconds', () => {
  expect(sent(new FloodGuard(0), 1000, 10)).toBeLessThan(1500)
})

test('the TV may send more, but not without end', () => {
  expect(sent(new FloodGuard(0, TV_SHARE), 240, 60)).toBe(14_400)
  expect(sent(new FloodGuard(0, TV_SHARE), 5000, 10)).toBeLessThan(12_000)
})

test('a full room can join with the biggest drawings, and play at once', () => {
  const guard = new FloodGuard(0, ROOM_SHARE)
  for (let i = 0; i < 16 * (MAX_STROKES + 5); i++) expect(guard.allows(0)).toBe(true)
  expect(sent(guard, 16 * 30, 60)).toBe(16 * 30 * 60)
})
