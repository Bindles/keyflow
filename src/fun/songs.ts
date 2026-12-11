import type { Finger } from '../lib/fingers'

export interface LaneDef {
  key: string
  arrow: string
  finger: Finger
}

/**
 * Four lanes, four fingers. The fingers never leave the home row while the
 * chart asks for them, so the game trains real touch-typing movement.
 */
export const LANES: LaneDef[] = [
  { key: 'd', arrow: '←', finger: 'l-middle' },
  { key: 'f', arrow: '↓', finger: 'l-index' },
  { key: 'j', arrow: '↑', finger: 'r-index' },
  { key: 'k', arrow: '→', finger: 'r-middle' },
]

export const LANE_INDEX = new Map(LANES.map((lane, index) => [lane.key, index]))

export interface Song {
  id: string
  title: string
  subtitle: string
  blurb: string
  bpm: number
  difficulty: 'Easy' | 'Medium' | 'Hard'
  accent: string
  /** Four lanes as digits 0-3, eight eighth-notes per bar. */
  bars: string[]
  repeats: number
  /** MIDI roots for the original synth arrangement, cycled per bar. */
  roots: number[]
}

export const SONGS: Song[] = [
  {
    id: 'dance-dance',
    title: 'Dance, Dance',
    subtitle: 'Original synth chart · no recording or lyrics',
    blurb: 'A bright synth-pop pulse with a few two-finger jumps. Big ending, no dance floor required.',
    bpm: 132,
    difficulty: 'Medium',
    accent: '#f9a8d4',
    bars: [
      '0...2...',
      '0.1.2.3.',
      '1...3...',
      '1.0.2.3.',
      '0...2...',
      '3.2.1.0.',
      '0.1.2.3.',
      '3..A..1.',
    ],
    repeats: 4,
    roots: [40, 43, 38, 45],
  },
  {
    id: 'home-row-nights',
    title: 'Home Row Nights',
    subtitle: 'Original synth chart · slow and steady',
    blurb: 'A patient groove for new fingers. Stay anchored on F and J and let the arrows come to you.',
    bpm: 100,
    difficulty: 'Easy',
    accent: '#7dd3fc',
    bars: [
      '0...1...',
      '2...3...',
      '1.0.2.3.',
      '0...2...',
    ],
    repeats: 4,
    roots: [36, 41, 43, 38],
  },
  {
    id: 'code-sprint',
    title: 'Code Sprint',
    subtitle: 'Original synth chart · fast lane changes',
    blurb: 'Dense movement, quick lane swaps and two-finger jumps. Warm up first; this one bites back.',
    bpm: 152,
    difficulty: 'Hard',
    accent: '#86efac',
    bars: [
      '0.1.2.3.',
      '3.2.1.0.',
      '0.2.1.3.',
      '1.3.B.2.',
      '3.1.2.0.',
      '0.1.3.2.',
      '2.0.C.1.',
      '1.2.0.3.',
    ],
    repeats: 4,
    roots: [40, 43, 45, 38],
  },
  {
    id: 'floor-static',
    title: 'Floor Static',
    subtitle: 'Original synth chart · dance-punk pulse',
    blurb:
      'Eighth-note runs, a bright lead and two jumps. Dance-punk tempo; the crowd is the metronome.',
    bpm: 138,
    difficulty: 'Hard',
    accent: '#fdba74',
    bars: [
      '0.1.2.3.',
      '3.2.1.0.',
      '0.1.2.3.',
      '1.0.A.3.',
      '2.3.1.0.',
      '0.2.1.3.',
      '3.B.0.C.',
      '0.3.2.1.',
    ],
    repeats: 4,
    roots: [45, 41, 43, 38],
  },
]

export interface Note {
  lane: number
  time: number
}

export interface Chart {
  notes: Note[]
  first: number
  end: number
}

const INTRO_BEATS = 8
const OUTRO_MS = 2200

const PATTERN_LANES: Record<string, readonly number[]> = {
  '0': [0],
  '1': [1],
  '2': [2],
  '3': [3],
  A: [0, 1],
  B: [2, 3],
  C: [1, 2],
  D: [0, 3],
}

/** Turn the compact bar notation into absolute milliseconds. */
export function buildChart(song: Song): Chart {
  const beatMs = 60000 / song.bpm
  const notes: Note[] = []
  const startBeat = INTRO_BEATS
  for (let repeat = 0; repeat < song.repeats; repeat++) {
    for (let bar = 0; bar < song.bars.length; bar++) {
      const pattern = song.bars[bar]
      for (let step = 0; step < pattern.length; step++) {
        const lanes = PATTERN_LANES[pattern[step]]
        if (!lanes) continue
        const time = (startBeat + ((repeat * song.bars.length + bar) * 4 + step / 2)) * beatMs
        // A letter is a two-note jump: both named fingers land together.
        for (const lane of lanes) notes.push({ lane, time })
      }
    }
  }
  notes.sort((a, b) => a.time - b.time)
  const first = notes[0]?.time ?? 0
  const last = notes[notes.length - 1]?.time ?? 0
  return {
    notes,
    first,
    end: last + OUTRO_MS,
  }
}

export function songBestKey(song: Song): string {
  return `rhythm:${song.id}`
}
