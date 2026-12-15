import type { LessonMeta } from '../data/course'
import { dayKey } from './format'
import type { Activity } from './storage'
import type { TestResult } from './types'

export const XP_PER_LEVEL = 300

export function totalXp(activity: Activity[]): number {
  return activity.reduce((sum, entry) => sum + entry.xp, 0)
}

export function levelInfo(xp: number) {
  const level = 1 + Math.floor(xp / XP_PER_LEVEL)
  const into = xp % XP_PER_LEVEL
  return {
    level,
    into,
    span: XP_PER_LEVEL,
    pct: (into / XP_PER_LEVEL) * 100,
  }
}

export function todayActivity(activity: Activity[]): Activity {
  const today = dayKey(Date.now())
  return activity.find((entry) => entry.day === today) ?? { day: today, xp: 0, minutes: 0 }
}

const DAY_MS = 86_400_000

/**
 * Consecutive days with a run. A day saved by a freeze counts as present, so
 * one missed day does not reset the chain. `frozen` is that saved day, if any.
 */
export function activityStreak(activity: Activity[], frozen: string | null = null): number {
  if (activity.length === 0) return 0
  const days = new Set(activity.map((entry) => entry.day))
  if (frozen) days.add(frozen)
  const cursor = new Date()
  if (!days.has(dayKey(cursor.getTime()))) {
    cursor.setDate(cursor.getDate() - 1)
    if (!days.has(dayKey(cursor.getTime()))) return 0
  }
  let streak = 0
  while (days.has(dayKey(cursor.getTime()))) {
    streak++
    cursor.setDate(cursor.getDate() - 1)
  }
  return streak
}

/**
 * Spend the freeze only when it is needed: the run lands today, yesterday is
 * empty, and the day before has a run. Once the saved chain reaches a week the
 * record clears, which makes the next freeze available.
 */
export function settleFreeze(
  activity: Activity[],
  frozen: string | null,
  now: number,
): string | null {
  if (frozen) return activityStreak(activity, frozen) >= 7 ? null : frozen
  const has = (time: number) => activity.some((entry) => entry.day === dayKey(time))
  return !has(now - DAY_MS) && has(now - 2 * DAY_MS) ? dayKey(now - DAY_MS) : null
}

/** The course pass: two stars unlock the next lesson. */
export const PASS_STARS = 2

/** True when a lesson's best run reaches the course pass. */
export function passedStars(stars: number | undefined): boolean {
  return (stars ?? 0) >= PASS_STARS
}

/** True when the stored best run for a lesson reaches the course pass. */
export function lessonPassed(
  store: { lessons: Record<string, { stars?: number } | undefined> },
  id: string,
): boolean {
  return passedStars(store.lessons[id]?.stars)
}

export function gradeLesson(result: TestResult, lesson: LessonMeta) {
  const fast = result.wpm >= lesson.targetWpm
  const clean = result.accuracy >= lesson.targetAccuracy
  const stars = fast && clean ? 3 : result.accuracy >= 95 && result.wpm >= lesson.targetWpm * 0.8 ? 2 : 1
  const xp = 20 + stars * 30 + Math.round(result.accuracy / 10) * 2
  return { stars, xp }
}

export function rankLabel(wpm: number): string {
  if (wpm >= 100) return 'untouchable'
  if (wpm >= 80) return 'blazing'
  if (wpm >= 60) return 'in flow'
  if (wpm >= 40) return 'finding rhythm'
  if (wpm >= 25) return 'warming up'
  return 'first steps'
}

export function comboLabel(combo: number): string {
  if (combo >= 100) return 'untouchable'
  if (combo >= 50) return 'on fire'
  if (combo >= 25) return 'locked in'
  if (combo >= 10) return 'warming up'
  return 'combo'
}
