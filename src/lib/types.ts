export type Lang =
  | 'typescript'
  | 'python'
  | 'rust'
  | 'go'
  | 'javascript'
  | 'sql'
  | 'drill'
  | 'lesson'
  | 'baseline'

export type View = 'course' | 'fun' | 'type' | 'progress' | 'impact'

export interface TestResult {
  id: string
  at: number
  lang: Lang
  snippet: string
  wpm: number
  raw: number
  accuracy: number
  consistency: number
  seconds: number
  chars: number
  errors: number
  maxCombo?: number
  timeline: number[]
  focusStats?: { key: string; hits: number; misses: number }[]
}
