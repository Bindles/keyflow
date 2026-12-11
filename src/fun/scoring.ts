export type Judgment = 'perfect' | 'great' | 'good'

export interface ScoreStats {
  perfect: number
  great: number
  good: number
  stray: number
}

export const PERFECT_MS = 55
export const GREAT_MS = 105
export const GOOD_MS = 160
/** A wrong-lane key is expensive enough that mashing cannot farm a score. */
export const STRAY_PENALTY = 150

const POINTS: Record<Judgment, number> = { perfect: 300, great: 200, good: 100 }

export function hitPoints(judgment: Judgment, combo: number): number {
  const multiplier = 1 + Math.min(3, Math.floor(combo / 20)) * 0.25
  return Math.round(POINTS[judgment] * multiplier)
}

/** Shared accuracy for word and drill runs: correct keys over all attempts. */
export function accuracyPercent(correct: number, errors: number): number {
  const attempts = correct + errors
  return attempts > 0 ? (correct / attempts) * 100 : 0
}

/** Shared per-key score for Word Rush and Finger Flow. */
export function streakPoints(combo: number): number {
  return 10 + Math.floor(combo / 10) * 2
}

/**
 * Hits are weighted by timing quality and divided by every input attempt,
 * including stray keys. Wrong-lane mashing therefore cannot look clean.
 */
export function rhythmAccuracy(stats: ScoreStats, totalNotes: number): number {
  const attempts = Math.max(0, totalNotes) + Math.max(0, stats.stray)
  if (attempts <= 0) return 0
  const weighted = stats.perfect + stats.great * 0.7 + stats.good * 0.4
  return Math.min(100, Math.max(0, (weighted / attempts) * 100))
}

export function rhythmGrade(accuracy: number, miss: number, stray: number): string {
  if (accuracy >= 98 && miss === 0 && stray === 0) return 'S'
  if (accuracy >= 94) return 'A'
  if (accuracy >= 86) return 'B'
  if (accuracy >= 72) return 'C'
  return 'D'
}
