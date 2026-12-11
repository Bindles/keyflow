import type { Lesson } from '../data/course'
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

export function activityStreak(activity: Activity[]): number {
  if (activity.length === 0) return 0
  const days = new Set(activity.map((entry) => entry.day))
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

export function gradeLesson(result: TestResult, lesson: Lesson) {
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
