import { ambientAudio } from '../../utils/ambientAudio'

/**
 * Procedural Web Audio synthesizer for the Chandrayaan/Vikram lunar landing:
 * retro-thruster descent rumble, touchdown thud, ramp latch, and rover rollout.
 */
class LunarSoundEngine {
  constructor() {
    this.ctx = null
    this.masterGain = null
    this.thrusterGain = null
    this.thrusterFilter = null
    this.subGain = null
    this.roverGain = null
    this.active = false
    this.touchedDown = false
    this.rampOpened = false
  }

  _ensureContext() {
    if (typeof window === 'undefined') return null
    const AudioCtx = window.AudioContext || window.webkitAudioContext
    if (!AudioCtx) return null
    if (!this.ctx) {
      this.ctx = new AudioCtx()
      this.masterGain = this.ctx.createGain()
      this.masterGain.gain.setValueAtTime(0.0001, this.ctx.currentTime)
      this.masterGain.connect(this.ctx.destination)

      // 2-second looping noise buffer for rocket exhaust
      const length = this.ctx.sampleRate * 2
      const noiseBuffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate)
      const data = noiseBuffer.getChannelData(0)
      let last = 0
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1
        last = (last + 0.04 * white) / 1.04
        data[i] = last * 3.2
      }

      const noise = this.ctx.createBufferSource()
      noise.buffer = noiseBuffer
      noise.loop = true

      this.thrusterFilter = this.ctx.createBiquadFilter()
      this.thrusterFilter.type = 'lowpass'
      this.thrusterFilter.frequency.setValueAtTime(140, this.ctx.currentTime)
      this.thrusterFilter.Q.setValueAtTime(1.1, this.ctx.currentTime)

      this.thrusterGain = this.ctx.createGain()
      this.thrusterGain.gain.setValueAtTime(0.0001, this.ctx.currentTime)

      noise.connect(this.thrusterFilter)
      this.thrusterFilter.connect(this.thrusterGain)
      this.thrusterGain.connect(this.masterGain)
      noise.start()

      // Low sub-harmonic thruster vibration
      const subOsc = this.ctx.createOscillator()
      subOsc.type = 'triangle'
      subOsc.frequency.setValueAtTime(42, this.ctx.currentTime)
      this.subGain = this.ctx.createGain()
      this.subGain.gain.setValueAtTime(0.0001, this.ctx.currentTime)
      subOsc.connect(this.subGain)
      this.subGain.connect(this.masterGain)
      subOsc.start()

      // Subtle electric servo hum for Pragyan rover rollout
      const roverOsc = this.ctx.createOscillator()
      roverOsc.type = 'sine'
      roverOsc.frequency.setValueAtTime(165, this.ctx.currentTime)
      this.roverGain = this.ctx.createGain()
      this.roverGain.gain.setValueAtTime(0.0001, this.ctx.currentTime)
      roverOsc.connect(this.roverGain)
      this.roverGain.connect(this.masterGain)
      roverOsc.start()
    }
    return this.ctx
  }

  unlock() {
    const ctx = this._ensureContext()
    if (!ctx) return
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {})
    }
    this.touchedDown = false
    this.rampOpened = false
    this.active = true
  }

  _playTouchdown() {
    if (!this.ctx || !this.masterGain) return
    const now = this.ctx.currentTime
    const osc = this.ctx.createOscillator()
    const gain = this.ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(95, now)
    osc.frequency.exponentialRampToValueAtTime(28, now + 0.42)
    gain.gain.setValueAtTime(0.55, now)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.48)
    osc.connect(gain)
    gain.connect(this.masterGain)
    osc.start(now)
    osc.stop(now + 0.5)
  }

  _playRampLatch() {
    if (!this.ctx || !this.masterGain) return
    const now = this.ctx.currentTime
    const osc = this.ctx.createOscillator()
    const gain = this.ctx.createGain()
    osc.type = 'triangle'
    osc.frequency.setValueAtTime(240, now)
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.35)
    gain.gain.setValueAtTime(0.14, now)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.38)
    osc.connect(gain)
    gain.connect(this.masterGain)
    osc.start(now)
    osc.stop(now + 0.4)
  }

  update(flight, power, altitude, open, drive) {
    if (!this.ctx || !this.masterGain) return
    if (flight.phase !== 'LANDING' || flight.reduced) {
      if (this.active) this.stop()
      return
    }
    if (!this.active) {
      this.touchedDown = false
      this.rampOpened = false
      this.active = true
    }

    const now = this.ctx.currentTime
    const vol = Math.max(0.25, ambientAudio.volume ?? 0.7) * 0.45
    this.masterGain.gain.setTargetAtTime(vol, now, 0.05)

    // Thruster rumble swells near ground and cuts off at touchdown
    const proximityBoost = 1 + Math.max(0, 1 - altitude / 14) * 0.65
    const thrustLevel = power > 0.005 ? Math.min(1, power * proximityBoost) : 0
    this.thrusterGain.gain.setTargetAtTime(Math.max(0.0001, thrustLevel * 0.75), now, 0.04)
    this.thrusterFilter.frequency.setTargetAtTime(130 + thrustLevel * 280, now, 0.05)
    this.subGain.gain.setTargetAtTime(Math.max(0.0001, thrustLevel * 0.28), now, 0.04)

    if (!this.touchedDown && altitude < 0.08 && flight.zoom > 0.55) {
      this.touchedDown = true
      this._playTouchdown()
    }
    if (!this.rampOpened && open > 0.03) {
      this.rampOpened = true
      this._playRampLatch()
    }

    const rolling = drive > 0.02 && drive < 0.98 ? 0.055 : 0.0001
    this.roverGain.gain.setTargetAtTime(rolling, now, 0.06)
  }

  stop() {
    this.active = false
    if (!this.ctx || !this.masterGain) return
    const now = this.ctx.currentTime
    this.masterGain.gain.setTargetAtTime(0.0001, now, 0.08)
    this.thrusterGain?.gain.setTargetAtTime(0.0001, now, 0.05)
    this.subGain?.gain.setTargetAtTime(0.0001, now, 0.05)
    this.roverGain?.gain.setTargetAtTime(0.0001, now, 0.05)
  }
}

export const lunarSound = new LunarSoundEngine()
