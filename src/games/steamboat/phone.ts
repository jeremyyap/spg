import './steamboat.css'
import { avatarCanvas, drawAvatar } from '../../shared/avatar'
import { el } from '../../shared/dom'
import type { PhoneGame, PhoneScreen } from '../../phone/game'
import { isDone, type Motion, type Touch } from '../lo-hei/gestures'
import { how, picture, sign } from './art'
import { foodName, type FoodId } from './foods'
import type { Ask, InPot, SteamPhoneMsg, SteamTvMsg } from './messages'
import { MOVES, type Move } from './moves'
import { readerFor } from './reader'
import { COOK_GAP_MS } from './rules'

/** After a move, so that one tap too many doesn't land on the raw food. */
const AFTER_MOVE_MS = 500

interface Table { want: FoodId; plate: FoodId[]; pot: InPot[]; asks?: Ask[] }

/** A thought bubble with a bot's face. */
function thought(a: Ask) {
  const face = avatarCanvas(96)
  drawAvatar(face, { ...a, bot: true, avatar: [] })
  face.style.borderColor = a.color
  return el('div', { class: 'thought' }, face)
}

/** What someone wants, what is in the pot and what is on their plate. */
class Grid {
  private readonly wish = el('div', { class: 'wish' })
  private readonly pot = el('div', { class: 'squares in-pot' })
  private readonly plate = el('div', { class: 'squares on-plate' })
  private readonly say = el('p', { class: 'say-back' })
  private readonly low = el('div', { class: 'low' }, this.say, this.plate)
  readonly root = el('div', { class: 'steam-grid' }, this.wish, this.pot, this.low)
  private busyUntil = 0
  private busyTimer = 0
  private sayTimer = 0
  private restUntil = 0
  private inPot: FoodId[] = []
  private restTimer = 0
  private want?: FoodId
  private last = ''

  constructor(private readonly onCook: (food: FoodId) => void, private readonly onScoop: (n: number) => void, private readonly onReady: () => void) {}

  show({ want, plate, pot, asks = [] }: Table) {
    // Nothing is drawn again without a reason, so that a tap never lands on a square that has just been replaced.
    const now = JSON.stringify([want, plate, pot, asks])
    if (now === this.last) return
    this.last = now
    this.inPot = pot.flatMap((p) => (p ? [p.food] : []))
    if (want !== this.want) {
      this.want = want
      this.wish.replaceChildren(picture(want), el('div', {}, el('span', {}, 'You want'), el('b', {}, foodName(want))))
      this.wish.animate([{ scale: 0.7 }, { scale: 1.06, offset: 0.6 }, { scale: 1 }], { duration: 260 })
    }
    this.root.style.setProperty('--cols', String(plate.length))
    this.fill(this.pot, pot.map((p) => p && { key: `p${p.n}`, food: p.food, tap: () => this.onScoop(p.n), raw: !p.up, mine: p.up && p.food === want }))
    this.fill(this.plate, plate.map((food) => ({ key: food, food, tap: () => performance.now() < this.restUntil || this.cook(food), off: this.inPot.includes(food), asks: asks.filter((a) => a.food === food) })))
  }

  private fill(box: HTMLElement, squares: ({ key: string; food: FoodId; tap: () => void; off?: boolean; raw?: boolean; mine?: boolean; asks?: Ask[] } | null)[]) {
    squares.forEach((s, i) => {
      const old = box.children[i] as HTMLElement | undefined
      const key = s?.key ?? ''
      let b = old
      if (!old || old.dataset.key !== key) {
        b = s ? el('button', { 'data-key': key, 'aria-label': foodName(s.food) }, picture(s.food), el('span', {}, foodName(s.food))) : el('i', { 'data-key': '' })
        // Not 'click', which waits for the finger to lift.
        if (s) b.addEventListener('pointerdown', () => performance.now() < this.busyUntil || s.tap())
        if (old) old.replaceWith(b)
        else box.append(b)
      }
      b!.classList.toggle('off', Boolean(s?.off))
      b!.classList.toggle('raw', Boolean(s?.raw))
      if (s?.mine && !b!.classList.contains('mine')) {
        b!.animate([{ scale: 0.85 }, { scale: 1.12, offset: 0.5 }, { scale: 1 }], { duration: 300 })
        this.onReady()
      }
      b!.classList.toggle('mine', Boolean(s?.mine))
      const who = (s?.asks ?? []).map((a) => a.color).join()
      if ((b!.dataset.asks ?? '') !== who) {
        b!.dataset.asks = who
        b!.querySelectorAll('.thought').forEach((t) => t.remove())
        for (const a of s!.asks!) {
          const t = thought(a)
          b!.append(t)
          t.animate([{ scale: 0 }, { scale: 1.15, offset: 0.6 }, { scale: 1 }], { duration: 260 })
        }
      }
    })
    while (box.children.length > squares.length) box.lastElementChild!.remove()
  }

  private cook(food: FoodId) {
    this.rest(COOK_GAP_MS)
    if (this.inPot.includes(food)) this.tell('Already in the pot!', false, 0)
    else this.onCook(food)
  }

  /** The raw food waits for a moment, but the pot doesn't. */
  private rest(ms: number) {
    this.restUntil = performance.now() + ms
    this.plate.classList.add('resting')
    window.clearTimeout(this.restTimer)
    this.restTimer = window.setTimeout(() => this.plate.classList.remove('resting'), ms)
  }

  /** A team move takes the place of the raw food, so that the pot stays free. Fingers on food never count as a move. */
  cover(move?: HTMLElement) {
    this.root.classList.toggle('moving', Boolean(move))
    this.low.replaceChildren(...(move ? [move] : [this.say, this.plate]))
    move?.animate([{ scale: 0.8 }, { scale: 1.05, offset: 0.6 }, { scale: 1 }], { duration: 260 })
    if (!move) this.rest(AFTER_MOVE_MS)
  }

  /** Says what came of a tap. The squares are dim for `ms`. */
  tell(text: string, good: boolean, ms: number) {
    this.say.textContent = text
    this.say.className = `say-back ${good ? 'good' : 'bad'}`
    window.clearTimeout(this.sayTimer)
    this.sayTimer = window.setTimeout(() => {
      this.say.textContent = ''
      this.say.className = 'say-back'
    }, ms || 1100)
    if (!ms) return
    this.busyUntil = performance.now() + ms
    this.root.classList.add('busy')
    window.clearTimeout(this.busyTimer)
    this.busyTimer = window.setTimeout(() => this.root.classList.remove('busy'), ms)
  }
}

/** One of the moves that the whole team does. It is big in the practice, and below the pot in the game. */
class MoveScreen {
  private readonly reader
  private readonly bar = el('i')
  private readonly text: HTMLElement
  readonly root: HTMLElement
  private over = false

  constructor(readonly move: Move, private readonly host: PhoneScreen<SteamPhoneMsg>, private readonly onDone: () => void) {
    const canMove = host.canMove()
    this.reader = readerFor(move, canMove)
    this.text = el('p', { class: 'small' }, how(move, canMove, MOVES[move].how))
    this.root = el('div', { class: `steam-move ${move}` }, el('p', { class: 'big' }, MOVES[move].title), el('div', { class: 'sign' }, sign(move, canMove)), this.text, el('div', { class: 'so-far' }, this.bar))
  }

  motion(m: Motion) { this.reader.motion?.(m) }
  touch(t: Touch) { this.reader.touch?.(t) }

  tick(t: number) {
    if (this.over) return
    this.reader.tick?.(t)
    this.bar.style.transform = `scaleX(${this.reader.progress})`
    if (isDone(this.reader)) {
      this.over = true
      this.root.classList.add('done')
      this.text.textContent = 'Done!'
      this.host.sound.tone(660, 990, 0.16, 0.3, 'triangle')
      this.onDone()
    }
  }
}

/** What the practice goes through, over and over. */
const LESSONS: ('food' | Move)[] = ['food', 'food', 'turn', 'soup', 'stir', 'boil', 'yamseng']
const PRACTICE_PLATE: FoodId[] = ['prawn', 'corn', 'tofu']
const PRACTICE_MATE: FoodId[] = ['mushroom', 'egg', 'dumpling']
const PRACTICE_COOK_MS = 2200

/** Soup Opera on the phone. It shows what is cooked, but only the TV shows what is protected or soggy. */
export class SteamPhone implements PhoneGame {
  readonly usesMotion = true
  private mode: 'idle' | 'practice' | 'play' = 'idle'
  private grid: Grid
  private on_?: MoveScreen
  private moveTimer = 0
  private team?: Extract<SteamTvMsg, { t: 'steam-team' }>

  private practice?: HTMLElement
  private readonly teamLine = el('p', { class: 'small team-line' })
  private lesson = 0
  private practiceTimer = 0

  constructor(private readonly host: PhoneScreen<SteamPhoneMsg>) {
    this.grid = this.playGrid()
    const frame = () => {
      requestAnimationFrame(frame)
      this.on_?.tick(performance.now())
    }
    frame()
  }

  private playGrid() {
    return new Grid(
      (food) => {
        this.host.sound.tone(420, 180, 0.12, 0.3)
        this.host.send({ t: 'steam-cook', food })
      },
      (n) => this.host.send({ t: 'steam-scoop', n }),
      () => this.ting())
  }

  /** What you want is cooked. */
  private ting() {
    this.host.sound.tone(1319, 1760, 0.18, 0.3, 'triangle')
  }

  lobby() {
    return 'Two teams, one pot. Shout for the food you want, and scoop it out before someone else does.'
  }

  stop() {
    this.mode = 'idle'
    this.on_ = undefined
    this.practice = undefined
    window.clearTimeout(this.moveTimer)
    window.clearTimeout(this.practiceTimer)
  }

  motion(m: Motion) { if (this.host.canMove()) this.on_?.motion(m) }
  touch(t: Touch) { this.on_?.touch(t) }

  // ---- From the TV ----

  on(m: SteamTvMsg) {
    switch (m.t) {
      case 'steam-team':
        this.team = m
        return this.nameTeam()
      case 'steam':
        if (this.mode !== 'play') this.grid = this.playGrid()
        this.mode = 'play'
        document.body.style.setProperty('--team', m.color)
        this.grid.root.dataset.team = m.team
        this.grid.show(m)
        return this.showGrid()
      case 'steam-say':
        this.grid.tell(m.text, m.good, m.ms)
        if (m.good) this.host.sound.tone(784, 1175, 0.16, 0.3, 'triangle')
        else if (m.ms) this.host.sound.tone(220, 150, 0.16, 0.3, 'square')
        return
      case 'steam-move':
        return this.startMove(m.n, m.move, m.ms)
      case 'steam-rest':
        this.stop()
        return this.host.show('look', el('p', { class: 'big' }, 'Look up'))
    }
  }

  private showGrid() {
    if (document.body.dataset.screen !== 'steam') this.host.show('steam', this.grid.root)
  }

  private startMove(n: number, move: Move, ms: number) {
    window.clearTimeout(this.moveTimer)
    const back = (done: boolean) => {
      window.clearTimeout(this.moveTimer)
      this.on_ = undefined
      if (this.mode !== 'play') return
      this.grid.cover()
      if (move === 'turn') this.grid.tell('New ingredients!', true, 0)
      else if (done) this.grid.tell('Done!', true, 0)
    }
    this.on_ = new MoveScreen(move, this.host, () => {
      this.host.send({ t: 'steam-did', n })
      back(true)
    })
    this.host.sound.tone(880, 880, 0.12, 0.35, 'square')
    this.grid.cover(this.on_.root)
    this.moveTimer = window.setTimeout(() => back(false), ms)
  }

  // ---- Practice, in the tutorial ----

  practise(): HTMLElement {
    this.mode = 'practice'
    this.practice = el('div', { class: 'steam-practice' })
    this.nameTeam()
    this.nextLesson()
    return this.practice
  }

  motionOff() {
    if (this.mode === 'practice') this.nextLesson()
  }

  private nameTeam() {
    if (!this.team) return
    const { name, color, mates } = this.team
    this.teamLine.replaceChildren(el('b', { style: `background:${color}` }, name), mates.length ? ` with ${new Intl.ListFormat('en-GB').format(mates)}` : '')
  }

  private nextLesson() {
    if (!this.practice) return
    window.clearTimeout(this.practiceTimer)
    const lesson = LESSONS[this.lesson % LESSONS.length]
    if (lesson === 'food') return this.practiseFood()
    this.on_ = new MoveScreen(lesson, this.host, () => this.lessonDone())
    this.practice.replaceChildren(this.teamLine, el('p', { class: 'small' }, 'Sometimes the whole team moves together'), this.on_.root)
  }

  private lessonDone() {
    this.lesson++
    window.clearTimeout(this.practiceTimer)
    this.practiceTimer = window.setTimeout(() => {
      this.on_ = undefined
      this.nextLesson()
    }, 500)
  }

  /** A teammate asks for something, and then you get what you want. */
  private practiseFood() {
    this.on_ = undefined
    const k = Math.floor(Math.random() * 3)
    const theirs = PRACTICE_PLATE[k]
    const mine = PRACTICE_MATE[k]
    const pot: Table['pot'] = Array(3).fill(null)
    const table = { want: mine, plate: PRACTICE_PLATE, pot }
    const hint = el('p', { class: 'hint' })
    let floats = Infinity
    const ask = (text: string) => hint.replaceChildren(text)
    const grid = new Grid(
      (food) => {
        if (food !== theirs || pot[0]) return grid.tell(`They want ${foodName(theirs).toLowerCase()}`, false, 0)
        this.host.sound.tone(420, 180, 0.12, 0.3)
        pot[0] = { n: 1, food: theirs, up: true }
        grid.show(table)
        ask(`Now shout “${foodName(mine)}!” for yourself`)
        this.practiceTimer = window.setTimeout(() => {
          pot[1] = { n: 2, food: mine }
          grid.show(table)
          ask('Wait until it floats up')
          floats = performance.now() + PRACTICE_COOK_MS
          this.practiceTimer = window.setTimeout(() => {
            pot[1] = { n: 2, food: mine, up: true }
            grid.show(table)
            ask(`It’s floating! Tap the ${foodName(mine).toLowerCase()} in the pot`)
          }, PRACTICE_COOK_MS)
        }, 1500)
      },
      (n) => {
        if (n === 1) return grid.tell('That one is for your teammate', false, 0)
        if (performance.now() < floats) return grid.tell('Not floating yet!', false, 0)
        pot[1] = null
        grid.show(table)
        grid.tell('Yum! +2', true, 0)
        ask('Fresh food is worth 2 points')
        this.lessonDone()
      },
      () => this.ting())
    grid.show(table)
    ask(`A teammate shouts “${foodName(theirs)}!” Tap yours`)
    this.practice!.replaceChildren(this.teamLine, hint, grid.root)
  }
}
