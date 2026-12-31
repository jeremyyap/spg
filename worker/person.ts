/** The mistakes that are about the visitor. The others are about the keys or about Cloudflare. */
const FAILED = ['missing-input-response', 'invalid-input-response', 'timeout-or-duplicate']

/** Asks Cloudflare whether this pass came from a person. When Cloudflare can't say, the party goes on. */
export async function isPerson(secret: string, pass: string, ask: typeof fetch = fetch) {
  if (!pass) return false
  try {
    const answer = await ask('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      body: new URLSearchParams({ secret, response: pass }),
      signal: AbortSignal.timeout(5000),
    })
    const { success, 'error-codes': errors = [] } = (await answer.json()) as { success: boolean; 'error-codes'?: string[] }
    if (!success) console.warn('Turnstile said no', errors)
    return success || !errors.some((e) => FAILED.includes(e))
  } catch (e) {
    console.warn('Turnstile did not answer', e)
    return true
  }
}
