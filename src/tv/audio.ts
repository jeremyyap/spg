/** All sounds are synthesised, so there are no files to load. */
export class Sound {
  private ctx?: AudioContext
  private out?: GainNode
  private noise?: AudioBuffer
  private voice?: SpeechSynthesisVoice

  /** Browsers only allow sound after a click or key press. */
  unlock() {
    if (this.ctx) return void this.ctx.resume()
    this.ctx = new AudioContext()
    this.out = this.ctx.createGain()
    this.out.gain.value = 0.5
    this.out.connect(this.ctx.createDynamicsCompressor()).connect(this.ctx.destination)
    this.noise = this.ctx.createBuffer(1, this.ctx.sampleRate, this.ctx.sampleRate)
    const data = this.noise.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    if ('speechSynthesis' in window) {
      const find = () =>
        (this.voice = speechSynthesis.getVoices().find((v) => /^zh[-_](SG|CN)/i.test(v.lang)))
      find()
      speechSynthesis.addEventListener('voiceschanged', find)
    }
  }

  /** Says a blessing if this computer has a Mandarin voice, and nothing if not. */
  say(text: string, rate = 0.95) {
    if (!this.voice) return
    speechSynthesis.cancel()
    const u = new SpeechSynthesisUtterance(text)
    u.voice = this.voice
    u.lang = this.voice.lang
    u.rate = rate
    speechSynthesis.speak(u)
  }

  private tone(freq: number, to: number, seconds: number, gain: number, type: OscillatorType = 'sine', delay = 0) {
    if (!this.ctx) return
    const t = this.ctx.currentTime + delay
    const o = this.ctx.createOscillator()
    const g = this.ctx.createGain()
    o.type = type
    o.frequency.setValueAtTime(freq, t)
    o.frequency.exponentialRampToValueAtTime(to, t + seconds)
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(gain, t + 0.006)
    g.gain.exponentialRampToValueAtTime(0.0001, t + seconds)
    o.connect(g).connect(this.out!)
    o.start(t)
    o.stop(t + seconds)
  }

  private hiss(from: number, to: number, seconds: number, gain: number, delay = 0) {
    if (!this.ctx) return
    const t = this.ctx.currentTime + delay
    const s = this.ctx.createBufferSource()
    const f = this.ctx.createBiquadFilter()
    const g = this.ctx.createGain()
    s.buffer = this.noise!
    s.loop = true
    f.type = 'bandpass'
    f.Q.value = 0.8
    f.frequency.setValueAtTime(from, t)
    f.frequency.exponentialRampToValueAtTime(to, t + seconds)
    g.gain.setValueAtTime(gain, t)
    g.gain.exponentialRampToValueAtTime(0.0001, t + seconds)
    s.connect(f).connect(g).connect(this.out!)
    s.start(t)
    s.stop(t + seconds)
  }

  drum(delay = 0, gain = 0.8) {
    this.tone(150, 52, 0.32, gain, 'sine', delay)
    this.hiss(900, 300, 0.07, gain * 0.35, delay)
  }

  gong() {
    for (const [f, g] of [[196, 0.5], [293, 0.32], [411, 0.24], [587, 0.16], [932, 0.09]])
      this.tone(f * 1.03, f, 2.2, g)
    this.hiss(5200, 1800, 0.9, 0.22)
  }

  pour() {
    for (let i = 0; i < 7; i++) this.hiss(rnd(2500, 5000), 1800, 0.09, 0.12, i * 0.09)
  }

  rise() {
    this.tone(180, 760, 1.35, 0.13, 'triangle')
    this.hiss(500, 3800, 1.35, 0.14)
  }

  cross() {
    this.tone(520, 130, 0.5, 0.28, 'sawtooth')
  }

  splat() {
    this.hiss(1300, 180, 0.28, 0.75)
    this.tone(120, 48, 0.2, 0.55)
  }

  score() {
    this.tone(784, 784, 0.16, 0.17, 'triangle')
    this.tone(1175, 1175, 0.28, 0.17, 'triangle', 0.09)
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

const rnd = (a: number, b: number) => a + Math.random() * (b - a)
