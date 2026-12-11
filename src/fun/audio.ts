import { buildChart, type Song } from './songs'

export interface MusicEngine {
  /** Milliseconds since the chart started. */
  clock(): number
  start(): void
  pause(): void
  resume(): void
  close(): void
  blip(lane: number, ok: boolean): void
  setMuted(muted: boolean): void
}

const MASTER_GAIN = 0.14

/** Cover the intro, every chart bar and the outro so notes never play over silence. */
export function musicBarCount(song: Song): number {
  const barMs = (60_000 / song.bpm) * 4
  return Math.ceil(buildChart(song).end / barMs)
}

function midiToHz(note: number): number {
  return 440 * 2 ** ((note - 69) / 12)
}

/**
 * A tiny deterministic noise buffer for hats and snares. No audio files, no
 * network requests, and no reserved music: every note is generated live.
 */
function makeNoise(ctx: AudioContext): AudioBuffer {
  const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.5), ctx.sampleRate)
  const data = buffer.getChannelData(0)
  let seed = 0x1a2b3c4d
  for (let i = 0; i < data.length; i++) {
    seed = (seed * 1664525 + 1013904223) >>> 0
    data[i] = (seed / 0xffffffff) * 2 - 1
  }
  return buffer
}

export function createMusicEngine(song: Song): MusicEngine {
  const AudioCtor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!AudioCtor) throw new Error('Web Audio is not available in this browser')

  const ctx = new AudioCtor()
  const master = ctx.createGain()
  master.gain.value = MASTER_GAIN
  master.connect(ctx.destination)
  const noise = makeNoise(ctx)

  let startAt = 0
  let startWall = 0
  let pauseWall = 0
  let started = false
  let closed = false
  let paused = false
  let muted = false

  const beat = 60 / song.bpm
  const totalBars = musicBarCount(song)

  const tone = (
    frequency: number,
    when: number,
    duration: number,
    type: OscillatorType,
    gain: number,
    attack = 0.008,
    release = 0.06,
  ) => {
    if (closed) return
    const osc = ctx.createOscillator()
    const amp = ctx.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(frequency, when)
    amp.gain.setValueAtTime(0, when)
    amp.gain.linearRampToValueAtTime(gain, when + attack)
    amp.gain.setValueAtTime(gain, when + Math.max(attack, duration - release))
    amp.gain.linearRampToValueAtTime(0, when + duration)
    osc.connect(amp)
    amp.connect(master)
    osc.start(when)
    osc.stop(when + duration + 0.03)
  }

  const kick = (when: number) => {
    if (closed) return
    const osc = ctx.createOscillator()
    const amp = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(132, when)
    osc.frequency.exponentialRampToValueAtTime(42, when + 0.13)
    amp.gain.setValueAtTime(0.24, when)
    amp.gain.exponentialRampToValueAtTime(0.001, when + 0.2)
    osc.connect(amp)
    amp.connect(master)
    osc.start(when)
    osc.stop(when + 0.22)
  }

  const noiseHit = (when: number, duration: number, gain: number, cutoff: number) => {
    if (closed) return
    const source = ctx.createBufferSource()
    const filter = ctx.createBiquadFilter()
    const amp = ctx.createGain()
    source.buffer = noise
    filter.type = 'highpass'
    filter.frequency.value = cutoff
    amp.gain.setValueAtTime(gain, when)
    amp.gain.exponentialRampToValueAtTime(0.001, when + duration)
    source.connect(filter)
    filter.connect(amp)
    amp.connect(master)
    source.start(when)
    source.stop(when + duration)
  }

  const snare = (when: number) => {
    noiseHit(when, 0.13, 0.15, 1200)
    tone(185, when, 0.09, 'triangle', 0.055, 0.002, 0.04)
  }

  const schedule = () => {
    for (let bar = 0; bar < totalBars; bar++) {
      const at = startAt + bar * 4 * beat
      const root = song.roots[bar % song.roots.length]

      tone(midiToHz(root - 12), at, beat * 1.8, 'triangle', 0.085)
      tone(midiToHz(root - 12), at + beat * 2, beat * 1.6, 'triangle', 0.07)
      for (const interval of [0, 3, 7]) {
        tone(midiToHz(root + interval), at, beat * 3.5, 'triangle', 0.017, 0.03, 0.2)
      }

      const arp = [0, 7, 3, 12, 7, 3, 12, 7]
      for (let step = 0; step < 8; step++) {
        tone(
          midiToHz(root + 12 + arp[step]),
          at + (step * beat) / 2,
          beat * 0.52,
          'square',
          0.011,
          0.004,
          0.025,
        )
      }

      kick(at)
      kick(at + beat * 2)
      snare(at + beat)
      snare(at + beat * 3)
      for (let step = 0; step < 8; step++) {
        noiseHit(at + (step * beat) / 2, 0.032, 0.03, 6200)
      }
    }
  }

  return {
    clock() {
      if (!started || closed) return 0
      // Freeze the chart clock during a pause; resume adjusts the start wall.
      return Math.max(0, (paused ? pauseWall : performance.now()) - startWall)
    },
    start() {
      if (started || closed) return
      started = true
      startAt = ctx.currentTime + 0.12
      // Use a wall clock for gameplay so a suspended or unavailable audio
      // context can never freeze the chart. The synth is scheduled against
      // the same instant, so a running context stays aligned.
      startWall = performance.now() + 120
      void ctx.resume().catch(() => {})
      schedule()
    },
    pause() {
      if (!started || closed || paused) return
      paused = true
      pauseWall = performance.now()
      void ctx.suspend().catch(() => {})
    },
    resume() {
      if (!started || closed || !paused) return
      paused = false
      startWall += performance.now() - pauseWall
      void ctx.resume().catch(() => {})
    },
    close() {
      if (closed) return
      closed = true
      void ctx.close().catch(() => {})
    },
    blip(lane, ok) {
      if (closed) return
      const when = ctx.currentTime
      if (!ok) {
        tone(92, when, 0.09, 'sawtooth', 0.035, 0.002, 0.035)
        return
      }
      const frequency = [392, 330, 294, 262][lane] ?? 330
      tone(frequency, when, 0.07, 'triangle', 0.045, 0.004, 0.03)
      tone(frequency * 1.5, when, 0.05, 'sine', 0.018, 0.003, 0.02)
    },
    setMuted(next) {
      if (closed) return
      muted = next
      master.gain.cancelScheduledValues(ctx.currentTime)
      master.gain.setTargetAtTime(muted ? 0 : MASTER_GAIN, ctx.currentTime, 0.02)
    },
  }
}
