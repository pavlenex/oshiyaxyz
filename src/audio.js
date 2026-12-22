// A small synthesized sound kit. Audio only starts after a user gesture.
export class Sound {
  muted = false
  unlock() {
    if (this.muted || !window.AudioContext) return
    try {
      if (!this.ctx || this.ctx.state === 'closed') {
        this.ctx = new AudioContext()
        this.master = this.ctx.createGain()
        this.master.gain.value = 0.42
        this.master.connect(this.ctx.destination)
      }
      if (['suspended', 'interrupted'].includes(this.ctx.state)) this.ctx.resume().catch(() => {})
    } catch {
      // A blocked audio device must not prevent a new shift.
      this.ctx = null
    }
  }
  toggle() {
    this.muted = !this.muted
    this.unlock()
    if (this.ctx) this.master.gain.value = this.muted ? 0 : 0.42
    this.play('board')
    return this.muted
  }
  tone(hz, end, span, type = 'sine', amp = 0.27, delay = 0) {
    if (!this.ctx || this.muted) return
    const t = this.ctx.currentTime + delay
    const osc = this.ctx.createOscillator(),
      gain = this.ctx.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(hz, t)
    osc.frequency.exponentialRampToValueAtTime(end, t + span)
    gain.gain.setValueAtTime(0, t)
    gain.gain.linearRampToValueAtTime(amp, t + 0.009)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + span)
    osc.connect(gain)
    gain.connect(this.master)
    osc.start(t)
    osc.stop(t + span + 0.01)
  }
  tune(notes, step = 0.115) {
    notes.forEach((v, i) => this.tone(v, v, 0.48, 'sine', 0.36, step * i))
  }
  play(event, value = 0) {
    switch (event) {
      case 'start':
        this.tune([660, 880, 1109])
        break
      case 'board':
        this.tune([880, 1319], 0.07)
        break
      case 'won':
        this.tune([523, 659, 784, 1047, 784, 1047, 1319])
        break
      case 'lost':
        this.tune([392, 370, 330, 247], 0.18)
        break
      case 'ring':
        this.tune([1175, 1568, 1175], 0.071)
        break
      case 'drop':
        this.tone(970, 290, 0.36, 'triangle', 0.38)
        break
      case 'clatter':
        this.tone(1590, 590, 0.07, 'square', 0.083)
        this.tone(1160, 490, 0.055, 'square', 0.06, 0.061)
        break
      case 'pickup':
        this.tune([1175, 1760], 0.086)
        break
      case 'warning':
        this.tone(920, 1130, 0.17, 'triangle', 0.3)
        this.tone(920, 1130, 0.17, 'triangle', 0.3, 0.19)
        break
      case 'footfall':
        this.tone(185, 64, 0.087, 'triangle', 0.19)
        break
      case 'sidestep':
        this.tone(426, 1290, 0.24, 'triangle', 0.45)
        this.tone(978, 1620, 0.17, 'sine', 0.22, 0.1)
        break
      case 'jam':
        this.tone(155, 74, 0.21, 'square', 0.14)
        this.tone(120, 61, 0.18, 'square', 0.11, 0.23)
        break
      case 'lastCall':
        this.tune([1047, 784, 1047, 784], 0.13)
        break
      case 'surge':
        this.tune([587, 440, 587, 440])
        break
      case 'close':
        this.tune([988, 784, 988, 784], 0.17)
        break
      case 'lock':
        this.tone(150, 42, 0.16, 'triangle', 0.72)
        this.tune([988, 1319, 1976], 0.078)
        break
      case 'missed':
        this.tone(370, 185, 0.66, 'triangle', 0.6)
        break
      case 'depart':
        this.tone(69, 197, 1.58, 'triangle', 0.41, 0.1)
        this.tone(233, 720, 1.48, 'sine', 0.13, 0.28)
        break
      case 'tick':
        this.tone(733, 730, 0.16, 'triangle', 0.29)
        break
      case 'step':
        this.tone(130, 53, 0.081, 'triangle', 0.12)
        break
      case 'grab':
        this.tone(228, 526, 0.17)
        break
      case 'spill':
        this.tone(410, 85, 0.43, 'triangle', 0.41)
        break
      case 'bump':
        this.tone(161, 60, 0.23)
        break
      case 'push':
        this.tone(218, 43, 0.22, 'triangle', value ? 0.68 : 0.33)
        if (value) this.tone(428, 96, 0.23, 'sine', 0.31, 0.025)
        break
    }
  }
}
