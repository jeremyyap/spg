import type { Final, PhoneGame, PhoneScreen } from '../../phone/game'
import { showReview } from '../../phone/review'
import { TOO_SOON_MS } from '../../phone/round'
import { el } from '../../shared/dom'
import { svg } from '../../shared/svg'
import type { Synth } from '../../shared/synth'
import { bubble, BUTTONS, customer, DINOSAUR, labelFor, madeRow, meaning, newWords } from './art'
import { type Code, decode, type Drink, encode, isDinosaur, nameOf, PLAIN, type Row, wordsOf } from './drinks'
import type { KopiPhoneMsg, KopiTvMsg, TrayMade } from './messages'
import { judge, MOST, orderList, POINTS, shapes } from './rules'

type Orders = Omit<KopiTvMsg, 't'>

/** A button that works as soon as it is touched. It has to be in a `.pad`, for fast taps. */
function press(look: string, text: string, onPress: () => void) {
  const b = el('button', { class: look }, text) as HTMLButtonElement
  b.addEventListener('pointerdown', () => b.disabled || onPress())
  return b
}

/**
 * The twelve buttons for what goes in a drink. This isn't a `ButtonPad`, because there a
 * press can't be changed, and here every row has one choice that can move until the
 * drink is done.
 */
class DrinkPad {
  private drink = { ...PLAIN }
  /** The drink itself has to be chosen. Everything else starts as in a plain one. */
  private begun = false
  private readonly done: HTMLButtonElement
  private readonly buttons = BUTTONS.map((b) => {
    const face = [svg(b.art), el('span', {}, labelFor(b.row, b.value))]
    const button = el('button', {}, ...face)
    if (b.value === 'condensed') button.setAttribute('aria-label', 'Condensed milk')
    button.addEventListener('pointerdown', () => this.choose(b.row, b.value))
    return { ...b, button, face }
  })
  /** With Milo, this takes the place of O. */
  private readonly dinosaur = [svg(DINOSAUR.art), el('span', {}, DINOSAUR.label)]
  readonly nodes: HTMLElement[]

  constructor(private readonly sound: Synth, private readonly onDone: (drink: Code) => void) {
    this.done = press('main', 'Drink done', () => {
      this.onDone(encode(this.drink))
    })
    this.nodes = [
      el('div', { class: 'pad ko-pad' }, ...this.buttons.map((b) => b.button)),
      el('div', { class: 'pad ko-go' }, this.done),
    ]
  }

  clear() {
    this.drink = { ...PLAIN }
    this.begun = false
    this.draw()
  }

  private choose(row: Row, value: string) {
    if (row === 'base') {
      this.begun = true
      // O and a dinosaur are different things, so one doesn't turn into the other.
      if (this.drink.milk === 'none' && (value === 'milo') !== (this.drink.base === 'milo')) this.drink.milk = PLAIN.milk
    }
    // Another tap takes something off again. A plain drink has nothing to take off.
    const off = this.drink[row] === value && value !== PLAIN[row] && row !== 'base'
    this.drink = { ...this.drink, [row]: off ? PLAIN[row] : value } as Drink
    this.sound.tone(off ? 380 : 560, off ? 300 : 420, 0.07, 0.2, 'triangle')
    this.draw()
  }

  private draw() {
    for (const { row, value, button, face } of this.buttons) {
      button.classList.toggle('picked', this.drink[row] === value && (row !== 'base' || this.begun))
      if (row === 'milk' && value === 'none') button.replaceChildren(...(this.drink.base === 'milo' ? this.dinosaur : face))
    }
    this.done.disabled = !this.begun
  }
}

/** The whole job: take orders, make them from memory, and start again. The practice and the game both use it. */
class Counter {
  readonly root = el('div', { class: 'ko-counter' })
  private at: number
  private held: number
  private making: boolean
  private made: Code[] = []
  private done: number
  private since = 0
  private note?: Node
  private readonly pad: DrinkPad
  private readonly count = el('span')

  constructor(
    private readonly sound: Synth,
    private readonly orders: Orders,
    private readonly tell: (m: KopiPhoneMsg) => void,
    /** The practice explains every word every time, and says how each tray went. */
    private readonly practice = false,
  ) {
    ;({ at: this.at, held: this.held, making: this.making, done: this.done } = orders)
    this.pad = new DrinkPad(sound, (d) => this.finish(d))
    if (this.making) this.showDrinks()
    else this.showOrder()
  }

  private get list() {
    return this.orders.orders
  }

  /** A second tap on the last screen shouldn't do anything on this one. */
  private tooSoon() {
    return performance.now() - this.since < TOO_SOON_MS
  }

  private showOrder() {
    const { at, held, list } = this
    const n = at + held - 1
    const order = list[n]
    const known = new Set(this.practice ? [] : list.slice(0, n).flatMap((c) => wordsOf(decode(c)).map((w) => w.text)))
    const say = bubble(order)
    const more = press('ko-more', 'One more order', () => this.more())
    this.root.replaceChildren(
      el('div', { class: 'ko-top' }, el('span', {}, `Order ${held}`), el('span', {}, `${POINTS[held]} ${held > 1 ? 'points' : 'point'} if right`)),
      el('div', { class: 'ko-order' }, say, customer(n + this.orders.first), el('ul', { class: 'ko-words' }, ...newWords(order, known).map(meaning),
        // The practice gives the dinosaur's ice away. In the game, everyone has to remember it.
        ...(this.practice && isDinosaur(decode(order)) ? [meaning({ row: 'ice', value: 'yes' })] : []))),
      ...(this.note ? [this.note] : []),
      el('div', { class: 'pad ko-go' }, ...(held < MOST ? [more] : []), press('main', held > 2 ? `Make all ${held}` : held > 1 ? 'Make both' : 'Make it', () => this.make())))
    say.animate([{ transform: 'scale(.7)' }, { transform: 'scale(1.04)', offset: 0.6 }, { transform: 'none' }], { duration: 200 })
    this.note = undefined
    this.since = performance.now()
  }

  private more() {
    if (this.tooSoon()) return
    this.held++
    this.sound.tone(660, 660, 0.08, 0.2, 'triangle')
    this.tell({ t: 'ko-more', at: this.at, held: this.held })
    this.showOrder()
  }

  private make() {
    if (this.tooSoon()) return
    this.making = true
    this.sound.tone(440, 660, 0.12, 0.2, 'triangle')
    this.tell({ t: 'ko-make', at: this.at })
    this.showDrinks()
  }

  private showDrinks() {
    this.pad.clear()
    this.root.replaceChildren(el('div', { class: 'ko-top' }, this.count), ...this.pad.nodes)
    this.countDrinks()
    this.since = performance.now()
  }

  private countDrinks() {
    this.count.textContent = `Drink ${this.done + 1} of ${this.held}`
  }

  private finish(drink: Code) {
    if (this.tooSoon()) return
    this.made.push(drink)
    this.sound.tone(330, 660, 0.14, 0.25, 'triangle')
    this.tell({ t: 'ko-drink', at: this.at, k: this.done, drink })
    if (++this.done < this.held) {
      this.pad.clear()
      return this.countDrinks()
    }
    if (this.practice) this.note = this.howItWent()
    this.at += this.held
    this.held = 1
    this.done = 0
    this.made = []
    this.making = false
    this.showOrder()
  }

  private howItWent() {
    const { made, wanted, right } = judge(this.made, this.list.slice(this.at, this.at + this.held))
    const wrong = made.findIndex((m, i) => m !== wanted[i])
    return el('p', { class: 'ko-note' }, el('b', {}, `${right} of ${made.length} right`),
      ...(wrong < 0 ? [] : [`${nameOf(decode(wanted[wrong]))}: you made ${nameOf(decode(made[wrong]))}`]))
  }
}

/** Kopi That on the phone. Orders are only here until the next tap. */
export class KopiPhone implements PhoneGame {
  constructor(private readonly host: PhoneScreen<KopiPhoneMsg | { t: 'show-mine'; on: boolean }>) {}

  lobby() {
    return 'Take orders at the kopitiam and make them from memory. No shaking needed.'
  }

  practise() {
    const lessons = shapes().slice(0, 24)
    // Every word turns up early on, instead of a few at a time.
    lessons.splice(2, 0, ['sugar'], ['strength'])
    const again = Array.from({ length: 5 }, () => lessons).flat()
    const orders = orderList(again)
    // Everyone meets a dinosaur, because an order doesn't say that it needs ice.
    const dinosaur = encode({ ...PLAIN, base: 'milo', milk: 'none', ice: 'yes' })
    orders.splice(1, MOST, dinosaur, ...orders.slice(1, 1 + MOST).filter((c) => c !== dinosaur))
    return new Counter(this.host.sound, { orders, at: 0, held: 1, making: false, done: 0, first: 0 }, () => {}, true).root
  }

  on(m: KopiTvMsg) {
    this.host.show('kopi', new Counter(this.host.sound, m, (x) => this.host.send(x)).root)
  }

  stop() {}

  results(m: Final, ...extra: Node[]) {
    const rows = (m.mine as TrayMade[]).map(([made, wanted]) => el('li', { class: 'ko-tray' }, ...made.map((d, i) => madeRow(d, wanted[i]))))
    showReview(this.host, m, rows, ...extra)
  }
}
