import { SITE_KEY } from '../shared/check'
import { el } from '../shared/dom'

interface Turnstile {
  render(box: HTMLElement, options: Record<string, unknown>): string
}

let loading: Promise<Turnstile> | undefined

function load() {
  return (loading ??= new Promise<Turnstile>((done, failed) => {
    const script = document.createElement('script')
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
    script.onload = () => done((window as unknown as { turnstile: Turnstile }).turnstile)
    script.onerror = () => {
      loading = undefined
      script.remove()
      failed()
    }
    document.head.append(script)
  }))
}

/**
 * Gets a pass that shows the relay that a person opens this room. Most people
 * see nothing. Some have to tick a box, and if it can't work here, they can try again.
 */
export function provePerson(): Promise<string> {
  const sheet = el('div', { class: 'person' })
  document.body.append(sheet)
  return new Promise((done) => {
    const fail = () => {
      const again = el('button', {}, 'Try again')
      again.addEventListener('click', attempt)
      sheet.replaceChildren(el('p', {}, 'Couldn’t check that a person is here. Try again, or open this page in another browser.'), again)
      return true
    }
    const attempt = () => {
      const box = el('div')
      sheet.replaceChildren(box)
      load().then((turnstile) => turnstile.render(box, {
        sitekey: SITE_KEY,
        appearance: 'interaction-only',
        callback: (pass: string) => {
          sheet.remove()
          done(pass)
        },
        'error-callback': fail,
        'unsupported-callback': fail,
      })).catch(fail)
    }
    attempt()
  })
}
