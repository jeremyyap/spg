import { expect, test } from 'vitest'
import { isPerson } from './person'

const says = (answer: unknown) => (async () => Response.json(answer)) as unknown as typeof fetch

test('a good pass opens a room, and a bad, used or missing one does not', async () => {
  expect(await isPerson('s', 'pass', says({ success: true }))).toBe(true)
  expect(await isPerson('s', 'pass', says({ success: false, 'error-codes': ['invalid-input-response'] }))).toBe(false)
  expect(await isPerson('s', 'pass', says({ success: false, 'error-codes': ['timeout-or-duplicate'] }))).toBe(false)
  expect(await isPerson('s', '', says({ success: true }))).toBe(false)
})

test('trouble with the key or with Cloudflare never stops a party', async () => {
  expect(await isPerson('s', 'pass', says({ success: false, 'error-codes': ['invalid-input-secret'] }))).toBe(true)
  expect(await isPerson('s', 'pass', (async () => { throw new Error('down') }) as unknown as typeof fetch)).toBe(true)
})
