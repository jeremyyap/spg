import './snap.css'
import { el } from '../../shared/dom'
import type { Final, PhoneGame, PhoneScreen } from '../../phone/game'
import type { Motion, Touch } from '../../phone/moves/input'
import { showReview } from '../../phone/review'
import type { Finder } from './finder'
import type { SnapMade, SnapPhoneMsg, SnapTvMsg } from './messages'
import { SCENES } from './shots'

/**
 * Snap To It on the phone. The phone is the camera, so unlike in most games it shows
 * the scene itself: an eighth of the TV would be too small to line anything up.
 */
export class SnapPhone implements PhoneGame {
  readonly usesMotion = true
  private finder?: Finder
  private practice?: HTMLElement
  private go?: SnapTvMsg
  /** By the number of the shot. It outlives a lost connection, and the practice starts a new one. */
  private album = new Map<number, string>()
  /** The 3D scenes are big, so a phone only fetches them for this game. */
  private code?: Promise<typeof import('./finder')>

  constructor(private readonly host: PhoneScreen<SnapPhoneMsg | { t: 'show-mine'; on: boolean }>) {}

  stop() {
    this.drop()
    this.practice = this.go = undefined
  }

  private drop() {
    this.finder?.stop()
    this.finder = undefined
  }

  lobby() {
    return this.host.canMove() ? 'Your phone is the camera. Swipe, pinch, and turn it to focus.' : 'Your phone is the camera. Swipe, pinch, and slide to focus.'
  }

  practise(): HTMLElement {
    this.album = new Map()
    this.practice = el('div', { class: 'sn-practice' })
    return this.practice
  }

  motionOff() {
    if (this.go) void this.open(this.go)
  }

  getReady(clock: HTMLElement): HTMLElement {
    return el('div', { class: 'station' }, el('p', { class: 'small' }, 'Hold your phone upright'), clock)
  }

  motion(m: Motion) {
    if (this.host.canMove()) this.finder?.motion(m)
  }

  touch(t: Touch) {
    this.finder?.touch(t)
  }

  on(m: SnapTvMsg) {
    this.go = m
    void this.open(m)
  }

  private async open(m: SnapTvMsg) {
    const asked = performance.now()
    const { Finder } = await (this.code ??= import('./finder'))
    // Something else may be on by now.
    if (this.go !== m) return
    this.drop()
    const left = m.left === undefined ? undefined : m.left - (performance.now() - asked)
    this.finder = new Finder(this.host, { seed: m.seed, left }, !!this.practice, this.album)
    if (this.practice) this.practice.replaceChildren(this.finder.root)
    else this.host.show('snap', this.finder.root)
    this.finder.begin(m.n)
  }

  results(m: Final, ...extra: Node[]) {
    const photos = (m.mine as SnapMade[]).map(([n, scene, points, total, says]) => {
      const src = this.album.get(n)
      return el('li', { class: 'sn-shot' }, src ? el('img', { src, alt: '' }) : el('i'),
        el('div', {}, el('b', {}, SCENES[scene].title), el('span', {}, `${says.replace('!', '')}, ${total}/100`)), el('strong', {}, `+${points}`))
    })
    showReview(this.host, m, photos.length ? photos : [el('li', {}, 'No photos this time.')], ...extra)
  }
}
