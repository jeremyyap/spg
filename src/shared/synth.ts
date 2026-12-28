/** Small synthesised sounds, so there are no files to load. */
export class Synth {
  private ctx?: AudioContext
  private out?: GainNode
  private noise?: AudioBuffer

  /** Browsers only allow sound after a click, tap or key press. */
  unlock(): void {
    if (this.ctx) {
      void this.ctx.resume()
      return
    }
    this.ctx = new AudioContext()
    this.out = this.ctx.createGain()
    this.out.gain.value = 0.5
    this.out.connect(this.ctx.createDynamicsCompressor()).connect(this.ctx.destination)
    this.noise = this.ctx.createBuffer(1, this.ctx.sampleRate, this.ctx.sampleRate)
    const data = this.noise.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  }

  tone(freq: number, to: number, seconds: number, gain: number, type: OscillatorType = 'sine', delay = 0) {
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

  /** Meat on a hot grill. It goes on until the returned function is called. */
  sizzle(gain: number): (gain: number) => void {
    if (!this.ctx) return () => {}
    const s = this.ctx.createBufferSource()
    const f = this.ctx.createBiquadFilter()
    const g = this.ctx.createGain()
    // Mostly quiet with random pops, which is what makes it sound like fat and not like rain.
    const pops = this.ctx.createBuffer(1, this.ctx.sampleRate * 2, this.ctx.sampleRate)
    const data = pops.getChannelData(0)
    for (let i = 0, pop = 0; i < data.length; i++) {
      if (Math.random() < 0.0012) pop = Math.random()
      pop *= 0.994
      data[i] = (Math.random() * 2 - 1) * (0.16 + pop)
    }
    s.buffer = pops
    s.loop = true
    f.type = 'highpass'
    f.frequency.value = 2600
    g.gain.value = gain
    s.connect(f).connect(g).connect(this.out!)
    s.start()
    return (to) => {
      g.gain.setTargetAtTime(to, this.ctx!.currentTime, 0.08)
      if (!to) s.stop(this.ctx!.currentTime + 0.5)
    }
  }

  hiss(from: number, to: number, seconds: number, gain: number, delay = 0) {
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
}
