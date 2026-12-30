import './snap.css'
import { el } from '../../shared/dom'
import { PLAY_SECONDS } from '../../shared/format'
import type { PhoneMsg } from '../../shared/protocol'
import { beside } from '../../tv/beside'
import { GameBar } from '../../tv/clock'
import { PlayerLabels } from '../../tv/labels'
import type { Minigame, Result, Review, Seat, Send } from '../../tv/minigame'
import { Minute } from '../../tv/minute'
import { PopUp } from '../../tv/pop'
import type { Sound } from '../../tv/sound'
import type { TutorialInfo } from '../../tv/tutorial'
import { type BotPlan, botPhoto, planBot } from './bot'
import type { SnapMade, SnapTvMsg } from './messages'
import { bomberAt, LOOK_MS, type Photo, readPhoto, Roll, type Shot, verdict, type Verdict } from './rules'
import type { SnapScene } from './scene'
import { SCENES } from './shots'

/** A photo just before the end may arrive a little later. */
const LATE_MS = 300
const RESULTS_MS = 2600
/** With a photobomber, first what the photo was worth, and then what is left of it. */
const BOMBED_MS = 480
/** A new scene gets built this often during the tutorial, so that none has to be built in the game. */
const BUILD_MS = 250

interface Taken { n: number; shot: Shot; photo: Photo; verdict: Verdict }

interface Player {
  /** Which shot, counting from 0. */
  n: number
  /** The photo is in view, and the next shot begins then. */
  nextAt?: number
  bot?: BotPlan
}

/** What practice and the real thing share: a camera for everyone, and shot after shot. */
abstract class Shoot {
  protected readonly players: Player[]
  protected readonly labels: PlayerLabels
  readonly live: HTMLElement
  protected readonly pops: PopUp[]
  private readonly flashes: HTMLElement[]
  private readonly timers = new Set<number>()
  protected readonly roll: Roll
  protected readonly seed = Math.floor(Math.random() * 2 ** 32)

  constructor(
    protected readonly seats: Seat[],
    protected readonly scene: SnapScene,
    protected readonly sound: Sound,
    protected readonly send: Send<SnapTvMsg>,
    practice: boolean,
  ) {
    this.roll = new Roll(this.seed, practice)
    scene.dress(seats)
    this.players = seats.map(() => ({ n: 0 }))
    this.labels = new PlayerLabels(seats)
    this.live = this.labels.root
    this.pops = seats.map(() => new PopUp('pop sn-pop', 1300))
    this.flashes = seats.map(() => el('div', { class: 'sn-flash' }))
    seats.forEach((_, i) => this.labels.add(i, this.flashes[i], this.pops[i].root))
  }

  /** The player has taken a photo. */
  protected abstract took(i: number, taken: Taken): void
  /** For the phone's clock. */
  protected left(): number | undefined { return undefined }

  protected begin(i: number, n: number) {
    const p = this.players[i]
    const shot = this.roll.shot(n)
    p.n = n
    p.nextAt = undefined
    if (this.seats[i].bot) p.bot = planBot(shot)
    this.scene.place(i).begin(shot)
  }

  /** The phone deals its own shots, so it only hears where to go on from. */
  protected tell(i: number) {
    const p = this.players[i]
    const n = p.nextAt ? p.n + 1 : p.n
    if (p.nextAt) this.begin(i, n)
    if (!this.seats[i].bot) this.send(this.seats[i].id, { t: 'snap-go', seed: this.seed, n, left: this.left() })
  }

  resume(id: string) {
    const i = this.seats.findIndex((s) => s.id === id)
    if (i >= 0) this.tell(i)
  }

  onPhone(id: string, m: PhoneMsg) {
    if (m.t !== 'snap-view' && m.t !== 'snap-photo') return
    const i = this.seats.findIndex((s) => s.id === id)
    const photo = readPhoto(m.v, m.f, m.ms)
    if (i < 0 || !photo) return
    const p = this.players[i]
    // The phone's clock may be a little ahead.
    if (p.nextAt && m.n === p.n + 1) this.begin(i, m.n)
    if (p.nextAt || m.n !== p.n) return
    if (m.t === 'snap-view') this.scene.place(i).see(photo)
    else this.take(i, photo)
  }

  private take(i: number, photo: Photo) {
    const p = this.players[i]
    const shot = this.roll.shot(p.n)
    const v = verdict(shot, photo)
    p.nextAt = performance.now() + LOOK_MS
    this.scene.place(i).take(photo)
    this.flashes[i].animate([{ opacity: 0.9 }, { opacity: 0 }], 260)
    this.sound.hiss(4200, 2200, 0.05, 0.12)
    if (v.before === 3) this.sound.perfect(i)
    this.pops[i].show(v.before ? `${v.says} +${v.before}` : v.says, v.before === 3 ? 'perfect' : v.before ? 'late' : 'wrong')
    if (v.bomber) {
      const lost = v.before - v.points
      const timer = window.setTimeout(() => {
        this.timers.delete(timer)
        this.pops[i].show(lost ? `Photobombed −${lost}` : 'Photobombed', 'bombed')
      }, BOMBED_MS)
      this.timers.add(timer)
    }
    this.took(i, { n: p.n, shot, photo, verdict: v })
  }

  /** Runs on real time and not on frames, so that a slow TV changes nothing. */
  protected play() {
    const now = performance.now()
    this.players.forEach((p, i) => {
      if (p.nextAt && now >= p.nextAt) this.begin(i, p.n + 1)
      if (!p.bot || p.nextAt) return
      const place = this.scene.place(i)
      const shot = this.roll.shot(p.n)
      const photo = botPhoto(shot, p.bot, place.ms)
      if (photo.ms >= p.bot.ms && !(p.bot.waits && bomberAt(shot, photo.ms))) this.take(i, photo)
      else place.see(photo)
    })
  }

  protected clean() {
    this.timers.forEach((t) => clearTimeout(t))
  }
}

/** The tutorial: the Merlion, for as long as people like. Nothing counts. */
export class SnapPractice extends Shoot implements TutorialInfo {
  readonly title = 'Snap To It'
  readonly goal = 'Your phone is the camera. Make the yellow frame fit the white one, focus, and snap.'
  private readonly cues: HTMLElement[]
  /** Photobombers have been and gone, or a bot has done enough. */
  private readonly done: boolean[]
  private built = 0
  private buildAt = 0

  constructor(seats: Seat[], scene: SnapScene, sound: Sound, send: Send<SnapTvMsg>) {
    super(seats, scene, sound, send, true)
    this.cues = seats.map(() => el('div', { class: 'sn-cue' }))
    this.done = seats.map(() => false)
    seats.forEach((_, i) => {
      this.labels.add(i, this.cues[i])
      this.begin(i, 0)
    })
  }

  protected override begin(i: number, n: number) {
    super.begin(i, n)
    this.cues[i].textContent = this.done[i] ? 'Tap Ready when you are' : this.roll.shot(n).crossings.length ? 'Now wait for a gap' : 'Swipe, pinch, turn, snap'
  }

  protected took(i: number, { shot }: Taken) {
    if (shot.crossings.length) this.done[i] = true
    if (!this.seats[i].bot) return
    // It stays with this photo.
    if (this.players[i].n < 1) return
    this.players[i].nextAt = Infinity
    this.cues[i].textContent = 'Ready'
  }

  update() {
    this.play()
    const area = this.live.getBoundingClientRect()
    this.labels.fit(this.scene, area.top, area.bottom)
    const now = performance.now()
    if (this.built < SCENES.length && now > this.buildAt) {
      this.scene.prepare(this.built++)
      this.buildAt = now + BUILD_MS
    }
  }

  destroy() {
    this.clean()
    this.scene.setPlaces(this.seats.map((s) => s.color))
  }
}

/** A minute of photos. Everyone gets the same shots in the same order. */
export class SnapToIt extends Shoot implements Minigame {
  private readonly minute: Minute
  private readonly bar: GameBar
  private readonly hud: HTMLElement
  private readonly albums: Taken[][]

  constructor(
    seats: Seat[], scene: SnapScene, sound: Sound, root: HTMLElement,
    send: Send<SnapTvMsg>,
    private readonly onDone: (results: Result[], review?: Review) => void,
  ) {
    super(seats, scene, sound, send, false)
    this.albums = seats.map(() => [])
    this.bar = new GameBar(sound, 'Line it up, focus, snap')
    this.hud = el('div', { class: 'hud' }, this.live, this.bar.root)
    root.append(this.hud)
    this.minute = new Minute(this.bar, sound, seats, send, {
      play: () => this.play(),
      rest: () => this.freeze(),
      done: () => this.finish(),
    }, { late: LATE_MS, results: RESULTS_MS })
    seats.forEach((_, i) => {
      this.labels.score(i, 0)
      this.begin(i, 0)
      this.tell(i)
    })
  }

  protected override left() {
    return Math.max(0, PLAY_SECONDS * 1000 - this.minute.ms)
  }

  private score(i: number) {
    return this.albums[i].reduce((sum, t) => sum + t.verdict.points, 0)
  }

  protected took(i: number, taken: Taken) {
    this.albums[i].push(taken)
    this.labels.score(i, this.score(i))
  }

  override onPhone(id: string, m: PhoneMsg) {
    if (this.minute.open) super.onPhone(id, m)
  }

  override resume(id: string) {
    if (this.minute.playing) super.resume(id)
    else this.send(id, { t: 'look-up' })
  }

  /** Everyone's best photo while the last scores sink in. */
  private freeze() {
    this.albums.forEach((album, i) => {
      const best = pick([album], (t) => t.verdict.total - (t.verdict.bomber ? 100 : 0))
      if (best) this.scene.place(i).hang(best.taken.shot, best.taken.photo)
    })
  }

  private finish() {
    this.onDone(this.albums.map((album, i) => ({
      score: this.score(i),
      tieBreak: album.length ? album.reduce((sum, t) => sum + t.verdict.total, 0) / album.length : 0,
    })), {
      mine: (i): SnapMade[] => this.albums[i].slice(-MOST).map(({ n, shot, verdict: v }) => [n, shot.scene, v.points, v.total, v.bomber ? 'Photobombed' : v.says]),
      panel: (i) => this.sheet(i),
      empty: () => this.awards(),
    })
  }

  private print(i: number, { shot, photo }: Taken, w: number, h: number, title: string, text = '') {
    return el('figure', { class: 'sn-print' }, this.scene.print(i, shot, photo, w, h), el('h3', {}, title), ...(text ? [el('p', {}, text)] : []))
  }

  /** The best and the worst of everyone's photos. */
  private awards() {
    const clean = this.albums.map((a) => a.filter((t) => !t.verdict.bomber))
    const prizes = [
      ['Photo of the night', pick(clean, (t) => t.verdict.total)],
      ['Best photobomb', pick(this.albums.map((a) => a.filter((t) => t.verdict.bomber)), (t) => t.verdict.total)],
      ['Needs another try', pick(clean, (t) => -t.verdict.total)],
    ] as const
    const seen = new Set<Taken>()
    const prints = prizes.flatMap(([title, best]) => {
      if (!best || seen.has(best.taken)) return []
      seen.add(best.taken)
      return [this.print(best.i, best.taken, 420, 480, title, `by ${this.seats[best.i].name}`)]
    })
    return el('section', { class: 'beside empty' }, el('div', { class: 'sn-awards' }, ...prints))
  }

  /** One player's photos, for "Show on TV". */
  private sheet(i: number) {
    const album = this.albums[i].slice(-SHEET)
    const cols = album.length > 12 ? 7 : album.length > 8 ? 6 : album.length > 6 ? 4 : 3
    return beside(this.seats[i].name, this.score(i),
      el('div', { class: 'sn-sheet', style: `--cols:${cols}` }, ...album.map((t) => this.print(i, t, 220, 250, `+${t.verdict.points}`))))
  }

  update() {
    if (!this.minute.update()) return
    this.labels.fit(this.scene, this.bar.root.offsetHeight, innerHeight)
  }

  destroy() {
    this.clean()
    this.hud.remove()
  }
}

/** The relay turns down long messages. */
const MOST = 40
/** More photos than this don't fit next to the ranking. */
const SHEET = 21

/** The photo with the highest value, and whose it is. */
function pick(albums: Taken[][], value: (t: Taken) => number) {
  const all = albums.flatMap((album, i) => album.map((taken) => ({ i, taken })))
  return all.length ? all.reduce((a, b) => (value(b.taken) > value(a.taken) ? b : a)) : undefined
}
