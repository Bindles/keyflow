import { useEffect, useRef, useState } from 'react'
import {
  MAX_BACKUP_BYTES,
  applyBackup,
  downloadBackup,
  parseBackup,
  resetEverything,
} from '../lib/backup'
import type { Backup } from '../lib/backup'

/**
 * Backup and erase controls. Import is two steps: pick a valid file, then
 * confirm replacing everything. Reset is also two steps: ask, then erase.
 */
export function DataPanel({ onReset }: { onReset: () => void }) {
  const fileRef = useRef<HTMLInputElement | null>(null)
  const importRef = useRef<HTMLButtonElement | null>(null)
  const resetRef = useRef<HTMLButtonElement | null>(null)
  const cancelRef = useRef<HTMLButtonElement | null>(null)
  const wasConfirming = useRef(false)
  const wasPending = useRef(false)
  const [pending, setPending] = useState<Backup | null>(null)
  const [confirmReset, setConfirmReset] = useState(false)
  const [message, setMessage] = useState('')
  const [failed, setFailed] = useState(false)

  // Confirmation takes focus on its safe action; cancel returns it to the
  // trigger. Without this the trigger unmounts and focus falls back to body.
  useEffect(() => {
    if (confirmReset || pending) cancelRef.current?.focus()
    else if (wasConfirming.current) resetRef.current?.focus()
    else if (wasPending.current) importRef.current?.focus()
    wasConfirming.current = confirmReset
    wasPending.current = Boolean(pending)
  }, [confirmReset, pending])

  const report = (text: string, bad = false) => {
    setMessage(text)
    setFailed(bad)
  }

  const choose = async (file: File) => {
    if (file.size > MAX_BACKUP_BYTES) {
      setPending(null)
      report('That file is too large to be a Keyflow backup.', true)
      return
    }
    let raw: string
    try {
      raw = await file.text()
    } catch {
      setPending(null)
      report('That file could not be read.', true)
      return
    }
    const parsed = parseBackup(raw)
    // A slow read may finish after Reset was opened; keep one confirmation.
    setConfirmReset(false)
    if (!parsed.ok) {
      setPending(null)
      report(parsed.error, true)
      return
    }
    setPending(parsed)
    report('')
  }

  const exportBackup = () => {
    setPending(null)
    setConfirmReset(false)
    try {
      downloadBackup()
      report('Backup downloaded.')
    } catch {
      report('The download could not start.', true)
    }
  }

  const restore = () => {
    if (!pending) return
    if (!applyBackup(pending)) {
      report('Storage is blocked, so nothing was replaced.', true)
      return
    }
    report(`Restored ${pending.summary}.`)
    setPending(null)
  }

  const erase = () => {
    if (!resetEverything()) {
      report('Storage is blocked, so nothing was erased.', true)
      return
    }
    setConfirmReset(false)
    onReset()
  }

  return (
    <div className="card card-pad">
      <div className="chart-title">Your data</div>
      <div className="chart-sub">
        Export a JSON backup before switching browsers, or import one to restore all local
        data.
      </div>
      {confirmReset && (
        <p className="data-note" role="status">
          Resetting erases every run, lesson, plan, saved score, keystroke stat and Time
          saved setting. This cannot be undone.
        </p>
      )}
      <div className="data-actions">
        <button type="button" className="btn btn-small" onClick={exportBackup}>
          Export backup
        </button>
        <button
          ref={importRef}
          type="button"
          className="btn btn-small"
          onClick={() => {
            setConfirmReset(false)
            setPending(null)
            report('')
            fileRef.current?.click()
          }}
        >
          Import backup
        </button>
        {confirmReset ? (
          <>
            <button type="button" className="btn btn-small danger" onClick={erase}>
              Erase everything
            </button>
            <button
              ref={cancelRef}
              type="button"
              className="btn btn-small btn-ghost"
              onClick={() => setConfirmReset(false)}
            >
              Cancel
            </button>
          </>
        ) : (
          <button
            ref={resetRef}
            type="button"
            className="btn btn-small btn-ghost"
            onClick={() => {
              setPending(null)
              report('')
              setConfirmReset(true)
            }}
          >
            Reset all data
          </button>
        )}
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          aria-label="Choose a Keyflow backup to import"
          hidden
          onChange={(event) => {
            const file = event.currentTarget.files?.[0]
            event.currentTarget.value = ''
            if (file) void choose(file)
          }}
        />
      </div>
      {pending && (
        <div className="data-note">
          <span role="status">
            This backup{pending.date ? ` from ${pending.date}` : ''} has {pending.summary}.
            Restoring replaces everything in this browser.
          </span>
          <div className="data-actions">
            <button type="button" className="btn btn-small danger" onClick={restore}>
              Replace my data
            </button>
            <button
              ref={cancelRef}
              type="button"
              className="btn btn-small btn-ghost"
              onClick={() => setPending(null)}
            >
              Cancel
            </button>
          </div>
        </div>
      )}
      {message && (
        <p className={failed ? 'data-note data-bad' : 'data-note'} role="status">
          {message}
        </p>
      )}
    </div>
  )
}
