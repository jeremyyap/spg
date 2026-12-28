import { Synth } from '../shared/synth'

const rnd = (a: number, b: number) => a + Math.random() * (b - a)

/** What the TV plays. */
export class Sound extends Synth {
  drum(delay = 0, gain = 0.8) {
    this.tone(150, 52, 0.32, gain, 'sine', delay)
    this.hiss(900, 300, 0.07, gain * 0.35, delay)
  }

  gong() {
    for (const [f, g] of [[196, 0.5], [293, 0.32], [411, 0.24], [587, 0.16], [932, 0.09]])
      this.tone(f * 1.03, f, 2.2, g)
    this.hiss(5200, 1800, 0.9, 0.22)
  }

  /** Each seat has its own note, so you can hear who is getting ahead. */
  drop(seat: number) {
    const note = 392 * 2 ** ([0, 2, 4, 7, 9, 12, 14, 16][seat] / 12)
    this.tone(note, note, 0.13, 0.13, 'triangle')
    this.hiss(rnd(1800, 3200), 1200, 0.07, 0.12)
  }

  poof() {
    this.tone(190, 60, 0.4, 0.4)
    this.hiss(500, 2600, 0.5, 0.35)
    this.hiss(2400, 500, 0.9, 0.2, 0.35)
  }

  sparkle(delay = 0) {
    ;[1047, 1319, 1568, 2093, 2637, 3136].forEach((f, i) => this.tone(f, f, 0.5, 0.09, 'triangle', delay + i * 0.09))
  }

  prompt() {
    this.tone(880, 880, 0.09, 0.2, 'triangle')
    this.drum(0, 0.35)
  }

  tick() {
    this.tone(1200, 1100, 0.05, 0.16, 'square')
  }

  toss(force: number) {
    this.hiss(700, 3000, 0.16, 0.05 + force * 0.12)
  }

  join() {
    this.tone(523, 523, 0.12, 0.2, 'triangle')
    this.tone(784, 784, 0.2, 0.2, 'triangle', 0.1)
  }

  fanfare() {
    ;[523, 659, 784, 1047].forEach((f, i) => this.tone(f, f, 0.42, 0.2, 'triangle', i * 0.14))
    ;[0, 0.14, 0.28, 0.42, 0.56].forEach((d) => this.drum(d, 0.7))
    this.gong()
  }
}
