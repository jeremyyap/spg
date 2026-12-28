import '../shared/base.css'
import './phone.css'
import { el } from '../shared/dom'
import { RoomSocket } from '../shared/net'
import { isRoomCode, randomId, type TvMsg } from '../shared/protocol'
import { ordinal } from '../shared/ranking'
import { Synth } from '../shared/synth'
import { LoHeiPhone } from '../games/lo-hei/phone'
import { prepList } from '../games/lo-hei/rules'
import { Sensors, watchFingers } from './sensors'
import { PhoneTutorial } from './tutorial'

const ui = document.querySelector<HTMLElement>('#ui')!
const code = (new URLSearchParams(location.search).get('r') ?? '').toUpperCase()
const sensors = new Sensors()
const sound = new Synth()
let socket: RoomSocket
/** Without motion, every shake or tilt has a touch version instead. */
let canMove = false

const game = new LoHeiPhone({
  show,
  send: (m) => socket.send(m),
  canMove: () => canMove,
  sound,
})
sensors.onMotion = (m) => game.motion(m)
watchFingers((t) => game.touch(t))

function show(name: string, ...children: (Node | string)[]) {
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
    sound.unlock()
    canMove = await sensors.start()
    connect()
    void keepAwake()
  })
  show('join', big('Lo Hei'), small(`Room ${code}`), join, small('Your phone may ask to use motion. Allow it so you can grate, pound and pour.'))
}

function connect() {
  let id = localStorage.getItem('phone')
  if (!id) localStorage.setItem('phone', (id = randomId()))
  socket = new RoomSocket(RoomSocket.url(code, 'phone', id))
  socket.onMessage = (m: TvMsg) => onTv(m)
  socket.onLost = () => {
    game.stop()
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
      game.stop()
      return show('lost', big('Waiting for the TV'), small(`Is room ${code} open there?`))
    case 'full':
      return show('lost', big('Table’s full'), button('Try again', () => socket.send({ t: 'hello' })))
    case 'lobby':
      wear(m)
      return showLobby(m.name, m.lead)
    case 'next-game':
      return show('lost', big('You’re in the next one'), small('A game is on. Your seat is saved.'))
    case 'final':
      game.stop()
      return show('final', big(ordinal(m.rank)), small(`${m.score} in Lo Hei, +${m.points} party ${m.points === 1 ? 'point' : 'points'}`),
        ...(m.lead ? [button('Play again', () => socket.send({ t: 'start' }))] : []))
    case 'seat':
      return wear(m)
    case 'tutorial':
      return showTutorial(m.ready)
    case 'starting':
      return showStarting(m.ms)
    default:
      return game.on(m)
  }
}

const practice = prepList()

function showLobby(name: string, lead: boolean) {
  const parts: Node[] = [
    el('div', { class: 'who' }, el('b', {}, name), button('Change name', () => socket.send({ t: 'rename' }), 'plain')),
    el('div', { class: 'try' }, small('Practise here'), game.practise(practice)),
  ]
  if (canMove)
    parts.push(button('Motion not working? Use touch', () => {
      canMove = false
      sensors.stop()
      game.resetStation()
      showLobby(name, lead)
    }, 'plain'))
  parts.push(lead ? button('Start', () => socket.send({ t: 'start' })) : small('The first guest starts the game.'))
  show('lobby', ...parts)
}

let tutorial: PhoneTutorial | undefined

function showTutorial(ready: boolean) {
  // The TV answers a tap on Ready, and that shouldn't redraw the practice.
  if (tutorial && ready && document.body.dataset.screen === 'tutorial') return tutorial.setReady()
  tutorial = new PhoneTutorial(game.practise(practice), ready, () => socket.send({ t: 'ready' }))
  show('tutorial', ...tutorial.nodes)
}

function showStarting(ms: number) {
  game.stop()
  const clock = big('')
  const end = performance.now() + ms
  const count = () => {
    clock.textContent = String(Math.max(1, Math.ceil((end - performance.now()) / 1000)))
    if (clock.isConnected && performance.now() < end) setTimeout(count, 100)
  }
  show('starting', small('Get ready'), clock)
  count()
}

// A long press shouldn't bring up a menu.
document.addEventListener('contextmenu', (e) => e.preventDefault())

if (isRoomCode(code)) askToJoin()
else askForCode()
