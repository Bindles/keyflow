const CHARS_PER_WORD = 5

export const ASSUMPTIONS = {
  hoursPerDay: 4,
  typingShare: 0.3,
  daysPerYear: 230,
}

export interface Assumptions {
  hours: number
  share: number
  targetDelta: number
}

const ASSUMPTIONS_KEY = 'keyflow.impact.v1'

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

/** Validate any saved/imported assumptions object, clamping it to the sliders. */
export function parseAssumptions(value: unknown): Assumptions | null {
  if (typeof value !== 'object' || value === null) return null
  const parsed = value as Partial<Assumptions>
  if (
    !Number.isFinite(parsed.hours) ||
    !Number.isFinite(parsed.share) ||
    !Number.isFinite(parsed.targetDelta)
  ) {
    return null
  }
  return {
    hours: clamp(parsed.hours as number, 0.5, 10),
    share: clamp(parsed.share as number, 0.05, 0.8),
    targetDelta: clamp(parsed.targetDelta as number, 5, 90),
  }
}

export function loadAssumptions(): Assumptions | null {
  try {
    const raw = localStorage.getItem(ASSUMPTIONS_KEY)
    return raw ? parseAssumptions(JSON.parse(raw)) : null
  } catch {
    return null
  }
}

export function saveAssumptions(assumptions: Assumptions) {
  try {
    localStorage.setItem(ASSUMPTIONS_KEY, JSON.stringify(assumptions))
  } catch {
    /* settings are a convenience, not a requirement */
  }
}

export function clearAssumptions() {
  try {
    localStorage.removeItem(ASSUMPTIONS_KEY)
  } catch {
    /* settings are a convenience, not a requirement */
  }
}

export interface ImpactInput {
  hoursPerDay: number
  typingShare: number
  wpm: number
  accuracy: number
  targetWpm: number
  daysPerYear: number
}

export interface ImpactOutput {
  typingMinutes: number
  minutesAfter: number
  savedMinutesPerDay: number
  savedHoursPerYear: number
  savedDaysPerYear: number
  annualTypingHours: number
  gainPercent: number
  keystrokesPerDay: number
}

export function calculateImpact(input: ImpactInput): ImpactOutput {
  const accuracy = Math.min(1, Math.max(0.3, input.accuracy / 100))
  const typingMinutes = Math.max(0, input.hoursPerDay * 60 * input.typingShare)
  const cpmNow = Math.max(1, input.wpm * CHARS_PER_WORD * accuracy)
  const cpmTarget = Math.max(1, input.targetWpm * CHARS_PER_WORD * accuracy)
  const keystrokesPerDay = typingMinutes * cpmNow
  const minutesAfter = keystrokesPerDay / cpmTarget
  const savedMinutesPerDay = Math.max(0, typingMinutes - minutesAfter)

  return {
    typingMinutes,
    minutesAfter,
    savedMinutesPerDay,
    savedHoursPerYear: (savedMinutesPerDay / 60) * input.daysPerYear,
    savedDaysPerYear: ((savedMinutesPerDay / 60) * input.daysPerYear) / 8,
    annualTypingHours: (typingMinutes / 60) * input.daysPerYear,
    gainPercent:
      typingMinutes > 0 ? ((typingMinutes - minutesAfter) / typingMinutes) * 100 : 0,
    keystrokesPerDay,
  }
}

export function projection(
  input: ImpactInput,
  end = 160,
  step = 5,
): { label: string; value: number }[] {
  const start = Math.max(20, Math.round(input.wpm))
  const points: { label: string; value: number }[] = []
  for (let wpm = start; wpm <= end; wpm += step) {
    points.push({
      label: String(wpm),
      value: calculateImpact({ ...input, targetWpm: wpm }).savedHoursPerYear,
    })
  }
  return points
}
