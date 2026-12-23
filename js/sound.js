// A soft chord for each feeling, made in the browser. No audio files.

const CHORDS = { // semitones above A2
  joy: [0, 16, 19, 26], love: [0, 11, 16, 19], gratitude: [0, 12, 17, 19], hope: [0, 14, 16, 18],
  sadness: [0, 10, 15, 19], anger: [-5, 1, 7, 13], fear: [-2, 9, 12, 15], wonder: [0, 14, 18, 21],
}

export class Sound {
  on = false
  feeling = 'hope'

  build() {
    const c = this.context = new AudioContext()
    this.out = c.createGain()
    this.out.gain.value = 0
    const filter = Object.assign(c.createBiquadFilter(), { type: 'lowpass' })
    filter.frequency.value = 900
    const sway = c.createOscillator()
    const depth = c.createGain()
    sway.frequency.value = 0.07
    depth.gain.value = 380
    sway.connect(depth).connect(filter.frequency)
    sway.start()
    filter.connect(this.out).connect(c.destination)
    this.voices = [0, 1, 2, 3].flatMap(i => [-4, 4].map(detune => {
      const o = Object.assign(c.createOscillator(), { type: i ? 'triangle' : 'sine' })
      const g = c.createGain()
      o.detune.value = detune
      g.gain.value = i ? 0.09 : 0.2
      o.connect(g).connect(filter)
      o.start()
      return { o, i }
    }))
  }

  toggle() {
    this.on = !this.on
    if (this.on && !this.context) this.build()
    if (this.on) { this.context.resume(); this.play(this.feeling, 0.05) }
    this.out?.gain.setTargetAtTime(this.on ? 0.32 : 0, this.context.currentTime, 0.7)
    return this.on
  }

  play(feeling, glide = 1.4) {
    this.feeling = feeling
    if (!this.on) return
    for (const { o, i } of this.voices) o.frequency.setTargetAtTime(110 * 2 ** (CHORDS[feeling][i] / 12), this.context.currentTime, glide)
  }
}
