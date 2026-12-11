import { dayKey } from './format'
import {
  clearAssumptions,
  loadAssumptions,
  parseAssumptions,
  saveAssumptions,
} from './impact'
import type { Assumptions } from './impact'
import {
  STORE_VERSION,
  canWriteStorage,
  currentStore,
  parseDocument,
  replaceStore,
  resetAll,
} from './storage'
import type { Store } from './storage'

/** A real store is far smaller; anything bigger is not our file. */
export const MAX_BACKUP_BYTES = 4 * 1024 * 1024
const FORMAT = 'keyflow.backup'
const FORMAT_VERSION = 1
const STORE_KEYS = ['results', 'keys', 'lessons', 'profile', 'activity', 'arcade']

export interface Backup {
  store: Store
  impact: Assumptions | null
  summary: string
  date: string
}

export type BackupResult = (Backup & { ok: true }) | { ok: false; error: string }

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** True when normalising the store dropped or rejected part of the file. */
function damaged(data: Record<string, unknown>, store: Store): boolean {
  const list = (value: unknown) =>
    value === undefined ? 0 : Array.isArray(value) ? value.length : -1
  const map = (value: unknown) =>
    value === undefined ? 0 : isRecord(value) ? Object.keys(value).length : -1
  const profile = data.profile
  return (
    list(data.results) !== store.results.length ||
    list(data.activity) !== store.activity.length ||
    map(data.keys) !== Object.keys(store.keys).length ||
    map(data.lessons) !== Object.keys(store.lessons).length ||
    map(data.arcade) !== Object.keys(store.arcade).length ||
    (profile !== undefined && profile !== null && (!isRecord(profile) || store.profile === null)) ||
    (isRecord(profile) && profile.baseline != null && !store.profile?.baseline)
  )
}

function describe(store: Store, impact: Assumptions | null): string {
  const parts = [`${store.results.length} ${store.results.length === 1 ? 'run' : 'runs'}`]
  const lessons = Object.keys(store.lessons).length
  if (lessons > 0) parts.push(`${lessons} ${lessons === 1 ? 'lesson' : 'lessons'}`)
  if (store.profile) parts.push('a plan')
  if (Object.keys(store.keys).length > 0) parts.push('keystroke data')
  if (store.activity.length > 0) parts.push('activity history')
  if (Object.keys(store.arcade).length > 0) parts.push('arcade bests')
  if (impact) parts.push('Time saved settings')
  const last = parts.pop() ?? ''
  return parts.length > 0 ? `${parts.join(', ')} and ${last}` : last
}

export function encodeBackup(store: Store, impact: Assumptions | null, at = Date.now()): string {
  return JSON.stringify({
    format: FORMAT,
    version: FORMAT_VERSION,
    exportedAt: at,
    store: { version: STORE_VERSION, data: store },
    impact,
  })
}

/**
 * Import is strict on purpose: a foreign or damaged file must be rejected
 * before anything in this browser is replaced. The store itself still goes
 * through `parseDocument`, so legacy documents migrate and future ones are
 * refused instead of being silently dropped.
 */
export function parseBackup(raw: string): BackupResult {
  if (raw.length > MAX_BACKUP_BYTES) {
    return { ok: false, error: 'That file is too large to be a Keyflow backup.' }
  }
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return { ok: false, error: 'That file is not valid JSON.' }
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    return { ok: false, error: 'That file is not a Keyflow backup.' }
  }
  const file = parsed as Record<string, unknown>
  if (file.format !== FORMAT) {
    return { ok: false, error: 'That file is not a Keyflow backup.' }
  }
  if (file.version !== FORMAT_VERSION) {
    return { ok: false, error: 'That backup was made by a different Keyflow version.' }
  }
  const store = file.store
  if (typeof store !== 'object' || store === null || Array.isArray(store)) {
    return { ok: false, error: 'That backup has no readable data.' }
  }
  const payload = store as Record<string, unknown>
  const data = payload.version === undefined ? payload : payload.data
  if (
    typeof data !== 'object' ||
    data === null ||
    Array.isArray(data) ||
    !STORE_KEYS.some((key) => key in data)
  ) {
    return { ok: false, error: 'That backup has no Keyflow data.' }
  }
  const document = parseDocument(JSON.stringify(store))
  if (!canWriteStorage(document)) {
    return { ok: false, error: 'That backup was saved by a newer Keyflow.' }
  }
  if (damaged(data as Record<string, unknown>, document.store)) {
    return { ok: false, error: 'That backup has records this build cannot read.' }
  }
  let impact: Assumptions | null = null
  if (file.impact !== null) {
    impact = parseAssumptions(file.impact)
    if (!impact) {
      return { ok: false, error: 'That backup has malformed Time saved settings.' }
    }
  }
  const at = file.exportedAt
  return {
    ok: true,
    store: document.store,
    impact,
    summary: describe(document.store, impact),
    date:
      typeof at === 'number' && Number.isFinite(at) && at > 0
        ? new Date(at).toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
          })
        : '',
  }
}

/** Write the exported file with a normal browser download; no network. */
export function downloadBackup() {
  const url = URL.createObjectURL(
    new Blob([encodeBackup(currentStore(), loadAssumptions())], { type: 'application/json' }),
  )
  const link = document.createElement('a')
  link.href = url
  link.download = `keyflow-backup-${dayKey(Date.now())}.json`
  document.body.append(link)
  link.click()
  link.remove()
  // Give the download a tick to start before the blob URL is released.
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** Replace the store and assumptions as one user-confirmed import. */
export function applyBackup(backup: Backup): boolean {
  if (!replaceStore(backup.store)) return false
  if (backup.impact) saveAssumptions(backup.impact)
  else clearAssumptions()
  return true
}

/** Erase both local keys; the store key is the write gate for the other. */
export function resetEverything(): boolean {
  if (!resetAll()) return false
  clearAssumptions()
  return true
}
