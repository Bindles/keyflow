import type { Snippet } from '../data/snippets'
import type { TestResult } from './types'
import { shiftSideForChar } from './fingers'

export interface KeyDelta {
  hits: number
  misses: number
  ms: number
}

export type Phase = 'ready' | 'running' | 'done'

export interface Session {
  snippet: Snippet
  statuses: Uint8Array
  pos: number
  startedAt: number | null
  endedAt: number | null
  phase: Phase
  correctKeys: number
  wrongKeys: number
  backspaces: number
  combo: number
  maxCombo: number
  keys: Record<string, KeyDelta>
  timeline: number[]
  lastKeyAt: number | null
  result: TestResult | null
}

const LATENCY_CAP = 1500

export function createSession(snippet: Snippet): Session {
  return {
    snippet,
    statuses: new Uint8Array(snippet.code.length),
    pos: 0,
    startedAt: null,
    endedAt: null,
    phase: 'ready',
    correctKeys: 0,
    wrongKeys: 0,
    backspaces: 0,
    combo: 0,
    maxCombo: 0,
    keys: {},
    timeline: [],
    lastKeyAt: null,
    result: null,
  }
}

export function correctCount(session: Session): number {
  let count = 0
  const statuses = session.statuses
  for (let i = 0; i < statuses.length; i++) {
    if (statuses[i] === 1) count++
  }
  return count
}

export function elapsedMs(session: Session, now: number): number {
  if (session.startedAt === null) return 0
  return Math.max(0, (session.endedAt ?? now) - session.startedAt)
}

export function stats(session: Session, now: number) {
  const minutes = elapsedMs(session, now) / 60000
  const typed = session.correctKeys + session.wrongKeys
  return {
    wpm: minutes > 0 ? correctCount(session) / 5 / minutes : 0,
    raw: minutes > 0 ? typed / 5 / minutes : 0,
    accuracy: typed > 0 ? (session.correctKeys / typed) * 100 : 100,
    seconds: elapsedMs(session, now) / 1000,
  }
}

function keyLabel(char: string): string {
  if (char === ' ') return 'space'
  if (char === '\n') return 'enter'
  if (char === '\t') return 'tab'
  return char
}

/**
 * Apply one key. A strict snippet also checks the Shift side and holds the
 * cursor on a miss; every other run advances on a wrong key.
 */
export function typeChar(
  session: Session,
  char: string,
  now: number,
  shift: 'left' | 'right' | null = null,
): Session {
  if (session.phase === 'done') return session
  const code = session.snippet.code
  const target = code[session.pos]
  if (target === undefined) return session

  const latency =
    session.lastKeyAt === null ? 0 : Math.min(LATENCY_CAP, now - session.lastKeyAt)
  const statuses = session.statuses.slice()
  const label = keyLabel(target)
  const delta = { ...(session.keys[label] ?? { hits: 0, misses: 0, ms: 0 }) }
  const need = session.snippet.strict ? shiftSideForChar(target) : null
  const hit = char === target && (!need || shift === need)
  const hold = session.snippet.strict === true && !hit

  statuses[session.pos] = hit ? 1 : 2
  if (hit) {
    delta.hits += 1
    if (latency > 0) delta.ms += latency
  } else {
    delta.misses += 1
  }

  const combo = hit ? session.combo + 1 : 0
  const next: Session = {
    ...session,
    statuses,
    pos: hold ? session.pos : session.pos + 1,
    startedAt: session.startedAt ?? now,
    lastKeyAt: now,
    correctKeys: session.correctKeys + (hit ? 1 : 0),
    wrongKeys: session.wrongKeys + (hit ? 0 : 1),
    combo,
    maxCombo: Math.max(session.maxCombo, combo),
    keys: { ...session.keys, [label]: delta },
    phase: 'running',
  }

  return next.pos >= code.length ? endSession(next, now) : next
}

export function canSkipIndent(session: Session): boolean {
  if (session.phase === 'done') return false
  const code = session.snippet.code
  if (code[session.pos] !== ' ') return false
  let index = session.pos - 1
  while (index >= 0 && code[index] === ' ') index--
  return index < 0 || code[index] === '\n'
}

export function skipIndent(session: Session, now: number): Session {
  if (session.phase === 'done') return session
  const code = session.snippet.code
  if (code[session.pos] !== ' ') return session

  const statuses = session.statuses.slice()
  let pos = session.pos
  let hits = 0
  while (pos < code.length && code[pos] === ' ') {
    statuses[pos] = 1
    pos++
    hits++
  }

  const delta = { ...(session.keys.space ?? { hits: 0, misses: 0, ms: 0 }) }
  delta.hits += hits

  const combo = session.combo + hits
  const next: Session = {
    ...session,
    statuses,
    pos,
    startedAt: session.startedAt ?? now,
    lastKeyAt: now,
    correctKeys: session.correctKeys + hits,
    combo,
    maxCombo: Math.max(session.maxCombo, combo),
    keys: { ...session.keys, space: delta },
    phase: 'running',
  }

  return pos >= code.length ? endSession(next, now) : next
}

export function backspace(session: Session, now: number): Session {
  if (session.phase !== 'running' || session.pos === 0) return session
  const statuses = session.statuses.slice()
  statuses[session.pos - 1] = 0
  return {
    ...session,
    statuses,
    pos: session.pos - 1,
    backspaces: session.backspaces + 1,
    combo: 0,
    lastKeyAt: now,
  }
}

export function tick(session: Session, now: number): Session {
  if (session.phase !== 'running' || session.startedAt === null) return session
  const seconds = Math.floor((now - session.startedAt) / 1000)
  if (seconds <= session.timeline.length) return session
  const { wpm } = stats(session, now)
  const timeline = [...session.timeline]
  while (timeline.length < seconds) timeline.push(Math.round(wpm))
  return { ...session, timeline }
}

export function consistency(timeline: number[]): number {
  const values = timeline.filter((v) => v > 0)
  if (values.length < 2) return 100
  const mean = values.reduce((a, b) => a + b, 0) / values.length
  if (mean <= 0) return 0
  const variance = values.reduce((a, b) => a + (b - mean) ** 2, 0) / values.length
  return Math.max(0, Math.min(100, (1 - Math.sqrt(variance) / mean) * 100))
}

/**
 * End a run, whether the text ran out or a timed set hit its limit. `chars` is
 * what the run reached, so a timed stop does not claim the whole text.
 */
export function endSession(session: Session, now: number): Session {
  if (session.phase === 'done' || session.startedAt === null) return session
  const reached = session.pos
  const ms = Math.max(300, now - session.startedAt)
  const seconds = ms / 1000
  const typed = session.correctKeys + session.wrongKeys
  const timeline = [...session.timeline]
  const last = Math.round(correctCount(session) / 5 / (seconds / 60))
  if (timeline.length === 0 || timeline[timeline.length - 1] !== last) timeline.push(last)

  const result: TestResult = {
    id: `${now.toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    at: Date.now(),
    lang: session.snippet.lang,
    snippet: session.snippet.title,
    wpm: correctCount(session) / 5 / (seconds / 60),
    raw: typed / 5 / (seconds / 60),
    accuracy: typed > 0 ? (session.correctKeys / typed) * 100 : 100,
    consistency: consistency(timeline),
    seconds,
    chars: reached,
    errors: session.wrongKeys,
    maxCombo: session.maxCombo,
    timeline,
    focusStats: session.snippet.focus?.map((key) => ({
      key,
      hits: session.keys[key]?.hits ?? 0,
      misses: session.keys[key]?.misses ?? 0,
    })),
  }

  return {
    ...session,
    pos: session.snippet.code.length,
    phase: 'done',
    endedAt: now,
    timeline,
    result,
  }
}
