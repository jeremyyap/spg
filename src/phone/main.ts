import '../shared/base.css'
import './phone.css'
import { el } from '../shared/dom'
import { RoomSocket } from '../shared/net'
import { isRoomCode, randomId, type TvMsg } from '../shared/protocol'
import { ordinal } from '../shared/ranking'
import { Shaker } from './motion'
import { onSwipeUp } from './swipe'

const ui = document.querySelector<HTMLElement>('#ui')!
const code = (new URLSearchParams(location.search).get('r') ?? '').toUpperCase()
const shaker = new Shaker()
let socket: RoomSocket
let control: 'shake' | 'swipe' = 'swipe'
let screen = ''
/** The toss being made right now, if there is one. */
let toss: { round: number; timer: number } | undefined

function show(name: string, ...children: (Node | string)[]) {
  screen = name
  document.body.dataset.screen = name
  ui.replaceChildren(...children)
}

const big = (text: string) => el('p', { class: 'big' }, text)
const small = (text: string) => el('p', { class: 'small' }, text)

function button(text: string, onTap: () => void, kind = 'main') {
  const b = el('button', { class: kind }, text)
  b.addEventListener('click', onTap)
  return b
}

// ---- Joining ----

function askForCode(problem = '') {
  const input = el('input', {
    maxlength: '4', autocapitalize: 'characters', autocomplete: 'off', autocorrect: 'off',
    spellcheck: 'false', 'aria-label': 'Room code', placeholder: 'ABCD',
  }) as HTMLInputElement
  const form = el('form', {}, input, el('button', { class: 'main' }, 'Next'))
  form.addEventListener('submit', (e) => {
    e.preventDefault()
    const typed = input.value.trim().toUpperCase()
    // Loading a new page also clears the typing history. Otherwise shaking an
    // iPhone brings up its "Undo Typing" message.
    if (isRoomCode(typed)) location.replace(`${location.pathname}?r=${typed}`)
  })
  show('code', big('Which room?'), small(problem || 'The code is on the TV.'), form)
}

function askToJoin() {
  const join = button('Sit down', async () => {
    join.setAttribute('disabled', '')
    join.textContent = 'Finding your seat'
    control = (await shaker.start()) ? 'shake' : 'swipe'
    connect()
    void keepAwake()
  })
  show('join', big('Lo Hei'), small(`Room ${code}`), join, small('Your phone may ask to use motion. Allow it so you can shake.'))
}

function connect() {
  let id = localStorage.getItem('phone')
  if (!id) localStorage.setItem('phone', (id = randomId()))
  socket = new RoomSocket(RoomSocket.url(code, 'phone', id))
  socket.onMessage = (m: TvMsg) => onTv(m)
  socket.onLost = () => {
    endToss()
    show('lost', big('Reconnecting'))
  }
  socket.onRefused = (reason) => {
    if (reason === 'replaced') show('lost', big('Playing in another tab'))
    else show('lost', big('Table’s full'), small('Ask someone to give up a seat.'), button('Try again', () => location.reload()))
  }
}

/** Without this the screen goes dark while waiting. It needs https. */
async function keepAwake() {
  const lock = () => navigator.wakeLock?.request('screen').catch(() => {})
  await lock()
  document.addEventListener('visibilitychange', () => void (document.hidden || lock()))
}

// ---- Playing ----

function wear(m: { color: string; ink: string }) {
  document.body.style.setProperty('--c', m.color)
  document.body.style.setProperty('--on-c', m.ink)
}

function onTv(m: TvMsg) {
  switch (m.t) {
    case 'tv-here':
      return socket.send({ t: 'hello' })
    case 'tv-gone':
      endToss()
      return show('lost', big('Waiting for the TV'), small(`Is room ${code} open there?`))
    case 'full':
      return show('lost', big('Table’s full'), button('Try again', () => socket.send({ t: 'hello' })))
    case 'lobby':
      wear(m)
      return showLobby(m.name, m.lead)
    case 'next-game':
      return show('lost', big('You’re in the next one'), small('A game is on. Your seat is saved.'))
    case 'wait':
      wear(m)
      endToss()
      return show('wait', small(m.name), big('Wait for the shout'))
    case 'go':
      return startToss(m.round, m.ms)
    case 'result':
      return m.over
        ? show('over', big('0'), small('Over the line'))
        : show('scored', big(`+${m.score}`), ...(m.score ? [] : [small('No toss')]))
    case 'final':
      return show('final', big(ordinal(m.rank)), small(`${m.total} in Lo Hei, +${m.points} party ${m.points === 1 ? 'point' : 'points'}`),
        ...(m.lead ? [button('Play again', () => socket.send({ t: 'start' }))] : []))
  }
}

function showLobby(name: string, lead: boolean) {
  const meter = el('div', { class: 'meter' }, el('i', {}), el('b', {}, '0'))
  const change = button('Change name', () => socket.send({ t: 'rename' }), 'plain')
  const how = control === 'shake' ? 'Try a shake. Hold on tight.' : 'Try it: swipe up to toss.'
  const parts: Node[] = [el('div', {}, big(name), change), el('div', { class: 'try' }, small(how), meter)]
  if (control === 'shake')
    parts.push(button('Swipe instead of shaking', () => {
      control = 'swipe'
      shaker.stop()
      showLobby(name, lead)
    }, 'plain'))
  parts.push(lead ? button('Start', () => socket.send({ t: 'start' })) : small('The first guest starts the game.'))
  show('lobby', ...parts)
}

/** The practice meter holds the best recent try for a moment. */
let practice = { best: 0, until: 0 }
function practise(height: number) {
  const now = performance.now()
  if (height >= practice.best || now > practice.until) practice = { best: height, until: now + 1200 }
  const bar = document.querySelector<HTMLElement>('.meter i')
  if (!bar) return
  bar.style.transform = `scaleX(${practice.best / 100})`
  document.querySelector('.meter b')!.textContent = String(practice.best)
}

function startToss(round: number, ms: number) {
  endToss()
  shaker.reset()
  show('go', big(control === 'shake' ? 'Shake!' : 'Swipe up!'))
  navigator.vibrate?.(60)
  toss = {
    round,
    timer: window.setTimeout(() => sendToss(control === 'shake' ? shaker.height : 0), ms),
  }
}

function sendToss(height: number) {
  if (!toss) return
  socket.send({ t: 'toss', round: toss.round, height })
  endToss()
  show('sent', big('Look up'))
}

function endToss() {
  window.clearTimeout(toss?.timer)
  toss = undefined
}

shaker.onLevel = (height) => {
  if (screen === 'lobby') practise(height)
}
onSwipeUp((height) => {
  if (control !== 'swipe') return
  if (screen === 'lobby') practise(height)
  else if (toss) sendToss(height)
})
// Double taps and long presses do nothing useful here.
document.addEventListener('contextmenu', (e) => e.preventDefault())

if (isRoomCode(code)) askToJoin()
else askForCode()
