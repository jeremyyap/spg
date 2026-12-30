import { describe, expect, it } from 'vitest'
import { drag, framed, judge, pinch, sharpAt, type View } from './rules'

const view: View = { yaw: 0, pitch: 0, distance: 2 }

describe('camera', () => {
  it('goes back to where it was', () => {
    const v = drag(drag(view, 0.2, -0.1), -0.2, 0.1)
    expect(v.yaw).toBeCloseTo(0)
    expect(v.pitch).toBeCloseTo(0)
    expect(pinch(pinch(view, 1.4), 1 / 1.4).distance).toBeCloseTo(2)
  })
  it('stays above the ground, also when it steps back', () => {
    const low = pinch(drag(view, 0, 5), 1.8)
    expect(1.2 + low.distance * Math.sin(low.pitch)).toBeGreaterThanOrEqual(0.19)
  })
})

describe('score', () => {
  it('is full for a shot that is nearly right', () => expect(judge({ off: 0.03, size: 1.04, focus: 1 }).total).toBe(100))
  it('is nothing for a shot that is all wrong', () => expect(judge({ off: 2, size: 3, focus: -20 }).total).toBe(0))
  it('minds too small as much as too big', () => expect(judge({ off: 0, size: 1.25, focus: 0 })).toEqual(judge({ off: 0, size: 1 / 1.25, focus: 0 })))
  it('is not framed when only the place is right', () => expect(framed({ off: 0, size: 1.3, focus: 0 })).toBe(false))
})

it('knocks the focus out one way for bigger and the other way for smaller', () => {
  expect(sharpAt(5, 2, 2)).toBe(5)
  expect(sharpAt(5, 3, 2)).toBeGreaterThan(5)
  expect(sharpAt(5, 1.5, 2)).toBeLessThan(5)
})
