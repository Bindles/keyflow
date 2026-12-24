import type { KeyDelta } from './typing'

export type Finger =
  | 'l-pinky'
  | 'l-ring'
  | 'l-middle'
  | 'l-index'
  | 'l-thumb'
  | 'r-thumb'
  | 'r-index'
  | 'r-middle'
  | 'r-ring'
  | 'r-pinky'

export const FINGER_INFO: Record<Finger, { name: string; short: string; hand: 'left' | 'right'; color: string }> = {
  'l-pinky': { name: 'left pinky', short: 'L5', hand: 'left', color: '#f9a8d4' },
  'l-ring': { name: 'left ring', short: 'L4', hand: 'left', color: '#fcd34d' },
  'l-middle': { name: 'left middle', short: 'L3', hand: 'left', color: '#86efac' },
  'l-index': { name: 'left index', short: 'L2', hand: 'left', color: '#7dd3fc' },
  'l-thumb': { name: 'left thumb', short: 'L1', hand: 'left', color: '#c4b5fd' },
  'r-thumb': { name: 'right thumb', short: 'R1', hand: 'right', color: '#c4b5fd' },
  'r-index': { name: 'right index', short: 'R2', hand: 'right', color: '#7dd3fc' },
  'r-middle': { name: 'right middle', short: 'R3', hand: 'right', color: '#86efac' },
  'r-ring': { name: 'right ring', short: 'R4', hand: 'right', color: '#fcd34d' },
  'r-pinky': { name: 'right pinky', short: 'R5', hand: 'right', color: '#f9a8d4' },
}

export const FINGER_ORDER: Finger[] = [
  'l-pinky',
  'l-ring',
  'l-middle',
  'l-index',
  'l-thumb',
  'r-thumb',
  'r-index',
  'r-middle',
  'r-ring',
  'r-pinky',
]

export interface KeyDef {
  label: string
  shift?: string
  finger: Finger
  wide?: number
  bump?: boolean
  muted?: boolean
}

export const KEY_ROWS: KeyDef[][] = [
  [
    { label: '`', shift: '~', finger: 'l-pinky' },
    { label: '1', shift: '!', finger: 'l-pinky' },
    { label: '2', shift: '@', finger: 'l-ring' },
    { label: '3', shift: '#', finger: 'l-middle' },
    { label: '4', shift: '$', finger: 'l-index' },
    { label: '5', shift: '%', finger: 'l-index' },
    { label: '6', shift: '^', finger: 'r-index' },
    { label: '7', shift: '&', finger: 'r-index' },
    { label: '8', shift: '*', finger: 'r-middle' },
    { label: '9', shift: '(', finger: 'r-ring' },
    { label: '0', shift: ')', finger: 'r-pinky' },
    { label: '-', shift: '_', finger: 'r-pinky' },
    { label: '=', shift: '+', finger: 'r-pinky' },
    { label: 'backspace', finger: 'r-pinky', wide: 2, muted: true },
  ],
  [
    { label: 'tab', finger: 'l-pinky', wide: 1.5, muted: true },
    { label: 'q', shift: 'Q', finger: 'l-pinky' },
    { label: 'w', shift: 'W', finger: 'l-ring' },
    { label: 'e', shift: 'E', finger: 'l-middle' },
    { label: 'r', shift: 'R', finger: 'l-index' },
    { label: 't', shift: 'T', finger: 'l-index' },
    { label: 'y', shift: 'Y', finger: 'r-index' },
    { label: 'u', shift: 'U', finger: 'r-index' },
    { label: 'i', shift: 'I', finger: 'r-middle' },
    { label: 'o', shift: 'O', finger: 'r-ring' },
    { label: 'p', shift: 'P', finger: 'r-pinky' },
    { label: '[', shift: '{', finger: 'r-pinky' },
    { label: ']', shift: '}', finger: 'r-pinky' },
    { label: '\\', shift: '|', finger: 'r-pinky', wide: 1.5 },
  ],
  [
    { label: 'caps', finger: 'l-pinky', wide: 1.8, muted: true },
    { label: 'a', shift: 'A', finger: 'l-pinky' },
    { label: 's', shift: 'S', finger: 'l-ring' },
    { label: 'd', shift: 'D', finger: 'l-middle' },
    { label: 'f', shift: 'F', finger: 'l-index', bump: true },
    { label: 'g', shift: 'G', finger: 'l-index' },
    { label: 'h', shift: 'H', finger: 'r-index' },
    { label: 'j', shift: 'J', finger: 'r-index', bump: true },
    { label: 'k', shift: 'K', finger: 'r-middle' },
    { label: 'l', shift: 'L', finger: 'r-ring' },
    { label: ';', shift: ':', finger: 'r-pinky' },
    { label: "'", shift: '"', finger: 'r-pinky' },
    { label: 'enter', finger: 'r-pinky', wide: 2.2, muted: true },
  ],
  [
    { label: 'shift', finger: 'l-pinky', wide: 2.4, muted: true },
    { label: 'z', shift: 'Z', finger: 'l-pinky' },
    { label: 'x', shift: 'X', finger: 'l-ring' },
    { label: 'c', shift: 'C', finger: 'l-middle' },
    { label: 'v', shift: 'V', finger: 'l-index' },
    { label: 'b', shift: 'B', finger: 'l-index' },
    { label: 'n', shift: 'N', finger: 'r-index' },
    { label: 'm', shift: 'M', finger: 'r-index' },
    { label: ',', shift: '<', finger: 'r-middle' },
    { label: '.', shift: '>', finger: 'r-ring' },
    { label: '/', shift: '?', finger: 'r-pinky' },
    { label: 'shift', finger: 'r-pinky', wide: 2.4, muted: true },
  ],
]

const CHAR_FINGER = new Map<string, Finger>()

for (const row of KEY_ROWS) {
  for (const key of row) {
    if (key.muted) continue
    CHAR_FINGER.set(key.label, key.finger)
    if (key.shift) CHAR_FINGER.set(key.shift, key.finger)
    const lower = key.label.toLowerCase()
    const upper = key.shift?.toLowerCase()
    if (lower !== key.label) CHAR_FINGER.set(lower, key.finger)
    if (upper && upper !== key.shift) CHAR_FINGER.set(upper, key.finger)
  }
}

const SHIFT_SIDE = new Map<string, 'left' | 'right'>()

for (const row of KEY_ROWS) {
  for (const key of row) {
    if (key.muted || !key.shift) continue
    SHIFT_SIDE.set(
      key.shift,
      FINGER_INFO[key.finger].hand === 'left' ? 'right' : 'left',
    )
  }
}

/** Which Shift key a shifted character should use, if any. */
export function shiftSideForChar(char: string | undefined): 'left' | 'right' | null {
  if (!char) return null
  return SHIFT_SIDE.get(char) ?? null
}

export function fingerForChar(char: string | undefined): Finger | null {
  if (!char) return null
  if (char === ' ') return 'l-thumb'
  if (char === '\n') return 'r-pinky'
  if (char === '\t') return 'l-pinky'
  if (char.length !== 1) return null
  return CHAR_FINGER.get(char) ?? CHAR_FINGER.get(char.toLowerCase()) ?? null
}

export function fingerForLabel(label: string | undefined): Finger | null {
  if (!label) return null
  if (label === 'space') return 'l-thumb'
  if (label === 'enter') return 'r-pinky'
  if (label === 'tab') return 'l-pinky'
  return fingerForChar(label)
}

export interface FingerStat {
  finger: Finger
  attempts: number
  misses: number
  accuracy: number
  latency: number
}

export function fingerSummary(keys: Record<string, KeyDelta>): FingerStat[] {
  const totals = new Map<Finger, { hits: number; misses: number; ms: number }>()
  for (const [label, delta] of Object.entries(keys)) {
    const finger = fingerForLabel(label)
    if (!finger) continue
    const entry = totals.get(finger) ?? { hits: 0, misses: 0, ms: 0 }
    entry.hits += delta.hits
    entry.misses += delta.misses
    entry.ms += delta.ms
    totals.set(finger, entry)
  }
  return FINGER_ORDER.map((finger) => {
    const entry = totals.get(finger) ?? { hits: 0, misses: 0, ms: 0 }
    const attempts = entry.hits + entry.misses
    return {
      finger,
      attempts,
      misses: entry.misses,
      accuracy: attempts > 0 ? (entry.hits / attempts) * 100 : 0,
      latency: entry.hits > 0 ? entry.ms / entry.hits : 0,
    }
  })
}

export function keyAccuracy(keys: Record<string, KeyDelta>): Map<string, number> {
  const map = new Map<string, number>()
  for (const [label, delta] of Object.entries(keys)) {
    const attempts = delta.hits + delta.misses
    if (attempts >= 3) map.set(label, (delta.hits / attempts) * 100)
  }
  return map
}

export interface KeyDelay {
  key: string
  hits: number
  latency: number
}

/** Slowest keys first, using the average delay stored for each hit. */
export function keyDelayList(
  keys: Record<string, KeyDelta>,
  minHits = 5,
  limit = 6,
): KeyDelay[] {
  return Object.entries(keys)
    .map(([key, delta]) => ({
      key,
      hits: delta.hits,
      latency: delta.hits > 0 ? delta.ms / delta.hits : 0,
    }))
    .filter((entry) => entry.hits >= minHits && entry.latency > 0)
    .sort((a, b) => b.latency - a.latency || b.hits - a.hits)
    .slice(0, limit)
}

export function displayKey(char: string | undefined): string {
  if (!char) return ''
  if (char === ' ') return 'space'
  if (char === '\n') return 'enter'
  if (char === '\t') return 'tab'
  return char
}
