import '../shared/base.css'
import './phone.css'
import { avatarCanvas, changes, drawAvatar } from '../shared/avatar'
import { keepAwake } from '../shared/awake'
import { el } from '../shared/dom'
import { ALL_GAME_IDS, GAMES, type GameId } from '../shared/games'
import { RoomSocket } from '../shared/net'
import { CODE_LENGTH, isRoomCode, randomId, type TvMsg } from '../shared/protocol'
import { ordinal } from '../shared/ranking'
import { cleanPlan, type Plan } from '../shared/series'
import { gameGrid } from '../shared/setup'
import { Synth } from '../shared/synth'
import { Easel, savedAvatar } from './draw'
import { lookUp, type Final } from './game'
import { phoneGames } from './games'
import { Sensors, watchFingers } from './sensors'
import { gamesList, HostSetup, planSummary, soFar } from './series'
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

const games = phoneGames({
  show,
  send: (m) => socket.send(m),
  canMove: () => canMove,
  canFlip: () => canMove && sensors.canTurn,
  sound,
})
/** The game that is on. */
let now: GameId = 'lo-hei'
// A game that isn't on ignores these.
sensors.onMotion = (m) => ALL_GAME_IDS.forEach((id) => games[id].motion?.(m))
preventZoom()
watchFingers((t) => ALL_GAME_IDS.forEach((id) => games[id].touch?.(t)))

function stopGames() {
  for (const id of ALL_GAME_IDS) games[id].stop()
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
    maxlength: String(CODE_LENGTH), autocapitalize: 'characters', autocomplete: 'off', autocorrect: 'off',
    spellcheck: 'false', 'aria-label': 'Room code', placeholder: 'BCDFG',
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
      if (document.body.dataset.screen === 'lobby') showLobby()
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
    stopGames()
    if (reason === 'replaced') show('lost', big('Playing in another tab'))
    else if (reason === 'removed') show('lost', big('You’ve left the table'), small('Someone at the TV removed you.'))
    else if (reason === 'no-tv') askForCode(`Room ${code} has closed. Is there a new code on the TV?`)
    else if (reason === 'flood') show('lost', big('Disconnected'), small('This phone sent too much at once.'), button('Join again', () => location.reload()))
    else show('lost', big('Table’s full'), small('Ask someone to give up a seat.'), button('Try again', () => location.reload()))
  }
}

// Coming back from the lock screen can leave the sound paused.
document.addEventListener('visibilitychange', () => document.hidden || !socket || sound.unlock())

// ---- Playing ----

/** The TV may be new, or may have missed something, so it gets the whole drawing again. */
function sayHello() {
  socket.send({ t: 'hello' })
  for (const c of changes([], avatar)) socket.send({ t: 'avatar', ...c })
}

function wear(m: { color: string; ink: string }) {
  document.body.style.setProperty('--c', m.color)
  document.body.style.setProperty('--on-c', m.ink)
}

function onTv(m: TvMsg) {
  switch (m.t) {
    case 'tv-here':
      return sayHello()
    case 'tv-gone':
      stopGames()
      return show('lost', big('Waiting for the TV'), small(`Is room ${code} open there?`))
    case 'full':
      return show('lost', big('Table’s full'), button('Try again', sayHello))
    case 'lobby':
      wear(m)
      lobby = m
      return drawing ? showEasel() : showLobby()
    case 'wear':
      return wear(m)
    case 'card':
      drawing = false
      now = m.game
      stopGames()
      return show('card', small(m.turn ? `Game ${m.turn.number} of ${m.turn.of}` : 'Up next'), big(GAMES[m.game].name), small('Look up'))
    case 'choose-game':
      return showChoice(m)
    case 'end':
      return showEnd(m)
    case 'next-game':
      drawing = false
      return show('lost', big('You’re in the next one'), small('A game is on. Your seat is saved.'))
    case 'final':
      stopGames()
      return showFinal(m)
    case 'seat':
      drawing = false
      now = m.game
      return wear(m)
    case 'tutorial':
      return showTutorial(m.ready, m.game)
    case 'starting':
      return showStarting(m.ms)
    case 'look-up':
      stopGames()
      return show('look', lookUp())
  }
  games[now].on(m)
}

const goOn = (text: string) => button(text, () => socket.send({ t: 'start' }))
const toLobby = () => button('Back to the lobby', () => socket.send({ t: 'to-lobby' }), 'plain')

function showFinal(m: Final) {
  const next = !m.lead ? [] : m.series ? [goOn(m.next)] : [goOn(m.next), toLobby()]
  const over = games[m.game]
  if (m.mine && over.results) return over.results(m, ...next)
  show('final',
    small(GAMES[m.game].name),
    el('div', {}, big(ordinal(m.rank)), small(`Score ${m.score}${m.series ? `, +${m.series.points} in the series` : ''}`)),
    ...(m.series ? [soFar(m.series)] : []), ...next)
}

/** A vote for the next game, or last place's choice. */
function showChoice({ last, number, games: offered, mine }: Extract<TvMsg, { t: 'choose-game' }>) {
  stopGames()
  let picked = mine
  const draw = () => {
    const grid = gameGrid(picked ? [picked] : [], (game) => {
      socket.send({ t: 'pick', game })
      if (last) return
      picked = game
      draw()
    }, offered)
    if (offered.length < 7) grid.classList.add('two')
    show('choose',
      big(!last ? `Vote for game ${number}` : number > 1 ? 'You’re last, so you pick' : 'You pick the first game'),
      grid,
      small(last ? 'Tap the next game.' : picked ? 'Change your mind until time’s up.' : 'Tap the game you want.'))
  }
  draw()
}

function showEnd(m: Extract<TvMsg, { t: 'end' }>) {
  show('end',
    small('End of the series'),
    el('div', {}, big(ordinal(m.place)), small(`${m.points} ${m.points === 1 ? 'point' : 'points'}`)),
    gamesList(m.games),
    ...(m.lead ? [el('div', { class: 'go' }, goOn('Another series'), toLobby())] : []))
}

/** What the TV last said about the lobby. */
let lobby: Extract<TvMsg, { t: 'lobby' }>
let avatar = savedAvatar()
/** Whether the player is drawing. News about the lobby waits until they're done. */
let drawing = false

function showEasel() {
  // Someone else joining, for example, shouldn't interrupt a line.
  if (document.body.dataset.screen === 'draw') return
  drawing = true
  stopGames()
  const easel = new Easel(avatar, (next) => {
    for (const c of changes(avatar, next)) socket.send({ t: 'avatar', ...c })
    avatar = next
  })
  show('draw', easel.root, button('Done', () => {
    drawing = false
    showLobby()
  }))
}

/** The host's settings. Which page is open is the phone's own business. */
const setup = new HostSetup((change: Partial<Plan>) => {
  lobby.plan = cleanPlan(change, lobby.plan)
  if (Object.keys(change).length) socket.send({ t: 'plan', plan: lobby.plan })
  showLobby()
}, () => socket.send({ t: 'start' }))

/** How far down each page of the settings is. */
const scrolled: Record<string, number> = {}

function showLobby() {
  const { name, lead, host, plan, color, ink } = lobby
  stopGames()
  const face = avatarCanvas()
  drawAvatar(face, { avatar, color, ink })
  const me = el('button', { class: 'me', 'aria-label': 'Draw your avatar' }, face)
  me.addEventListener('click', showEasel)
  const who = el('div', { class: 'who' }, me,
    el('div', {}, el('b', {}, name),
      el('p', {},
        button(avatar.length ? 'Redraw' : 'Draw', showEasel, 'plain'),
        button('Change name', () => socket.send({ t: 'rename' }), 'plain'))))
  const warnings = [
    ...(awake ? [] : [el('p', { class: 'small warn' }, 'This phone may go to sleep. Turn off low power mode, or set auto-lock to a few minutes.')]),
  ]
  const links = canMove ? [useTouch(showLobby)] : []
  // The page is drawn again after every change, and the settings shouldn't jump. Each page keeps its own place.
  const before = document.querySelector<HTMLElement>('.setup')
  if (before) scrolled[before.dataset.page!] = before.scrollTop
  if (lead) show('lobby', ...setup.nodes(plan, who, warnings, links))
  else show('lobby', who, planSummary(plan, !plan.series ? games[plan.game].lobby() : undefined), el('div', { class: 'go' }, ...warnings, ...links, small(`${host} starts the game.`)))
  const list = document.querySelector<HTMLElement>('.setup')
  if (list) list.scrollTop = scrolled[list.dataset.page!] ?? 0
}

function useTouch(then: () => void) {
  return button('Motion not working? Use touch', () => {
    canMove = false
    sensors.stop()
    then()
  }, 'plain')
}

let tutorial: PhoneTutorial | undefined

function showTutorial(ready: boolean, game: GameId) {
  // The TV answers a tap on Ready, and that shouldn't redraw the practice.
  if (tutorial && ready && document.body.dataset.screen === 'tutorial') return tutorial.setReady()
  stopGames()
  now = game
  tutorial = new PhoneTutorial(games[game].practise(), ready, () => socket.send({ t: 'ready' }), games[game].readyInside)
  const parts = [...tutorial.nodes]
  // Trying the moves is how you find out. A phone held sideways has no room for this.
  if (canMove && games[game].usesMotion && !games[game].readyInside) {
    const touch = useTouch(() => {
      games[game].motionOff?.()
      touch.remove()
    })
    parts.push(touch)
  }
  show('tutorial', ...parts)
}

function showStarting(ms: number) {
  stopGames()
  const clock = big('')
  const end = performance.now() + ms
  const count = () => {
    clock.textContent = String(Math.max(1, Math.ceil((end - performance.now()) / 1000)))
    if (clock.isConnected && performance.now() < end) setTimeout(count, 100)
  }
  const own = games[now].getReady?.(clock)
  if (own) show('starting', own)
  else show('starting', small('Get ready'), clock)
  count()
}

// A long press shouldn't bring up a menu.
document.addEventListener('contextmenu', (e) => e.preventDefault())

if (isRoomCode(code)) askToJoin()
else askForCode()
