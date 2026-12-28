import QRCode from 'qrcode'
import '../shared/base.css'
import './tv.css'
import { LoHei, type Seat } from '../games/lo-hei/game'
import { LoHeiScene } from '../games/lo-hei/scene'
import { loHeiTutorial } from '../games/lo-hei/tutorial'
import { el } from '../shared/dom'
import { RoomSocket } from '../shared/net'
import { NAMES, SEAT_COLORS } from '../shared/palette'
import { randomId, type PhoneMsg, type TvMsg } from '../shared/protocol'
import { ordinal, rank } from '../shared/ranking'
import { Sound } from './sound'
import { Tutorial } from './tutorial'

/** Someone playing alone still gets an opponent. */
const MIN_SEATS = 2
const MAX_SEATS = SEAT_COLORS.length

interface Guest extends Seat {
  slot: number
  online: boolean
}

const ui = document.querySelector<HTMLElement>('#ui')!
const sound = new Sound()
let scene: LoHeiScene
let socket: RoomSocket | undefined
let code = ''
let screen: 'title' | 'lobby' | 'playing' | 'results' = 'title'
let guests: Guest[] = []
let game: LoHei | undefined
/** Runs before the game does. */
let tutorial: Tutorial | undefined
/** Kept so that a phone that reconnects after the game can be told how it did. */
let finals = new Map<string, TvMsg>()

const send = (to: string, m: TvMsg) => socket?.send({ to, m })
const lead = () => guests.find((g) => g.online)?.id

// ---- Room ----

function openRoom() {
  // Reloading this page keeps the room, so the phones come back by themselves.
  const saved = sessionStorage.getItem('room')?.split(' ')
  code = saved?.[0] ?? newCode()
  const id = saved?.[1] ?? randomId()
  sessionStorage.setItem('room', `${code} ${id}`)
  socket?.stop()
  socket = new RoomSocket(RoomSocket.url(code, 'tv', id))
  socket.onMessage = ({ from, m }: { from: string; m: PhoneMsg }) => onPhone(from, m)
  socket.onLost = () => ui.classList.add('offline')
  socket.onOpen = () => ui.classList.remove('offline')
  socket.onRefused = (reason) => {
    sessionStorage.removeItem('room')
    if (reason === 'taken') {
      openRoom()
      if (screen === 'lobby') showLobby()
    } else ui.replaceChildren(el('div', { class: 'moved' }, 'This room is open in another window.'))
  }
}

function newCode() {
  // No vowels, so codes never spell anything, and no letters that look alike.
  const letters = 'BCDFGHJKLMNPRSTVWXZ'
  return [...crypto.getRandomValues(new Uint8Array(4))].map((n) => letters[n % letters.length]).join('')
}

function onPhone(id: string, m: PhoneMsg) {
  const guest = guests.find((g) => g.id === id)
  switch (m.t) {
    case 'hello':
      if (guest) guest.online = true
      else if (!seatGuest(id)) return send(id, { t: 'full' })
      if (screen === 'lobby') renderSeats()
      return tellPhones(id)
    case 'bye':
      if (!guest) return
      guest.online = false
      if (screen === 'lobby') {
        // A phone that only blinked gets its seat back.
        setTimeout(() => {
          if (screen !== 'lobby' || guest.online) return
          guests = guests.filter((g) => g !== guest)
          renderSeats()
          tellPhones()
        }, 4000)
      }
      // Mid-game this would interrupt what everyone else is doing.
      if (screen !== 'playing') tellPhones()
      return
    case 'rename':
      if (!guest || screen !== 'lobby') return
      guest.name = freeName()
      renderSeats()
      return tellPhones(id)
    case 'start':
      if (id === lead()) start()
      return
    case 'ready':
      return tutorial?.onPhone(id, m)
    default:
      if (tutorial) return tutorial.onPhone(id, m)
      return game?.onPhone(id, m)
  }
}

function seatGuest(id: string) {
  const slot = SEAT_COLORS.findIndex((_, i) => !guests.some((g) => g.slot === i))
  if (slot < 0) return false
  guests.push({ id, slot, name: freeName(), ...SEAT_COLORS[slot], bot: false, online: true })
  sound.join()
  return true
}

function freeName(taken = guests.map((g) => g.name)) {
  const free = NAMES.filter((n) => !taken.includes(n))
  return free[Math.floor(Math.random() * free.length)]
}

/** Brings one phone, or all of them, in line with what the TV is showing. */
function tellPhones(only?: string) {
  for (const g of guests) {
    // The lead may have changed, so in the lobby everyone hears about it.
    if (only && g.id !== only && screen !== 'lobby') continue
    const { name, color, ink } = g
    if (screen === 'lobby') send(g.id, { t: 'lobby', name, color, ink, lead: g.id === lead() })
    else if (!playing.some((s) => s.id === g.id)) send(g.id, { t: 'next-game' })
    else if (screen === 'playing') {
      send(g.id, { t: 'seat', color, ink })
      if (tutorial) tutorial.resume(g.id)
      else game?.resume(g.id)
    }
    else {
      const final = finals.get(g.id)
      if (final?.t === 'final') send(g.id, { ...final, lead: g.id === lead() })
    }
  }
}

// ---- Screens ----

let playing: Seat[] = []

/** Before anyone joins, one finished plate stands in for the guests. */
function showSamplePlate() {
  scene.setPlaces(['#d7232b'])
  for (const id of SAMPLE) scene.add(0, id, 'plate')
}
const SAMPLE = ['fish', 'carrot', 'radish', 'cucumber', 'pomelo', 'peanuts', 'crackers', 'coriander'] as const

/** The places share what the notice on the left leaves free. */
function fitScene() {
  if (screen === 'playing') return
  const notice = document.querySelector<HTMLElement>('.notice')
  const x = notice && screen !== 'results' ? notice.offsetLeft * 2 + notice.offsetWidth : 0
  scene.setArea({ x, y: 0, w: innerWidth - x, h: innerHeight })
}

function showTitle() {
  showSamplePlate()
  const begin = el('button', { class: 'cta' }, 'Set the table')
  begin.addEventListener('click', () => {
    sound.unlock()
    openRoom()
    showLobby()
  })
  ui.replaceChildren(
    el('section', { class: 'notice title' },
      el('h1', {}, 'SPG'),
      el('p', { class: 'full' }, 'Singapore Party Games'),
      el('p', { class: 'say' }, 'Tonight’s activity is Lo Hei. Attendance is encouraged.'),
      begin),
  )
}

function joinUrl() {
  const local = ['localhost', '127.0.0.1'].includes(location.hostname) && __LAN_IP__
  const host = local ? `${__LAN_IP__}:${location.port}` : location.host
  return `${location.protocol}//${host}/play?r=${code}`
}

function showLobby() {
  screen = 'lobby'
  const qr = el('canvas', { class: 'qr', role: 'img', 'aria-label': `QR code to join room ${code}` })
  void QRCode.toCanvas(qr as HTMLCanvasElement, joinUrl(), {
    width: 640, margin: 1, color: { dark: '#1c1a1fff', light: '#ffffffff' },
  })
  qr.removeAttribute('style')
  const begin = el('button', { class: 'cta', id: 'start' }, 'Start')
  begin.addEventListener('click', start)
  ui.replaceChildren(
    el('section', { class: 'notice lobby' },
      el('h1', {}, 'Lo Hei'),
      qr,
      el('p', { class: 'where' }, 'Scan to sit down, or go to ', el('b', {}, joinUrl().replace(/^https?:\/\/|\?.*$/g, '')), ' and enter ', el('b', { class: 'code' }, code)),
      el('ul', { class: 'rules' },
        el('li', {}, 'Prepare: copy the hand on your phone.'),
        el('li', {}, 'Plate: tap what the TV shows.'),
        el('li', {}, 'Toss: shake like it’s New Year.')),
      begin,
      el('p', { class: 'hint', id: 'seats-hint' })),
    el('div', { class: 'names', id: 'names' }),
  )
  shownSeats = undefined
  renderSeats()
  tellPhones()
}

let shownSeats: string | undefined

function renderSeats() {
  const key = guests.map((g) => g.slot).join()
  if (key !== shownSeats) {
    // Only build the newcomer, so that the places already there stay put.
    if (shownSeats && key.startsWith(`${shownSeats},`)) {
      for (const g of guests.slice(shownSeats.split(',').length)) scene.addPlace(g.color)
    } else if (guests.length) scene.setPlaces(guests.map((g) => g.color))
    else showSamplePlate()
    shownSeats = key
  }
  document.querySelector('#names')?.replaceChildren(
    ...guests.map((g) => el('div', { class: 'label', style: `--c:${g.color};--ink:${g.ink}` }, el('div', { class: 'name' }, el('span', {}, g.name)))))
  const bots = Math.max(0, MIN_SEATS - guests.length)
  const hint = document.querySelector('#seats-hint')
  if (hint)
    hint.textContent = !guests.length ? 'Nobody is seated yet. Bots will play if you start now.'
      : bots ? 'You’ll play against a bot unless someone joins.'
      : `${guests.length} seated. The table takes ${MAX_SEATS}.`
}

function layoutNames() {
  document.querySelectorAll<HTMLElement>('#names .label').forEach((label, i) => {
    const r = scene.rect(i)
    label.style.transform = `translate(${r.x}px, ${r.y}px)`
    label.style.width = `${r.w}px`
    label.style.height = `${r.h}px`
  })
}

function start() {
  if (screen !== 'lobby' && screen !== 'results') return
  guests = guests.filter((g) => g.online)
  playing = guests.map(({ id, name, color, ink }) => ({ id, name, color, ink, bot: false }))
  const slots = guests.map((g) => g.slot)
  for (let slot = 0; playing.length < MIN_SEATS; slot++) {
    if (slots.includes(slot)) continue
    slots.push(slot)
    playing.push({ id: `bot-${slot}`, name: `${freeName(playing.map((p) => p.name.replace(' (bot)', '')))} (bot)`, ...SEAT_COLORS[slot], bot: true })
  }
  screen = 'playing'
  finals = new Map()
  scene.setPlaces(playing.map((p) => p.color))
  ui.replaceChildren()
  tutorial = new Tutorial(loHeiTutorial(), playing, ui, sound, send, (id) => guests.some((g) => g.id === id && g.online), () => {
    tutorial?.destroy()
    tutorial = undefined
    game = new LoHei(playing, scene, sound, ui, send, showResults)
  })
  tellPhones()
}

function showResults(results: { score: number; tieBreak: number }[]) {
  game?.destroy()
  game = undefined
  screen = 'results'
  const standings = rank(results)
  const order = playing.map((_, i) => i).sort((a, b) => standings[a].rank - standings[b].rank)
  const winners = order.filter((i) => standings[i].rank === 1)
  scene.showWinner(winners[0])
  sound.fanfare()
  playing.forEach((p, i) => {
    if (!p.bot) finals.set(p.id, { t: 'final', rank: standings[i].rank, score: results[i].score, points: standings[i].points, lead: false })
  })
  const again = el('button', { class: 'cta' }, 'Play again')
  again.addEventListener('click', start)
  const lobby = el('button', { class: 'plain' }, 'Back to the lobby')
  lobby.addEventListener('click', () => {
    guests = guests.filter((g) => g.online)
    showLobby()
  })
  ui.replaceChildren(
    el('section', { class: 'notice results' },
      el('h1', {}, `${winners.map((i) => playing[i].name).join(' and ')} ${winners.length > 1 ? 'win' : 'wins'}`),
      el('table', {},
        el('thead', {}, el('tr', {}, el('th', {}, 'Place'), el('th', {}, 'Guest'), el('th', { class: 'n' }, 'Lo Hei'), el('th', { class: 'n' }, 'Party points'))),
        el('tbody', {}, ...order.map((i) =>
          el('tr', { class: standings[i].rank === 1 ? 'first' : '' },
            el('td', {}, ordinal(standings[i].rank)),
            el('td', {}, el('span', { class: 'dot', style: `background:${playing[i].color}` }), playing[i].name),
            el('td', { class: 'n' }, String(results[i].score)),
            el('td', { class: 'n' }, `+${standings[i].points}`))))),
      ...(new Set(results.map((r) => r.score)).size < results.length ? [el('p', { class: 'hint' }, 'Equal scores go to the faster plater.')] : []),
      again, lobby))
  tellPhones()
}

// ---- Start-up ----

window.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' || e.repeat || e.target instanceof HTMLButtonElement) return
  document.querySelector<HTMLButtonElement>('.cta')?.click()
})

function boot() {
  scene = new LoHeiScene(document.querySelector('#stage')!)
  showTitle()
  let last = performance.now()
  scene.renderer.setAnimationLoop((now) => {
    const dt = Math.min(0.1, Math.max(0, (now - last) / 1000))
    last = now
    tutorial?.update()
    game?.update()
    fitScene()
    scene.update(dt)
    if (screen === 'lobby') layoutNames()
  })
}
boot()
