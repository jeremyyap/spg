import QRCode from 'qrcode'
import '../shared/base.css'
import './tv.css'
import { avatarCanvas, change, drawAvatar, type Stroke } from '../shared/avatar'
import { keepAwake } from '../shared/awake'
import { el } from '../shared/dom'
import { ALL_GAME_IDS, GAME_IDS, GAMES, type GameId } from '../shared/games'
import { RoomSocket } from '../shared/net'
import { NAMES, SEAT_COLORS } from '../shared/palette'
import { CODE_LENGTH, isRoomCode, randomId, type PhoneMsg, type TvMsg } from '../shared/protocol'
import { ordinal, rank } from '../shared/ranking'
import { cleanPlan, FIRST_PLAN, isReady, Series, type Plan } from '../shared/series'
import { CARD_MS, titleCard } from './card'
import { Choose } from './choose'
import { End } from './end'
import { TV_GAMES } from './games'
import type { Minigame, Result, Review, Seat } from './minigame'
import { provePerson } from './person'
import { face } from './players'
import { planStrip, setupSheet } from './setup'
import { Sound } from './sound'
import { createRenderer, type PartyScene } from './stage'
import { Tutorial } from './tutorial'

const MAX_SEATS = SEAT_COLORS.length
/**
 * Bots fill the table up to here, so someone playing alone still gets an opponent.
 * For trying out a full table alone, open the TV page with `/?seats=8`.
 */
const MIN_SEATS = Math.max(2, Math.min(MAX_SEATS, Math.floor(Number(new URLSearchParams(location.search).get('seats'))) || 0))
/** The games to choose from. `/?all` adds the hidden ones. */
const OFFERED = new URLSearchParams(location.search).has('all') ? ALL_GAME_IDS : GAME_IDS

interface Guest extends Seat {
  slot: number
  online: boolean
  avatar: Stroke[]
  /** The avatar in the lobby. */
  canvas: HTMLCanvasElement
}

const ui = document.querySelector<HTMLElement>('#ui')!
const sound = new Sound()
const renderer = createRenderer(document.querySelector('#stage')!)
const scenes = Object.fromEntries(ALL_GAME_IDS.map((id) => [id, TV_GAMES[id].scene(renderer)])) as Record<GameId, PartyScene>
/** The game that is on. */
let chosen: GameId = 'lo-hei'
/** What the host has set in the lobby. */
let plan: Plan = FIRST_PLAN
/** Whether the lobby shows the settings instead of the seats. */
let setting = false
const scene = () => scenes[chosen]

let socket: RoomSocket | undefined
let code = ''
let screen: 'title' | 'lobby' | 'choosing' | 'playing' | 'results' | 'end' = 'title'
let guests: Guest[] = []
/** While one is on. Without it, a single game is. */
let series: Series | undefined
/** Everyone who has played in the series, also after they've left. */
let cast = new Map<string, Seat>()
/** Bots keep their names for a whole series. */
let botNames = new Map<number, string>()
let choosing: Choose | undefined
let end: End | undefined
/** The next game's title is up. */
let card: { root: HTMLElement; until: number } | undefined
let game: Minigame | undefined
/** Runs before the game does. */
let tutorial: Tutorial | undefined
/** Kept so that a phone that reconnects after the game can be told how it did. */
let finals = new Map<string, TvMsg>()
let review: Review | undefined
/** Phones that someone took off the table. Reloading this page lets them back in. */
const removed = new Set<string>()
/** Whose place in the lobby is asking whether to remove them. */
let asking = ''
let askTimer = 0
/** Whose part is next to the ranking. */
let onShow: string | undefined
/** What is next to the ranking. */
let beside: HTMLElement | undefined

const send = (to: string, m: TvMsg) => socket?.send({ to, m })
const lead = () => guests.find((g) => g.online)?.id

// ---- Room ----

function openRoom(pass = '') {
  // Reloading this page keeps the room, so the phones come back by themselves.
  const [oldCode = '', oldId] = sessionStorage.getItem('room')?.split(' ') ?? []
  code = isRoomCode(oldCode) ? oldCode : newCode()
  const id = oldId ?? randomId()
  sessionStorage.setItem('room', `${code} ${id}`)
  socket?.stop()
  socket = new RoomSocket(RoomSocket.url(code, 'tv', id, pass))
  socket.onMessage = ({ from, m }: { from: string; m: PhoneMsg }) => onPhone(from, m)
  socket.onLost = () => ui.classList.add('offline')
  socket.onOpen = () => ui.classList.remove('offline')
  socket.onRefused = (reason) => {
    // Only for a new room. The code on the screen stays the same.
    if (reason === 'check') return void provePerson().then(openRoom)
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
  return [...crypto.getRandomValues(new Uint8Array(CODE_LENGTH))].map((n) => letters[n % letters.length]).join('')
}

function onPhone(id: string, m: PhoneMsg) {
  // The relay disconnects them, but they can come back.
  if (removed.has(id)) return m.t === 'bye' ? undefined : socket?.send({ remove: id })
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
      ;(tutorial ?? game)?.onPhone(id, m)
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
    case 'avatar':
      if (!guest) return
      guest.avatar = change(guest.avatar, m)
      return drawAvatar(guest.canvas, guest)
    case 'start':
      if (id === lead()) goOn()
      return
    case 'to-lobby':
      if (id === lead() && (screen === 'results' || screen === 'end')) showLobby()
      return
    case 'plan':
      if (id === lead() && screen === 'lobby') setPlan(m.plan, id)
      return
    case 'pick':
      return choosing?.pick(id, m.game)
    case 'show-mine':
      return showMine(id, m.on)
    case 'ready':
      return tutorial?.onPhone(id, m)
    default:
      if (tutorial) return tutorial.onPhone(id, m)
      return game?.onPhone(id, m)
  }
}

function seatGuest(id: string) {
  let slot = SEAT_COLORS.findIndex((_, i) => !guests.some((g) => g.slot === i))
  if (slot < 0) {
    // During a series a seat is kept for someone who drops off, until somebody else needs it.
    const gone = screen === 'playing' ? undefined : guests.find((g) => !g.online)
    if (!gone) return false
    slot = gone.slot
    guests = guests.filter((g) => g !== gone)
  }
  const guest: Guest = { id, slot, name: freeName(), ...SEAT_COLORS[slot], bot: false, online: true, avatar: [], canvas: avatarCanvas() }
  drawAvatar(guest.canvas, guest)
  guests.push(guest)
  sound.join()
  return true
}

function freeName(taken = [...guests.map((g) => g.name), ...botNames.values()]) {
  const free = NAMES.filter((n) => !taken.includes(n))
  return free[Math.floor(Math.random() * free.length)]
}

/** Brings one phone, or all of them, in line with what the TV is showing. */
function tellPhones(only?: string) {
  const host = lead()
  for (const g of guests) {
    // The lead may have changed, so in the lobby everyone hears about it.
    if (only && g.id !== only && screen !== 'lobby') continue
    if (screen === 'lobby') tellPlan(g)
    else {
      const { color, ink } = g
      if (only) send(g.id, { t: 'wear', color, ink })
      if (screen === 'choosing') choosing?.tell(g.id)
      else if (screen === 'end') tellEnd(g.id)
      else if (!playing.some((s) => s.id === g.id)) send(g.id, { t: 'next-game' })
      else if (screen === 'playing') {
        send(g.id, { t: 'seat', color, ink, game: chosen })
        if (card) send(g.id, { t: 'card', game: chosen, turn: turn() })
        else if (tutorial) tutorial.resume(g.id)
        else game?.resume(g.id)
      } else {
        const final = finals.get(g.id)
        if (final?.t === 'final') send(g.id, { ...final, lead: g.id === host, ...(review?.panel && { shown: g.id === onShow }) })
      }
    }
  }
}

function tellPlan({ id, name, color, ink }: Guest) {
  const host = guests.find((g) => g.id === lead())
  send(id, { t: 'lobby', name, color, ink, lead: id === host?.id, host: host?.name ?? '', plan })
}

/** A phone doesn't give away who won before the TV does. */
function tellEnd(id: string) {
  const mine = standings().find((s) => s.id === id)
  if (!end?.done) return send(id, { t: 'look-up' })
  if (!series || !mine) return send(id, { t: 'next-game' })
  send(id, { t: 'end', place: mine.place, points: mine.points, lead: id === lead(), games: series.played.map((g) => [g.game, g.points.get(id) ?? 0]) })
}

// ---- Screens ----

/** `extra` marks a bot that only evens up the teams of one game, and takes no points in a series. */
let playing: (Seat & { extra?: boolean })[] = []

/** The places share what the notice on the left leaves free. */
function fitScene() {
  if (screen === 'playing') return
  const notice = document.querySelector<HTMLElement>('.notice')
  const x = notice && screen !== 'results' ? notice.offsetLeft * 2 + notice.offsetWidth : 0
  scene().setArea({ x, y: 0, w: innerWidth - x, h: innerHeight })
}

/** The games that everyone can choose, as the end of a sentence. */
function activities() {
  const list = new Intl.ListFormat('en-GB').format(GAME_IDS.map((id) => GAMES[id].name))
  return /[!?.]$/.test(list) ? list : `${list}.`
}

function showTitle() {
  scene().showSample()
  const begin = el('button', { class: 'cta' }, 'Set the table')
  begin.addEventListener('click', () => {
    sound.unlock()
    void keepAwake()
    openRoom()
    showLobby()
  })
  ui.replaceChildren(
    el('section', { class: 'notice title' },
      el('h1', {}, 'SPG'),
      el('p', { class: 'full' }, 'Singapore Party Games'),
      el('p', { class: 'say' }, `Tonight’s activities are ${activities()} Attendance is encouraged.`),
      begin),
  )
}

function joinUrl() {
  const local = ['localhost', '127.0.0.1'].includes(location.hostname) && __LAN_IP__
  const host = local ? `${__LAN_IP__}:${location.port}` : location.host
  return `${location.protocol}//${host}/play?r=${code}`
}

/** Changes what the lobby will start. A phone that made the change already shows it. */
function setPlan(change: Partial<Plan>, from?: string) {
  plan = cleanPlan(change, plan, OFFERED)
  renderPlan()
  for (const g of guests) if (g.id !== from) tellPlan(g)
}

function showLobby() {
  screen = 'lobby'
  setting = false
  series = end = choosing = undefined
  botNames = new Map()
  guests = guests.filter((g) => g.online)
  const qr = el('canvas', { class: 'qr', role: 'img', 'aria-label': `QR code to join room ${code}` })
  void QRCode.toCanvas(qr as HTMLCanvasElement, joinUrl(), {
    width: 640, margin: 1, color: { dark: '#1c1a1fff', light: '#ffffffff' },
  })
  qr.removeAttribute('style')
  const begin = el('button', { class: 'cta', id: 'start' }, 'Start')
  begin.addEventListener('click', () => goOn())
  ui.replaceChildren(
    el('div', { class: 'backdrop' }),
    el('section', { class: 'notice lobby' },
      qr,
      el('p', { class: 'where' }, 'Scan to sit down, or go to ', el('b', {}, joinUrl().replace(/^https?:\/\/|\?.*$/g, '')), ' and enter ', el('b', { class: 'code' }, code)),
      el('div', {}, begin, el('p', { class: 'hint', id: 'seats-hint' }))))
  renderPlan()
  tellPhones()
}

/** The lobby next to the notice: the seats and the plan, or the settings. */
function renderPlan() {
  document.querySelector('.backdrop')!.className = `backdrop ${plan.series && plan.how === 'special' ? `special-${plan.special}` : ''}`
  document.querySelectorAll('.seats, .plan, .sheet').forEach((e) => e.remove())
  const open = (on: boolean) => () => {
    setting = on
    renderPlan()
  }
  if (setting) ui.append(setupSheet(plan, OFFERED, setPlan, open(false)))
  else ui.append(el('ul', { class: 'seats' }), planStrip(plan, open(true)))
  renderSeats()
}

/** Asks first, because a drawing is quickly tapped by accident. */
function tapSeat(g: Guest) {
  clearTimeout(askTimer)
  if (asking === g.id) {
    asking = ''
    removed.add(g.id)
    guests = guests.filter((x) => x !== g)
    socket?.send({ remove: g.id })
    renderSeats()
    return tellPhones()
  }
  asking = g.id
  askTimer = window.setTimeout(() => {
    asking = ''
    if (screen === 'lobby') renderSeats()
  }, 4000)
  renderSeats()
}

/** Everyone who has joined, each at a place that stays theirs. */
function renderSeats() {
  document.querySelector('.seats')?.replaceChildren(...SEAT_COLORS.map((_, slot) => {
    const g = guests.find((x) => x.slot === slot)
    if (!g) return el('li', { class: 'free' })
    const sure = asking === g.id
    const b = el('button', { style: `--c:${g.color};--ink:${g.ink}`, 'aria-label': sure ? `Remove ${g.name}, are you sure?` : `Remove ${g.name}` }, g.canvas, el('span', {}, sure ? 'Tap to remove' : g.name))
    b.addEventListener('click', () => tapSeat(g))
    return el('li', {}, b)
  }))
  const teams = !plan.series && TV_GAMES[plan.game].tableFor
  const bots = Math.max(0, seatsAtTable(guests.length, plan.series ? undefined : plan.game) - guests.length)
  const hint = document.querySelector('#seats-hint')
  if (hint)
    hint.textContent = !guests.length ? 'Nobody is seated yet. Bots will play if you start now.'
      : bots && teams ? `${bots > 1 ? `${bots} bots` : 'A bot'} will join to even up the teams.`
      : bots ? `You’ll play against ${bots > 1 ? `${bots} bots` : 'a bot'} unless someone joins.`
      : `${guests.length} seated. ${guests.length < MAX_SEATS ? `The table takes ${MAX_SEATS}.` : 'The table is full.'} Tap a player to remove them.`
}

/** How many play when this many people are here. Bots take the other seats. */
const seatsAtTable = (people: number, id?: GameId) => Math.max(people, MIN_SEATS, (id && TV_GAMES[id].tableFor?.(people, MIN_SEATS)) ?? 0)

/** The main button, on the TV or the host's phone. */
function goOn() {
  switch (screen) {
    case 'lobby':
      if (!isReady(plan)) {
        setting = true
        return renderPlan()
      }
      return begin()
    case 'results':
      return series ? nextGame() : startGame(chosen)
    case 'end':
      if (end?.done) begin()
  }
}

/** Starts what is set in the lobby, also when it's the same again. */
function begin() {
  end?.destroy()
  end = undefined
  cast = new Map()
  botNames = new Map()
  series = plan.series ? new Series(plan, OFFERED) : undefined
  if (series) nextGame()
  else startGame(plan.game)
}

const turn = () => series && { number: series.number, of: series.length }

function nextGame() {
  if (!series) return
  if (series.over) return showEnd()
  const next = series.next()
  if (next) return startGame(next)
  screen = 'choosing'
  const here = guests.filter((g) => g.online).map((g) => g.id)
  const last = series.last(here)
  const id = last[Math.floor(Math.random() * last.length)]
  choosing = new Choose({
    number: series.number,
    games: series.left(),
    people: () => guests,
    ...(plan.how === 'last' && id && { last: standings().find((s) => s.id === id) ?? { id, points: 0, place: standings().length + 1 } }),
  }, sound, send, (game) => {
    choosing = undefined
    startGame(game)
  })
  ui.replaceChildren(choosing.root)
  tellPhones()
}

/** Everyone in the series who still has a seat, and the bots of the last game. */
function standings() {
  const ids = [...cast.keys()].filter((id) => guests.some((g) => g.id === id) || playing.some((p) => p.id === id && p.bot && !p.extra))
  return series?.standings(ids) ?? []
}

function startGame(id: GameId) {
  chosen = id
  if (!series) guests = guests.filter((g) => g.online)
  const people = guests.filter((g) => g.online)
  playing = people.map(({ id, name, color, ink, avatar }) => ({ id, name, color, ink, avatar, bot: false }))
  const slots = guests.map((g) => g.slot)
  const size = seatsAtTable(playing.length, id)
  // Seats of people who have dropped off come last, for a full table.
  const free = [...SEAT_COLORS.keys()].filter((s) => !people.some((g) => g.slot === s)).sort((a, b) => Number(slots.includes(a)) - Number(slots.includes(b)) || a - b)
  for (const slot of free.slice(0, size - playing.length)) {
    const name = botNames.get(slot) ?? freeName()
    botNames.set(slot, name)
    playing.push({ id: `bot-${slot}`, name, ...SEAT_COLORS[slot], bot: true, avatar: [], extra: playing.length >= Math.max(people.length, MIN_SEATS) })
  }
  for (const p of playing) if (!p.extra) cast.set(p.id, p)
  screen = 'playing'
  finals = new Map()
  review = onShow = undefined
  card = { root: titleCard(chosen, turn()), until: performance.now() + CARD_MS }
  scene().showSample()
  ui.replaceChildren(card.root)
  sound.drum()
  sound.drum(0.18, 0.6)
  sound.sparkle(0.3)
  tellPhones()
}

function startTutorial() {
  card = undefined
  scene().setPlaces(playing.map((p) => p.color))
  ui.replaceChildren()
  const table = { seats: playing, scene: scene(), sound, send }
  tutorial = new Tutorial(chosen, TV_GAMES[chosen].tutorial(table), playing, ui, sound, send, (id) => guests.some((g) => g.id === id && g.online), () => {
    tutorial?.destroy()
    tutorial = undefined
    game = TV_GAMES[chosen].play(table, ui, showResults)
  })
  tellPhones()
}

function showEnd() {
  if (!series) return
  screen = 'end'
  const again = el('button', { class: 'cta' }, 'Another series')
  again.addEventListener('click', goOn)
  end = new End({ standings: standings(), seats: cast, played: series.played }, sound, () => tellPhones(), lobbyButton(), again)
  ui.replaceChildren(end.root)
  tellPhones()
}

function lobbyButton() {
  const b = el('button', { class: 'plain' }, 'Back to the lobby')
  b.addEventListener('click', () => {
    end?.destroy()
    showLobby()
  })
  return b
}

/** Puts what a player did next to the ranking, or takes it off. The last one to ask is shown. */
function showMine(id: string, on: boolean) {
  const i = playing.findIndex((p) => p.id === id)
  if (screen !== 'results' || !review?.panel || i < 0 || on === (onShow === id)) return
  const before = onShow
  onShow = on ? id : undefined
  const next = on ? review.panel(i) : review.empty(winner)
  beside?.replaceWith(next)
  beside = next
  for (const phone of new Set([before, id])) if (phone) tellPhones(phone)
}

let winner = 0

function showResults(results: Result[], look?: Review) {
  game?.destroy()
  game = undefined
  screen = 'results'
  const ranks = rank(results.map((r, i) => ({ ...r, extra: !!series && playing[i].extra })))
  const order = playing.map((_, i) => i).sort((a, b) => ranks[a].rank - ranks[b].rank)
  const winners = order.filter((i) => ranks[i].rank === 1)
  const now = turn()
  series?.record(chosen, playing.flatMap((p, i) => (p.extra ? [] : [{ id: p.id, points: ranks[i].points, won: ranks[i].rank === 1 }])))
  const soFar = new Map(standings().map((s) => [s.id, s]))
  const next = !series ? 'Play again'
    : series.over ? 'Final standings'
    : series.next() ? 'Next game'
    : series.plan.how === 'last' ? `Last place picks game ${series.number}` : `Vote for game ${series.number}`
  winner = winners[0]
  const { team } = results[winner]
  review = look
  scene().showWinner(winner)
  sound.fanfare()
  playing.forEach((p, i) => {
    if (p.bot) return
    const s = soFar.get(p.id)
    finals.set(p.id, {
      t: 'final', rank: ranks[i].rank, score: results[i].score, lead: false, next, game: chosen,
      ...(series && s && { series: { points: ranks[i].points, total: s.points, place: s.place } }),
      ...(look?.mine && { mine: look.mine(i) }),
    })
  })
  const go = el('button', { class: 'cta' }, next)
  go.addEventListener('click', goOn)
  const stop = el('button', { class: 'plain' }, 'End the series')
  stop.addEventListener('click', showEnd)
  beside = look?.empty(winner)
  ui.replaceChildren(
    el('section', { class: `notice results ${series ? 'in-series' : ''}` },
      ...(now ? [el('header', {}, el('b', {}, `Game ${now.number} of ${now.of}`), ...(series?.over ? [] : [stop]))] : []),
      el('div', { class: 'winner' }, ...(winners.length > 1 ? [] : [face(playing[winner])]),
        el('h1', {}, team ? (winners.length === playing.length ? 'It’s a tie' : `${team.name} wins`) : winners.length > 2 ? `${winners.length} winners` : winners.length > 1 ? `${winners.map((i) => playing[i].name).join(' and ')} win` : `${playing[winner].name} wins`)),
      el('table', {},
        el('thead', {}, el('tr', {}, el('th', {}, 'Place'), el('th', {}, 'Guest'), el('th', { class: 'n' }, 'Score'), ...(series ? [el('th', { class: 'n' }, 'Points'), el('th', { class: 'n' }, 'Total')] : []))),
        el('tbody', {}, ...order.map((i) =>
          el('tr', { class: ranks[i].rank === 1 ? 'first' : '' },
            el('td', {}, ordinal(ranks[i].rank)),
            el('td', {}, el('div', { class: 'guest' }, face(playing[i]), playing[i].name)),
            el('td', { class: 'n' }, String(results[i].score)),
            ...(series ? [el('td', { class: 'n' }, playing[i].extra ? '' : `+${ranks[i].points}`), el('td', { class: 'n total' }, playing[i].extra ? '' : String(soFar.get(playing[i].id)?.points ?? ''))] : []))))),
      ...(new Set(results.map((r) => r.score)).size < new Set(results.map((r) => r.team ?? r)).size ? [el('p', { class: 'hint' }, TV_GAMES[chosen].tie)] : []),
      go, ...(series ? [] : [el('nav', {}, lobbyButton())])),
    ...(beside ? [beside] : []))
  tellPhones()
}

// ---- Start-up ----

window.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' || e.repeat || e.target instanceof HTMLButtonElement) return
  document.querySelector<HTMLButtonElement>('.cta')?.click()
})

function boot() {
  showTitle()
  let last = performance.now()
  renderer.setAnimationLoop((now) => {
    const dt = Math.min(0.1, Math.max(0, (now - last) / 1000))
    last = now
    if (card && now >= card.until) startTutorial()
    choosing?.update()
    tutorial?.update()
    game?.update()
    // These cover the whole scene.
    if (screen === 'lobby' || screen === 'choosing' || screen === 'end') return
    // The title takes the bottom of the screen.
    if (card) scene().setArea({ x: 0, y: 0, w: innerWidth, h: card.root.offsetTop })
    fitScene()
    scene().update(dt)
  })
}
boot()
