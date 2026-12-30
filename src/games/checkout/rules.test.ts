import { describe, expect, it } from 'vitest'
import { seeded } from '../../shared/maths'
import { about, STILL, unit, type Quat } from '../../shared/quat'
import { PRODUCTS } from './products'
import { aimOff, CONE, DWELL_MS, FIRST_EXTRA, FIRST_STICKER, FIRST_VEG, itemList, placeCodes, planBot, Scan, SIDES } from './rules'

const poses = (random: () => number): Quat[] => [
  STILL, about([1, 0, 0], 90), about([1, 1, 0], 54.7), about([0, 1, 0], 45),
  ...Array.from({ length: 300 }, () => unit([random() - 0.5, random() - 0.5, random() - 0.5, random() - 0.5])),
]

describe('the items', () => {
  it('gets harder at the right moments', () => {
    for (let seed = 0; seed < 50; seed++) {
      const list = itemList(seeded(seed))
      expect(list.findIndex((i) => i.kind === 'veg')).toBe(FIRST_VEG - 1)
      expect(list.findIndex((i) => i.kind === 'scan' && i.sticker)).toBeGreaterThanOrEqual(FIRST_STICKER - 1)
      const extras = list.map((i) => (i.kind === 'scan' ? PRODUCTS[i.product].extra : undefined))
      expect(extras.findIndex(Boolean)).toBe(FIRST_EXTRA - 1)
      // One of each kind by the time everything is mixed, and the same again in every eight.
      expect(extras.slice(0, 14).filter(Boolean)).toEqual(['shake', 'smooth', 'raise'])
      expect(extras.slice(14, 22).filter(Boolean).sort()).toEqual(['raise', 'shake', 'smooth'])
      expect(list.slice(14, 22).filter((i) => i.kind === 'scan' && i.sticker)).toHaveLength(2)
      list.forEach((item, i) => {
        if (item.kind !== 'veg') return
        expect(list[i + 1]?.kind).not.toBe('veg')
        expect(new Set(item.choices).size).toBe(4)
        expect(item.choices).toContain(item.veg)
      })
    }
  })
})

describe('the barcodes', () => {
  it('are never in front of the scanner already, and as far away for everyone', () => {
    const random = seeded(4)
    for (const q of poses(random))
      for (const far of [true, false])
        for (const sticker of [true, false]) {
          const codes = placeCodes({ kind: 'scan', product: 0, far, sticker }, q, random)
          const off = aimOff(q, codes.code)
          expect(off).toBeGreaterThan(CONE + 10)
          if (far) expect(off).toBeGreaterThan(120)
          else expect(off).toBeLessThan(130)
          expect(codes.sticker !== undefined).toBe(sticker)
          expect(codes.sticker).not.toBe(codes.code)
          if (sticker) expect(aimOff(q, codes.sticker!)).toBeGreaterThan(CONE + 10)
        }
  })

  it('are on the back of a packet, and never on the ends of a bottle', () => {
    const random = seeded(5)
    const find = (shape: string) => PRODUCTS.findIndex((p) => p.shape === shape)
    for (const q of poses(random))
      for (const far of [true, false]) {
        expect(placeCodes({ kind: 'scan', product: find('packet'), far, sticker: false }, q, random)).toEqual({ code: 1 })
        const { code } = placeCodes({ kind: 'scan', product: find('bottle'), far, sticker: false }, q, random)
        expect(code).toBeLessThan(4)
        expect(aimOff(q, code)).toBeGreaterThan(CONE + 10)
      }
  })

  it('scan once they have pointed away from the player for long enough', () => {
    const scan = new Scan({ code: 0 })
    expect(scan.look(STILL, 0)).toBeUndefined()
    const over = about([0, 1, 0], 180 - CONE + 2)
    expect(scan.look(over, 100)).toBeUndefined()
    expect(scan.look(over, 100 + DWELL_MS - 10)).toBeUndefined()
    // Waving past it starts all over again.
    expect(scan.look(STILL, 340)).toBeUndefined()
    expect(scan.look(over, 350)).toBeUndefined()
    expect(scan.look(over, 350 + DWELL_MS)).toBe('code')
    expect(new Scan({ code: 0 }).look(about([0, 1, 0], 180 - CONE - 2), 0)).toBeUndefined()
  })

  it('tell the sticker from the original', () => {
    const scan = new Scan({ code: 0, sticker: 1 })
    scan.look(STILL, 0)
    expect(scan.look(STILL, DWELL_MS)).toBe('sticker')
  })

  it('light the scanner up as they get closer', () => {
    const scan = new Scan({ code: 2 })
    const glow = [0, 30, 60, 90].map((a) => scan.glow(about([0, 1, 0], a)))
    expect(glow).toEqual([...glow].sort((a, b) => a - b))
    expect(glow[3]).toBe(1)
  })
})

it('has bots that end up in front of the scanner', () => {
  const random = seeded(9)
  for (const q of poses(random))
    for (let side = 0; side < SIDES.length; side++)
      expect(aimOff(planBot({ kind: 'scan', product: 0, far: true, sticker: false }, { code: side }, q, 0).to, side)).toBeLessThan(CONE)
})
