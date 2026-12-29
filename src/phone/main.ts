import '../shared/base.css'
import './phone.css'
import { keepAwake } from '../shared/awake'
import { el } from '../shared/dom'
import { GAMES, otherGame, type GameId } from '../shared/games'
import { RoomSocket } from '../shared/net'
import { isRoomCode, randomId, type TvMsg } from '../shared/protocol'
import { ordinal } from '../shared/ranking'
import { Synth } from '../shared/synth'
import { BakKwaPhone } from '../games/bak-kwa/phone'
import { HuPhone } from '../games/hu/phone'
import { LoHeiPhone } from '../games/lo-hei/phone'
import { PaintPhone } from '../games/paint-the-stop/phone'
import { prepList } from '../games/lo-hei/rules'
import { Sensors, watchFingers } from './sensors'
import { PhoneTutorial } from './tutorial'
import { preventZoom } from './zoom'

const ui = document.querySelector<HTMLElement>('#ui')!
const code = (new URLSearchParams(location.search).get('r') ?? '').toUpperCase()
const sensors = new Sensors()
const sound = new Synth()
let socket: RoomSocket
/** Without motion, every shake or tilt has a touch version instead. */
let canMove = false
/** False when the phone may go dark in the middle of a game. */
let awake = true

const loHei = new LoHeiPhone({
  show,
  send: (m) => socket.send(m),
  canMove: () => canMove,
  sound,
})
const bakKwa = new BakKwaPhone({
  show,
  send: (m) => socket.send(m),
  canFlip: () => canMove && sensors.canTurn,
  sound,
})
const paint = new PaintPhone({ show, send: (m) => socket.send(m), sound })
const hu = new HuPhone({ show, send: (m) => socket.send(m), sound })
// A game that isn't on ignores these.
sensors.onMotion = (m) => {
  loHei.motion(m)
  bakKwa.motion(m)
}
preventZoom()
watchFingers((t) => {
  loHei.touch(t)
  bakKwa.touch(t)
})

function stopGames() {
  loHei.stop()
  bakKwa.stop()
  paint.stop()
  hu.stop()
}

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
    void keepAwake((on) => {
      awake = on
      // Only the lobby has room for the warning.
      if (inLobby()) redrawLobby?.()
    })
  })
  show('join', big('SPG'), small(`Room ${code}`), join, small('Your phone may ask to use motion. Allow it, because your phone is what you’ll shake, tip and flip.'))
}

function connect() {
  let id = localStorage.getItem('phone')
  if (!id) localStorage.setItem('phone', (id = randomId()))
  socket = new RoomSocket(RoomSocket.url(code, 'phone', id))
  socket.onMessage = (m: TvMsg) => onTv(m)
  socket.onLost = () => {
    stopGames()
    show('lost', big('Reconnecting'))
  }
  socket.onRefused = (reason) => {
    if (reason === 'replaced') show('lost', big('Playing in another tab'))
    else show('lost', big('Table’s full'), small('Ask someone to give up a seat.'), button('Try again', () => location.reload()))
  }
}

// Coming back from the lock screen can leave the sound paused.
document.addEventListener('visibilitychange', () => document.hidden || !socket || sound.unlock())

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
      stopGames()
      return show('lost', big('Waiting for the TV'), small(`Is room ${code} open there?`))
    case 'full':
      return show('lost', big('Table’s full'), button('Try again', () => socket.send({ t: 'hello' })))
    case 'lobby':
      wear(m)
      bakKwa.stop()
      return showLobby(m.name, m.lead, m.game)
    case 'next-game':
      return show('lost', big('You’re in the next one'), small('A game is on. Your seat is saved.'))
    case 'final':
      stopGames()
      return showFinal(m)
    case 'seat':
      return wear(m)
    case 'tutorial':
      return showTutorial(m.ready, m.game)
    case 'starting':
      return showStarting(m.ms)
  }
  if (m.t === 'pt-stop') paint.on(m)
  else if (m.t === 'hu-turn' || m.t === 'hu-end') hu.on(m)
  else if (m.t === 'bk-hold' || m.t === 'bk-side' || m.t === 'bk-swap' || m.t === 'bk-rest') bakKwa.on(m)
  else loHei.on(m)
}

function showFinal(m: Extract<TvMsg, { t: 'final' }>) {
  const next = m.lead ? [
    button('Play again', () => socket.send({ t: 'start' })),
    button(`Play ${GAMES[otherGame(m.game)].name}`, () => socket.send({ t: 'start', game: otherGame(m.game) }), 'plain'),
  ] : []
  if (m.stops) return paint.results(m, ...next)
  show('final', big(ordinal(m.rank)), small(`${m.score} in ${GAMES[m.game].name}, +${m.points} party ${m.points === 1 ? 'point' : 'points'}`), ...next)
}

const practice = prepList()
const inLobby = () => document.body.dataset.screen === 'lobby'
let redrawLobby: (() => void) | undefined

function showLobby(name: string, lead: boolean, game: GameId) {
  redrawLobby = () => showLobby(name, lead, game)
  const parts: Node[] = [
    el('div', { class: 'who' }, el('b', {}, name), button('Change name', () => socket.send({ t: 'rename' }), 'plain')),
  ]
  if (game === 'lo-hei') parts.push(el('div', { class: 'try' }, small('Practise here'), loHei.practise(practice)))
  else if (game === 'hu') {
    loHei.stop()
    parts.push(el('div', { class: 'try' }, big(GAMES[game].name), small('Wait for the mahjong tile that completes the hand. No shaking needed.')))
  } else if (game === 'paint-the-stop') {
    loHei.stop()
    parts.push(el('div', { class: 'try' }, big(GAMES[game].name), small('Paint MRT stations in the colours of their lines. No shaking needed.')))
  } else {
    loHei.stop()
    parts.push(el('div', { class: 'try' }, big(GAMES[game].name), small(sensors.canTurn && canMove ? 'Your phone is the meat. You’ll flip it with both hands.' : 'Swipe to flip the meat.')))
  }
  if (!awake) parts.push(el('p', { class: 'small warn' }, 'This phone may go to sleep. Turn off low power mode, or set auto-lock to a few minutes.'))
  if (canMove && (game === 'lo-hei' || game === 'bak-kwa'))
    parts.push(button('Motion not working? Use touch', () => {
      canMove = false
      sensors.stop()
      loHei.resetStation()
      showLobby(name, lead, game)
    }, 'plain'))
  if (lead) {
    const other = otherGame(game)
    parts.push(
      button(`Start ${GAMES[game].name}`, () => socket.send({ t: 'start' })),
      button(`Play ${GAMES[other].name} instead`, () => socket.send({ t: 'choose', game: other }), 'plain'))
  } else parts.push(small('The first guest starts the game.'))
  show('lobby', ...parts)
}

let tutorial: PhoneTutorial | undefined
/** The game whose tutorial was last on. */
let now: GameId = 'lo-hei'

function showTutorial(ready: boolean, game: GameId) {
  // The TV answers a tap on Ready, and that shouldn't redraw the practice.
  if (tutorial && ready && document.body.dataset.screen === 'tutorial') return tutorial.setReady()
  stopGames()
  now = game
  tutorial = new PhoneTutorial(
    game === 'lo-hei' ? loHei.practise(practice) : game === 'bak-kwa' ? bakKwa.practise() : game === 'hu' ? hu.practise() : paint.practise(), ready, () => socket.send({ t: 'ready' }), game === 'bak-kwa')
  show('tutorial', ...tutorial.nodes)
}

function showStarting(ms: number) {
  stopGames()
  const clock = big('')
  const end = performance.now() + ms
  const count = () => {
    clock.textContent = String(Math.max(1, Math.ceil((end - performance.now()) / 1000)))
    if (clock.isConnected && performance.now() < end) setTimeout(count, 100)
  }
  if (now === 'bak-kwa') show('starting', bakKwa.getReady(clock))
  else show('starting', small('Get ready'), clock)
  count()
}

// A long press shouldn't bring up a menu.
document.addEventListener('contextmenu', (e) => e.preventDefault())

if (isRoomCode(code)) askToJoin()
else askForCode()
