import { describe, expect, it } from 'vitest'
import { botPhoto, planBot } from './bot'
import { bomberAt, drag, FOCUS_RANGE, framed, judge, pinch, readPhoto, Roll, sharpAt, verdict, type View } from './rules'
import { SCENES } from './shots'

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

describe('shots', () => {
  const many = (seed: number, practice = false) => {
    const roll = new Roll(seed, practice)
    return Array.from({ length: 36 }, (_, n) => roll.shot(n))
  }
  it('are the same on the phone and the TV, in whatever order they are asked for', () => {
    const roll = new Roll(7)
    expect(roll.shot(20)).toEqual(many(7)[20])
    expect(roll.shot(3)).toEqual(many(7)[3])
    expect(many(8)).not.toEqual(many(7))
  })
  it('show every scene before one comes back, and never one twice in a row', () => {
    for (let seed = 0; seed < 50; seed++) {
      const scenes = many(seed).map((s) => s.scene)
      expect(new Set(scenes.slice(0, SCENES.length)).size).toBe(SCENES.length)
      scenes.forEach((s, i) => expect(s).not.toBe(scenes[i - 1]))
    }
  })
  it('start wrong, and can always be made perfect', () => {
    for (const shot of [...many(1), ...many(2)]) {
      const right = SCENES[shot.scene].right
      expect(verdict(shot, { view: shot.start, blur: 0, ms: 0 }).points).toBeLessThan(3)
      expect(readPhoto([right.yaw, right.pitch, right.distance], 0, 0)!.view).toEqual(right)
      expect(verdict(shot, { view: right, blur: 0, ms: 0 })).toMatchObject({ points: 3, says: 'Perfect!' })
      expect(Math.abs(shot.sharp)).toBeLessThan(FOCUS_RANGE)
    }
  })
  it('say what is wrong', () => {
    const shot = many(1)[0]
    const { right } = SCENES[shot.scene]
    const says = (v: View, blur = 0) => verdict(shot, { view: v, blur, ms: 0 }).says
    expect(says(right, 12)).toBe('Blurry')
    expect(says(pinch(right, 1.3))).toBe('Too big')
    expect(says(pinch(right, 0.75))).toBe('Too small')
    expect(says(drag(right, 0.3, 0))).toBe('Off target')
  })
})

describe('photobombers', () => {
  const shots = Array.from({ length: 30 }, (_, seed) => new Roll(seed).shot(8))
  it('leave the first five shots alone', () => {
    const roll = new Roll(3)
    expect([0, 1, 2, 3, 4, 5].map((n) => roll.shot(n).crossings.length > 0)).toEqual([false, false, false, false, false, true])
  })
  it('always leave a gap of a second', () => {
    for (const { crossings } of shots) crossings.slice(1).forEach((c, i) => expect(c.at - crossings[i].at - crossings[i].ms).toBeGreaterThanOrEqual(1000))
  })
  it('take 2 points off, and never go below 0', () => {
    for (const shot of shots) {
      const [c] = shot.crossings
      const { right } = SCENES[shot.scene]
      const ms = c.at + c.ms / 2
      expect(bomberAt(shot, c.at - 1)).toBeUndefined()
      expect(verdict(shot, { view: right, blur: 0, ms })).toMatchObject({ before: 3, points: 1, bomber: c.kind })
      expect(verdict(shot, { view: right, blur: 7, ms })).toMatchObject({ before: 2, points: 0 })
    }
  })
})

it('turns down photos that are not numbers', () => {
  expect(readPhoto([0, 0], 0, 0)).toBeUndefined()
  expect(readPhoto([0, 0, 'far'], 0, 0)).toBeUndefined()
  expect(readPhoto([0, NaN, 2], 0, 0)).toBeUndefined()
  expect(readPhoto([0, 0, 1000], 0, 0)!.view.distance).toBeLessThan(5)
})

it('has bots that end up where they meant to', () => {
  const shot = new Roll(1).shot(0)
  const plan = planBot(shot, () => 0.5)
  expect(verdict(shot, botPhoto(shot, plan, 0)).points).toBeLessThan(3)
  expect(verdict(shot, botPhoto(shot, plan, plan.ms)).points).toBe(3)
})
