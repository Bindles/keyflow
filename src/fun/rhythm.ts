import { GOOD_MS, GREAT_MS, PERFECT_MS, STRAY_PENALTY, hitPoints, type Judgment } from './scoring'
import { LANE_INDEX, type Note } from './songs'

export interface RhythmStats {
  score: number
  combo: number
  maxCombo: number
  perfect: number
  great: number
  good: number
  miss: number
  stray: number
}

export interface LaneInput {
  lane: number
  judgment: Judgment | 'stray'
  judged: Uint8Array
  stats: RhythmStats
}

/**
 * The keydown adapter owns the phase guard, D/F/J/K mapping and lane judge, so
 * the component and the scripted jump checks take the same path. A hit returns
 * a fresh judged buffer; a stray leaves the old buffer untouched.
 */
export function judgeKeyInput(
  key: string,
  playing: boolean,
  notes: Note[],
  judged: Uint8Array,
  stats: RhythmStats,
  now: number,
): LaneInput | null {
  if (!playing) return null
  const lane = LANE_INDEX.get(key.toLowerCase())
  if (lane === undefined) return null

  let index = -1
  let distance = Infinity
  for (let i = 0; i < notes.length; i++) {
    if (judged[i] || notes[i].lane !== lane) continue
    const nextDistance = Math.abs(notes[i].time - now)
    if (nextDistance < distance) {
      distance = nextDistance
      index = i
    }
  }

  const next = { ...stats }
  if (index < 0 || distance > GOOD_MS) {
    next.score = Math.max(0, next.score - STRAY_PENALTY)
    next.combo = 0
    next.stray += 1
    return { lane, judgment: 'stray', judged, stats: next }
  }

  const judgment: Judgment =
    distance <= PERFECT_MS ? 'perfect' : distance <= GREAT_MS ? 'great' : 'good'
  const nextJudged = judged.slice()
  const combo = next.combo + 1
  nextJudged[index] = judgment === 'perfect' ? 1 : judgment === 'great' ? 2 : 3
  next[judgment] += 1
  next.combo = combo
  next.maxCombo = Math.max(next.maxCombo, combo)
  next.score += hitPoints(judgment, combo)

  return { lane, judgment, judged: nextJudged, stats: next }
}
