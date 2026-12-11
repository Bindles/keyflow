import { clock, formatAccuracy, num } from './format'
import type { TestResult } from './types'

export function resultMetrics(result: TestResult) {
  return [
    { label: 'accuracy', value: formatAccuracy(result.accuracy) },
    { label: 'raw speed', value: String(Math.round(result.raw)) },
    { label: 'consistency', value: `${Math.round(result.consistency)}%` },
    { label: 'time', value: clock(result.seconds) },
    { label: 'characters', value: num(result.chars) },
    { label: 'errors', value: num(result.errors) },
  ]
}

/** A completed run always has at least one point, even if it ended sub-second. */
export function resultTimeline(result: TestResult) {
  const values = result.timeline.length > 0 ? result.timeline : [Math.round(result.wpm)]
  return values.map((value, index) => ({
    label: `${index + 1}s`,
    value: Math.round(value),
  }))
}
