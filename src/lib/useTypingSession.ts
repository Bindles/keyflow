import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { KeyboardEvent as ReactKeyboardEvent } from 'react'
import type { Snippet } from '../data/snippets'
import {
  backspace,
  canSkipIndent,
  createSession,
  endSession,
  skipIndent,
  stats,
  tick,
  typeChar,
  type Session,
} from './typing'

// Input contract: hardware keydown only. A pointer click just focuses the code
// surface; there is no hidden input or touch keyboard proxy. The coarse-pointer
// note in App explains the requirement without gating this handler.
export function useTypingSession(initial: Snippet, onDone?: (session: Session) => void) {
  const [session, setSession] = useState<Session>(() => createSession(initial))
  const [now, setNow] = useState(() => performance.now())
  const [focused, setFocused] = useState(true)
  const surfaceRef = useRef<HTMLDivElement>(null)
  const shiftSide = useRef<'left' | 'right' | null>(null)
  const doneRef = useRef<string | null>(null)
  const sessionRef = useRef(session)
  const onDoneRef = useRef(onDone)

  sessionRef.current = session
  onDoneRef.current = onDone

  const focusSurface = useCallback(() => {
    window.setTimeout(() => surfaceRef.current?.focus({ preventScroll: true }), 0)
  }, [])

  const start = useCallback(
    (snippet: Snippet) => {
      setSession(createSession(snippet))
      setNow(performance.now())
      focusSurface()
    },
    [focusSurface],
  )

  useEffect(() => {
    focusSurface()
  }, [focusSurface])

  useEffect(() => {
    if (session.phase !== 'running') return
    const limit = session.snippet.limitMs
    // 5 Hz is enough for live numbers; 10 Hz doubled render work for no visible gain.
    // The same tick ends a timed set, so a 60-second drill needs no second timer.
    const id: number = window.setInterval(() => {
      const time = performance.now()
      setNow(time)
      setSession((current) =>
        limit && current.startedAt !== null && time - current.startedAt >= limit
          ? endSession(current, time)
          : tick(current, time),
      )
    }, 200)
    return () => window.clearInterval(id)
  }, [session.phase, session.snippet.limitMs])

  useEffect(() => {
    if (session.phase !== 'done' || !session.result) return
    if (doneRef.current === session.result.id) return
    doneRef.current = session.result.id
    onDoneRef.current?.(session)
  }, [session])

  const handleKey = useCallback(
    (event: ReactKeyboardEvent<HTMLDivElement>) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return

      if (event.key === 'Shift') {
        shiftSide.current =
          event.code === 'ShiftLeft' ? 'left' : event.code === 'ShiftRight' ? 'right' : null
        return
      }
      if (event.key === 'Escape') {
        event.preventDefault()
        start(sessionRef.current.snippet)
        return
      }
      if (event.key === 'Tab') {
        if (event.shiftKey || !canSkipIndent(sessionRef.current)) return
        event.preventDefault()
        const time = performance.now()
        setNow(time)
        setSession((current) => skipIndent(current, time))
        return
      }

      const time = performance.now()
      if (event.key === 'Backspace') {
        event.preventDefault()
        setNow(time)
        setSession((current) => backspace(current, time))
        return
      }
      if (event.key === 'Enter' || event.key.length === 1) {
        event.preventDefault()
        setNow(time)
        // A released Shift key stays recorded, so only a held Shift counts.
        const shift = event.shiftKey ? shiftSide.current : null
        setSession((current) =>
          typeChar(current, event.key === 'Enter' ? '\n' : event.key, time, shift),
        )
      }
    },
    [start],
  )

  const live = useMemo(() => stats(session, now), [session, now])

  return {
    session,
    now,
    live,
    focused,
    setFocused,
    surfaceRef,
    start,
    handleKey,
  }
}
