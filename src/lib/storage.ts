import { useSyncExternalStore } from 'react'
import { dayKey } from './format'
import { DEFAULT_LOCALE, resolveLocale, type Locale } from './i18n'
import { settleFreeze } from './progress'
import type { KeyDelta } from './typing'
import type { TestResult } from './types'

const KEY = 'keyflow.store.v1'
/**
 * Interface language lives outside the store: it must work before onboarding
 * (there is no profile yet) and it is a preference, not progress. Reset-all and
 * backups deliberately leave it alone.
 */
const LOCALE_KEY = 'keyflow.locale.v1'
/** Bump this and add a migration branch whenever the persisted shape changes. */
export const STORE_VERSION = 3
const LEGACY_VERSION = 1
const MAX_RESULTS = 250
const MAX_ACTIVITY = 180
const TEST_LANGS = new Set([
  'typescript',
  'python',
  'rust',
  'go',
  'javascript',
  'sql',
  'drill',
  'lesson',
  'baseline',
])
const UNSAFE_KEYS = new Set(['__proto__', 'prototype', 'constructor'])

export interface LessonProgress {
  stars: number
  bestWpm: number
  bestAccuracy: number
  attempts: number
  lastAt: number
}

export type Experience = 'new' | 'some' | 'fast'
export type FingerAnswer = 'few' | 'some' | 'ten'

export interface BaselineScore {
  wpm: number
  accuracy: number
  at: number
}

export interface Profile {
  experience: Experience
  fingers: FingerAnswer
  dailyGoal: number
  guide: boolean
  /** The first completed baseline test, kept alongside the plan. */
  baseline?: BaselineScore
}

export interface Activity {
  day: string
  xp: number
  minutes: number
}

export interface ArcadeBest {
  score: number
  accuracy: number
  maxCombo: number
  plays: number
  at: number
}

export interface Store {
  results: TestResult[]
  keys: Record<string, KeyDelta>
  lessons: Record<string, LessonProgress>
  profile: Profile | null
  activity: Activity[]
  arcade: Record<string, ArcadeBest>
  /** The day a streak freeze saved, if one is spent (v3). */
  freeze: string | null
}

export interface StorageStatus {
  readOnly: boolean
  version: number | null
}

export interface ParsedDocument extends StorageStatus {
  store: Store
}

export interface CommitResult extends StorageStatus {
  written: boolean
}

const EMPTY: Store = {
  results: [],
  keys: {},
  lessons: {},
  profile: null,
  activity: [],
  arcade: {},
  freeze: null,
}

type UnknownRecord = Record<string, unknown>

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function num(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

function text(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function parseResult(value: unknown): TestResult | null {
  if (!isRecord(value)) return null
  const id = text(value.id)
  const at = num(value.at)
  const lang = text(value.lang)
  if (!lang || !TEST_LANGS.has(lang)) return null
  const snippet = text(value.snippet)
  const wpm = num(value.wpm)
  const raw = num(value.raw)
  const accuracy = num(value.accuracy)
  const consistency = num(value.consistency)
  const seconds = num(value.seconds)
  const chars = num(value.chars)
  const errors = num(value.errors)
  if (
    !id ||
    id.length > 80 ||
    at === null ||
    at <= 0 ||
    !snippet ||
    snippet.length > 160 ||
    wpm === null ||
    raw === null ||
    accuracy === null ||
    consistency === null ||
    seconds === null ||
    chars === null ||
    errors === null
  ) {
    return null
  }

  const result: TestResult = {
    id,
    at,
    lang: lang as TestResult['lang'],
    snippet,
    wpm: Math.max(0, wpm),
    raw: Math.max(0, raw),
    accuracy: clamp(accuracy, 0, 100),
    consistency: clamp(consistency, 0, 100),
    seconds: Math.max(0, seconds),
    chars: Math.max(0, chars),
    errors: Math.max(0, errors),
    timeline: Array.isArray(value.timeline)
      ? value.timeline
          .slice(0, 600)
          .filter((entry): entry is number => typeof entry === 'number' && Number.isFinite(entry))
      : [],
  }

  const maxCombo = num(value.maxCombo)
  if (maxCombo !== null && maxCombo >= 0) result.maxCombo = maxCombo

  if (Array.isArray(value.focusStats)) {
    const focusStats = value.focusStats
      .slice(0, 64)
      .filter(isRecord)
      .map((entry) => {
        const key = text(entry.key)
        const hits = num(entry.hits)
        const misses = num(entry.misses)
        if (!key || key.length > 12 || hits === null || misses === null) return null
        return { key, hits: Math.max(0, hits), misses: Math.max(0, misses) }
      })
      .filter((entry): entry is { key: string; hits: number; misses: number } => entry !== null)
    if (focusStats.length > 0) result.focusStats = focusStats
  }

  return result
}

function parseBaseline(value: unknown): BaselineScore | null {
  if (!isRecord(value)) return null
  const wpm = num(value.wpm)
  const accuracy = num(value.accuracy)
  const at = num(value.at)
  if (wpm === null || accuracy === null || at === null || at <= 0) return null
  return {
    wpm: Math.max(0, wpm),
    accuracy: clamp(accuracy, 0, 100),
    at,
  }
}

function parseProfile(value: unknown): Profile | null {
  if (!isRecord(value)) return null
  const experience = value.experience
  const fingers = value.fingers
  const dailyGoal = num(value.dailyGoal)
  if (experience !== 'new' && experience !== 'some' && experience !== 'fast') return null
  if (fingers !== 'few' && fingers !== 'some' && fingers !== 'ten') return null
  if (dailyGoal === null || typeof value.guide !== 'boolean') return null
  const profile: Profile = {
    experience,
    fingers,
    dailyGoal: clamp(Math.round(dailyGoal), 5, 60),
    guide: value.guide,
  }
  const baseline = parseBaseline(value.baseline)
  if (baseline) profile.baseline = baseline
  return profile
}

function parseStoreData(value: unknown): Store {
  if (!isRecord(value)) return EMPTY
  const parsed = value

  const rawResults = Array.isArray(parsed.results) ? parsed.results : []
  const results = rawResults
    .slice(-MAX_RESULTS * 4)
    .map(parseResult)
    .filter((result): result is TestResult => result !== null)
    .slice(-MAX_RESULTS)

  const keys: Record<string, KeyDelta> = {}
  if (isRecord(parsed.keys)) {
    for (const [key, delta] of Object.entries(parsed.keys).slice(0, 128)) {
      if (UNSAFE_KEYS.has(key) || key.length === 0 || key.length > 12 || !isRecord(delta)) continue
      const hits = num(delta.hits)
      const misses = num(delta.misses)
      const ms = num(delta.ms)
      if (hits === null || misses === null || ms === null) continue
      keys[key] = {
        hits: Math.max(0, hits),
        misses: Math.max(0, misses),
        ms: Math.max(0, ms),
      }
    }
  }

  const lessons: Record<string, LessonProgress> = {}
  if (isRecord(parsed.lessons)) {
    for (const [id, entry] of Object.entries(parsed.lessons).slice(0, 200)) {
      if (UNSAFE_KEYS.has(id) || !id || id.length > 80 || !isRecord(entry)) continue
      const stars = num(entry.stars)
      const bestWpm = num(entry.bestWpm)
      const bestAccuracy = num(entry.bestAccuracy)
      const attempts = num(entry.attempts)
      const lastAt = num(entry.lastAt)
      if (
        stars === null ||
        bestWpm === null ||
        bestAccuracy === null ||
        attempts === null ||
        lastAt === null
      ) {
        continue
      }
      lessons[id] = {
        stars: clamp(Math.round(stars), 0, 3),
        bestWpm: Math.max(0, bestWpm),
        bestAccuracy: clamp(bestAccuracy, 0, 100),
        attempts: Math.max(0, Math.round(attempts)),
        lastAt,
      }
    }
  }

  const arcade: Record<string, ArcadeBest> = {}
  if (isRecord(parsed.arcade)) {
    for (const [id, entry] of Object.entries(parsed.arcade).slice(0, 64)) {
      if (UNSAFE_KEYS.has(id) || !id || id.length > 48 || !isRecord(entry)) continue
      const score = num(entry.score)
      const accuracy = num(entry.accuracy)
      const maxCombo = num(entry.maxCombo)
      const plays = num(entry.plays)
      const at = num(entry.at)
      if (score === null || accuracy === null || maxCombo === null || plays === null) continue
      arcade[id] = {
        score: Math.max(0, Math.round(score)),
        accuracy: clamp(accuracy, 0, 100),
        maxCombo: Math.max(0, Math.round(maxCombo)),
        plays: Math.max(0, Math.round(plays)),
        at: at ?? 0,
      }
    }
  }

  const activity: Activity[] = []
  if (Array.isArray(parsed.activity)) {
    for (const entry of parsed.activity.slice(-MAX_ACTIVITY * 2)) {
      if (!isRecord(entry)) continue
      const day = text(entry.day)
      const xp = num(entry.xp)
      const minutes = num(entry.minutes)
      if (!day || day.length > 10 || xp === null || minutes === null) continue
      activity.push({ day, xp: Math.max(0, xp), minutes: Math.max(0, minutes) })
    }
    activity.splice(0, Math.max(0, activity.length - MAX_ACTIVITY))
  }

  // v2 had no freeze field; a missing or malformed value is simply no freeze.
  const frozen = text(parsed.freeze)
  return {
    results,
    keys,
    lessons,
    profile: parseProfile(parsed.profile),
    activity,
    arcade,
    freeze: frozen && frozen.length <= 10 ? frozen : null,
  }
}

/**
 * The current document is `{ version, data }`. The old bare store has no
 * version and is treated as v1. A future version is parsed for safe display
 * but is never rewritten by this build.
 */
export function parseDocument(raw: string | null): ParsedDocument {
  if (!raw) return { store: EMPTY, readOnly: false, version: null }
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return { store: EMPTY, readOnly: false, version: null }
  }
  if (!isRecord(parsed)) return { store: EMPTY, readOnly: false, version: null }
  const version = num(parsed.version)
  if (version === null) {
    if ('version' in parsed) {
      return { store: parseStoreData(parsed.data ?? parsed), readOnly: true, version: null }
    }
    return { store: parseStoreData(parsed), readOnly: false, version: LEGACY_VERSION }
  }
  return {
    store: parseStoreData(parsed.data ?? parsed),
    // Every integer schema up to this build writes; anything newer is read-only.
    readOnly: !Number.isInteger(version) || version < LEGACY_VERSION || version > STORE_VERSION,
    version,
  }
}

export function canWriteStorage(document: StorageStatus): boolean {
  return !document.readOnly
}

export function encodeStore(store: Store): string {
  return JSON.stringify({ version: STORE_VERSION, data: store })
}

/** Pure write decision/envelope, so the read-only gate can be checked directly. */
export function commitDocument(
  next: Store,
  current: StorageStatus,
  write: (raw: string) => void,
): CommitResult {
  if (!canWriteStorage(current)) return { ...current, written: false }
  write(encodeStore(next))
  return { readOnly: false, version: STORE_VERSION, written: true }
}

function readRaw(): string | null {
  try {
    return localStorage.getItem(KEY)
  } catch {
    // Private modes and blocked storage should not stop the app from loading.
    return null
  }
}

const initialDocument = parseDocument(readRaw())
let state: Store = initialDocument.store
let status: StorageStatus = {
  readOnly: initialDocument.readOnly,
  version: initialDocument.version,
}
const listeners = new Set<() => void>()

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function snapshot(): Store {
  return state
}

function notify() {
  for (const listener of listeners) listener()
}

function readStoredLocale(): Locale {
  try {
    return resolveLocale(localStorage.getItem(LOCALE_KEY))
  } catch {
    return DEFAULT_LOCALE
  }
}

let locale: Locale = readStoredLocale()
const localeListeners = new Set<() => void>()

function notifyLocale() {
  for (const listener of localeListeners) listener()
}

export function getLocale(): Locale {
  return locale
}

export function setLocale(next: Locale): void {
  locale = resolveLocale(next)
  try {
    localStorage.setItem(LOCALE_KEY, locale)
  } catch {
    /* blocked storage: the choice still applies to this session */
  }
  notifyLocale()
}

export function subscribeLocale(listener: () => void): () => void {
  localeListeners.add(listener)
  return () => {
    localeListeners.delete(listener)
  }
}

function commit(next: Store) {
  if (!canWriteStorage(status)) return
  state = next
  try {
    const result = commitDocument(next, status, (raw) => localStorage.setItem(KEY, raw))
    if (result.written) status = { readOnly: result.readOnly, version: result.version }
  } catch {
    /* storage full or blocked: keep the session working */
  }
  notify()
}

// Another tab may have written. Adopt its state instead of overwriting it blind.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.key === LOCALE_KEY) {
      locale = resolveLocale(event.newValue)
      notifyLocale()
      return
    }
    if (event.key !== KEY) return
    const document = parseDocument(event.newValue)
    state = document.store
    status = { readOnly: document.readOnly, version: document.version }
    notify()
  })
}

function bumpActivity(activity: Activity[], minutes: number, xp: number): Activity[] {
  const today = dayKey(Date.now())
  if (!activity.some((entry) => entry.day === today)) {
    return [...activity, { day: today, xp, minutes }].slice(-MAX_ACTIVITY)
  }
  return activity.map((entry) =>
    entry.day === today
      ? { day: today, xp: entry.xp + xp, minutes: entry.minutes + minutes }
      : entry,
  )
}

function mergeKeys(
  base: Record<string, KeyDelta>,
  delta: Record<string, KeyDelta>,
): Record<string, KeyDelta> {
  const merged: Record<string, KeyDelta> = { ...base }
  for (const [char, next] of Object.entries(delta)) {
    const previous = merged[char] ?? { hits: 0, misses: 0, ms: 0 }
    merged[char] = {
      hits: previous.hits + next.hits,
      misses: previous.misses + next.misses,
      ms: previous.ms + next.ms,
    }
  }
  return merged
}

export function useStore(): Store {
  return useSyncExternalStore(subscribe, snapshot, snapshot)
}

function statusSnapshot(): StorageStatus {
  return status
}

/** Whether this build may write the stored document, and its schema version. */
export function useStorageStatus(): StorageStatus {
  return useSyncExternalStore(subscribe, statusSnapshot, statusSnapshot)
}

/** One run write path: result, key totals and today's minutes/XP land together. */
function recordRun(
  result: TestResult,
  keys: Record<string, KeyDelta>,
  xp: number,
  lessons?: Record<string, LessonProgress>,
) {
  const activity = bumpActivity(state.activity, Math.max(0, result.seconds / 60), xp)
  const next: Store = {
    ...state,
    results: [...state.results, result].slice(-MAX_RESULTS),
    keys: mergeKeys(state.keys, keys),
    activity,
    freeze: settleFreeze(activity, state.freeze, Date.now()),
  }
  if (lessons) next.lessons = lessons
  commit(next)
}

/** Record one completed test. It adds time and XP to today's activity. */
export function addResult(result: TestResult, keys: Record<string, KeyDelta>, xp = 0) {
  recordRun(result, keys, xp)
}

/** One baseline commit, with the same compact score used by the setup plan. */
export function saveBaseline(result: TestResult, keys: Record<string, KeyDelta>): BaselineScore {
  addResult(result, keys)
  return { wpm: result.wpm, accuracy: result.accuracy, at: result.at }
}

/**
 * One lesson completion is one commit: result, keys, stars, XP and minutes land
 * together, so there is one synchronous storage write and one notification.
 */
export function recordLessonRun(
  lessonId: string,
  result: TestResult,
  keys: Record<string, KeyDelta>,
  stars: number,
  xp: number,
) {
  const previous = state.lessons[lessonId]
  const lessons = {
    ...state.lessons,
    [lessonId]: {
      stars: Math.max(previous?.stars ?? 0, stars),
      bestWpm: Math.max(previous?.bestWpm ?? 0, result.wpm),
      bestAccuracy: Math.max(previous?.bestAccuracy ?? 0, result.accuracy),
      attempts: (previous?.attempts ?? 0) + 1,
      lastAt: Date.now(),
    },
  }
  recordRun(result, keys, xp, lessons)
}

export function setProfile(profile: Profile) {
  commit({ ...state, profile })
}

export function updateProfile(patch: Partial<Profile>) {
  if (!state.profile) return
  commit({ ...state, profile: { ...state.profile, ...patch } })
}

/** Clears run history and key stats. Course progress, XP and the profile stay. */
export function clearHistory() {
  commit({ ...state, results: [], keys: {} })
}

/** The live document, read once for a backup snapshot. */
export function currentStore(): Store {
  return state
}

/**
 * Replace the whole document in one write (import). Returns false when this
 * build may not write or storage refuses it, leaving the session untouched.
 */
export function replaceStore(next: Store): boolean {
  try {
    const result = commitDocument(next, status, (raw) => localStorage.setItem(KEY, raw))
    if (!result.written) return false
    state = next
    status = { readOnly: result.readOnly, version: result.version }
  } catch {
    return false
  }
  notify()
  return true
}

/**
 * Remove the stored document (reset all). Other keys are cleared by their own
 * modules; the caller must use `resetEverything` in backup.ts for the complete
 * erase. Returns false when storage refuses, leaving the session untouched.
 */
export function resetAll(): boolean {
  if (!canWriteStorage(status)) return false
  try {
    localStorage.removeItem(KEY)
  } catch {
    return false
  }
  state = EMPTY
  status = { readOnly: false, version: null }
  notify()
  return true
}

/** A run is only a new best when it beats a positive previous score. */
export function isArcadeBest(previous: ArcadeBest | undefined, score: number): boolean {
  return Number.isFinite(score) && score > (previous?.score ?? 0)
}

/** One arcade result is one commit; only a better score replaces the best. */
export function recordArcadeRun(
  game: string,
  score: number,
  accuracy: number,
  maxCombo: number,
): boolean {
  const id = game.slice(0, 48)
  const previous = state.arcade[id]
  const safeScore = Number.isFinite(score) ? Math.max(0, Math.round(score)) : 0
  const safeAccuracy = Number.isFinite(accuracy) ? clamp(accuracy, 0, 100) : 0
  const safeCombo = Number.isFinite(maxCombo) ? Math.max(0, Math.round(maxCombo)) : 0
  const next: ArcadeBest = {
    score: Math.max(previous?.score ?? 0, safeScore),
    accuracy: Math.max(previous?.accuracy ?? 0, safeAccuracy),
    maxCombo: Math.max(previous?.maxCombo ?? 0, safeCombo),
    plays: (previous?.plays ?? 0) + 1,
    at: Date.now(),
  }
  const improved = isArcadeBest(previous, safeScore)
  const writable = canWriteStorage(status)
  if (writable) commit({ ...state, arcade: { ...state.arcade, [id]: next } })
  return writable && improved
}
