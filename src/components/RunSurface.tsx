import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties, KeyboardEvent as ReactKeyboardEvent, ReactNode, RefObject } from 'react'
import type { Snippet } from '../data/snippets'
import type { MessageKey } from '../lib/i18n'
import { useLocale } from '../lib/useLocale'
import { clock } from '../lib/format'
import { comboLabel } from '../lib/progress'
import { resultMetrics, resultTimeline } from '../lib/results'
import type { Session } from '../lib/typing'
import type { TestResult } from '../lib/types'
import { useTypingSession } from '../lib/useTypingSession'
import { TrendChart } from './Charts'
import { KeyboardGuide } from './KeyboardGuide'
import { CHUNK_SIZE, CharChunk } from './CodeText'

export function CodeSurface({
  session,
  surfaceRef,
  onKeyDown,
  onFocus,
  onBlur,
  badge,
  label = 'Typing test. Type the text shown. Press Escape to restart.',
}: {
  session: Session
  surfaceRef: RefObject<HTMLDivElement | null>
  onKeyDown: (event: ReactKeyboardEvent<HTMLDivElement>) => void
  onFocus: () => void
  onBlur: () => void
  badge?: ReactNode
  label?: string
}) {
  const chunks = useMemo(() => {
    const code = session.snippet.code
    const list: { start: number; text: string }[] = []
    for (let i = 0; i < code.length; i += CHUNK_SIZE) {
      list.push({ start: i, text: code.slice(i, i + CHUNK_SIZE) })
    }
    return list
  }, [session.snippet])

  const total = session.snippet.code.length
  const progress = total > 0 ? session.pos / total : 0

  return (
    <div
      className="code-card"
      ref={surfaceRef}
      tabIndex={0}
      role="group"
      aria-label={label}
      onKeyDown={onKeyDown}
      onFocus={onFocus}
      onBlur={onBlur}
    >
      <div className="code-meta">
        <span className="code-title">{session.snippet.title}</span>
        <span className="code-meta-right">{badge}</span>
      </div>
      <div className="code-text">
        {chunks.map((chunk, index) => {
          const sig = String.fromCharCode(
            ...session.statuses.subarray(chunk.start, chunk.start + chunk.text.length),
          )
          let caret = -1
          if (session.pos >= chunk.start && session.pos < chunk.start + chunk.text.length) {
            caret = session.pos - chunk.start
          }
          if (session.pos === total && chunk.start + chunk.text.length === total) {
            caret = chunk.text.length
          }
          return <CharChunk key={index} text={chunk.text} sig={sig} caret={caret} />
        })}
      </div>
      <div className="progress" aria-hidden="true">
        <i style={{ transform: `scaleX(${progress})` }} />
      </div>
    </div>
  )
}

export function TypingRunner({
  snippet,
  runId,
  onDone,
  guideDefault,
  mode,
  before,
  badge,
  label,
  after,
  renderResult,
}: {
  snippet: Snippet
  runId: number
  onDone: (session: Session) => void
  guideDefault: boolean
  mode: 'test' | 'lesson'
  before?: ReactNode
  badge: ReactNode
  label?: string
  after?: ReactNode
  renderResult?: (session: Session) => ReactNode
}) {
  const { t } = useLocale()
  const { session, live, focused, setFocused, surfaceRef, start, handleKey } =
    useTypingSession(snippet, onDone)
  const [guide, setGuide] = useState(guideDefault)
  const previousRun = useRef(runId)

  useLayoutEffect(() => {
    if (previousRun.current === runId) return
    previousRun.current = runId
    start(snippet)
  }, [runId, snippet, start])

  if (session.result && renderResult) return <>{renderResult(session)}</>

  const combo = session.combo
  const targets = snippet.rematch ? Object.entries(snippet.rematch) : []
  const cleared =
    targets.length > 0 &&
    targets.every(([key, need]) => (session.keys[key]?.hits ?? 0) >= need)
  const lesson = mode === 'lesson'
  const hint = lesson ? (
    <>
      <kbd>esc</kbd> {t('run.hintRestarts')} · <kbd>tab</kbd> {t('run.hintTabSkips')}
    </>
  ) : focused ? (
    <>
      <kbd>tab</kbd> {t('run.hintTabJumps')}
    </>
  ) : (
    t('run.clickCode')
  )

  return (
    <>
      {before}
      <div className={lesson ? 'live lesson-live' : 'live'}>
        <div className="live-item">
          <span className="live-value">{Math.round(live.wpm)}</span>
          <span className="live-label">wpm</span>
        </div>
        <div className="live-item">
          <span className="live-value">
            {Math.round(live.accuracy)}
            <small>%</small>
          </span>
          <span className="live-label">{t('run.accuracy')}</span>
        </div>
        <div className="live-item">
          <span className="live-value">{clock(live.seconds)}</span>
          <span className="live-label">{t('run.time')}</span>
        </div>
        {combo >= (targets.length ? 5 : 10) && (
          <span className={`combo-pill ${combo >= 50 ? 'hot' : combo >= 25 ? 'warm' : ''}`}>
            <b>x{combo}</b> {comboLabel(combo)}
          </span>
        )}
        <div className={focused ? 'live-note' : 'live-note alert'}>
          {!focused
            ? lesson
              ? t('run.clickText')
              : t('run.clickCode')
            : session.phase === 'ready'
              ? t('run.startTyping')
              : lesson
                ? t('run.accuracyFirst')
                : t('run.keystrokes', {
                    keys: session.correctKeys + session.wrongKeys,
                    fixes: session.backspaces,
                  })}
        </div>
      </div>

      {targets.length > 0 && (
        <div className="chart-sub drill-keys" style={{ marginBottom: 12 }} aria-live="polite">
          <span className={cleared ? 'chip good' : 'chart-title'}>
            {cleared ? 'Payback complete!' : 'Payback targets'}
          </span>
          {targets.map(([key, need]) => {
            const hits = Math.min(session.keys[key]?.hits ?? 0, need)
            const done = hits >= need
            return (
              <span className={done ? 'chip good' : 'chip'} key={key}>
                {done ? '✓ ' : ''}
                {key === 'space' ? '␣' : key} {hits}/{need}
              </span>
            )
          })}
        </div>
      )}

      <CodeSurface
        session={session}
        surfaceRef={surfaceRef}
        onKeyDown={handleKey}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        badge={badge}
        label={label}
      />

      <div className="test-foot">
        <span className={!lesson && !focused ? 'alert-text' : undefined}>{hint}</span>
        <button
          type="button"
          className="ghost-btn guide-toggle"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => {
            setGuide((value) => !value)
            surfaceRef.current?.focus({ preventScroll: true })
          }}
          aria-pressed={guide}
        >
          {t('wizard.guide')} {guide ? t('wizard.plan.on') : t('wizard.plan.off')}
        </button>
        <span>
          {session.pos} / {snippet.code.length}
          {lesson ? '' : ` ${t('run.characters')}`}
        </span>
      </div>

      {guide && <KeyboardGuide nextChar={snippet.code[session.pos]} />}
      {after}
    </>
  )
}

function Confetti() {
  const colors = ['#c8f65d', '#7dd3fc', '#a78bfa', '#fcd34d', '#f9a8d4']
  return (
    <div className="confetti" aria-hidden="true">
      {Array.from({ length: 26 }, (_, index) => (
        <i
          key={index}
          style={
            {
              '--x': `${(index * 37) % 100}%`,
              '--delay': `${(index % 7) * 0.055}s`,
              '--rot': `${(index * 53) % 360}deg`,
              '--c': colors[index % colors.length],
            } as CSSProperties
          }
        />
      ))}
    </div>
  )
}

// `results.ts` stays a pure formatter, so the label-to-key map lives here.
const METRIC_KEYS: Record<string, MessageKey> = {
  accuracy: 'run.accuracy',
  'raw speed': 'metric.rawSpeed',
  consistency: 'metric.consistency',
  time: 'run.time',
  characters: 'run.characters',
  errors: 'metric.errors',
}

function ResultStats({ result }: { result: TestResult }) {
  const { t } = useLocale()
  return (
    <div className="result-stats">
      {resultMetrics(result).map((metric) => {
        const key = METRIC_KEYS[metric.label]
        return (
          <div className="stat" key={metric.label}>
            <b>{metric.value}</b>
            <span>{key ? t(key) : metric.label}</span>
          </div>
        )
      })}
    </div>
  )
}

function ResultTrend({ result }: { result: TestResult }) {
  const { t } = useLocale()
  const timeline = resultTimeline(result)
  return (
    <div className="card card-pad">
      <div className="chart-head">
        <div>
          <div className="chart-title">{t('result.trend')}</div>
          <div className="chart-sub">{t('result.trendSub')}</div>
        </div>
        <span className="chip dim">{timeline.length}s</span>
      </div>
      <TrendChart data={timeline} height={200} unit="wpm" />
    </div>
  )
}

function useResultContinue(onContinue: () => void) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Enter' || event.ctrlKey || event.metaKey || event.altKey) return
      const active = document.activeElement as HTMLElement | null
      if (active?.closest('button, a, input, textarea, select') || active?.isContentEditable) return
      event.preventDefault()
      onContinue()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onContinue])
}

export function ResultScreen({
  variant,
  kicker,
  result,
  chips,
  announcement,
  onContinue,
  actions,
  back,
  summary,
  note,
  aside,
  details,
  celebration = false,
}: {
  variant: 'test' | 'lesson'
  kicker: string
  result: TestResult
  chips: ReactNode
  announcement: string
  onContinue: () => void
  actions: ReactNode
  back?: ReactNode
  summary?: ReactNode
  note?: string
  aside?: ReactNode
  details?: ReactNode
  celebration?: boolean
}) {
  useResultContinue(onContinue)
  const headingRef = useRef<HTMLHeadingElement | null>(null)
  // The runner unmounts with focus inside it, so without this the keyboard
  // lands back on <body> and Tab restarts at the topbar. Focusing the heading
  // also announces the run through aria-describedby, which is more reliable
  // than a live region that mounts with its text already in place.
  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true })
  }, [])
  const lesson = variant === 'lesson'

  return (
    <section className={lesson ? 'result lesson-result' : 'result test-result'}>
      {back}
      {celebration && <Confetti />}

      <div className="result-head">
        <span className="kicker">{kicker}</span>
        <h1
          className="result-headline"
          ref={headingRef}
          tabIndex={-1}
          aria-describedby="result-summary"
        >
          <span className="result-wpm">
            <span className="wpm-value">{Math.round(result.wpm)}</span>
            <span className="wpm-unit">wpm</span>
          </span>
          <span className="result-chips">{chips}</span>
        </h1>
      </div>

      <p className="sr-only" id="result-summary">
        {announcement}
      </p>

      {summary}

      <div className={note ? 'card card-pad result-top' : 'card card-pad result-top solo'}>
        <ResultStats result={result} />
        {note && <p className="result-note">{note}</p>}
      </div>

      <div className={aside ? 'result-row' : 'result-row single'}>
        <ResultTrend result={result} />
        {aside}
      </div>

      {details && <div className="result-extras">{details}</div>}

      <div className="result-actions">{actions}</div>
    </section>
  )
}
