import { useCallback, useEffect, useState } from 'react'
import { IconTarget } from '../components/Icons'
import { Pipeline } from '../components/Pipeline'
import { ResultPanel } from '../components/ResultPanel'
import { TypingRunner } from '../components/RunSurface'
import type { Snippet } from '../data/snippets'
import { LANGS, STRICT_DRILL, benchSnippet, pickSnippet } from '../data/snippets'
import { buildDrill, dailyDrill } from '../lib/drill'
import { isTestRun } from '../lib/format'
import { addResult, useStore } from '../lib/storage'
import { useLocale } from '../lib/useLocale'
import type { KeyDelta, Session } from '../lib/typing'
import type { Lang, View } from '../lib/types'

type DrillIntent = 'weak' | 'daily' | 'strict' | 'bench' | Snippet

function drillSnippet(kind: DrillIntent, keys: Record<string, KeyDelta>): Snippet {
  if (typeof kind === 'object') return kind
  if (kind === 'daily') return dailyDrill(keys)
  if (kind === 'strict') return STRICT_DRILL
  if (kind === 'bench') return benchSnippet()
  return buildDrill(keys)
}

export function TypeView({
  onNavigate,
  initialDrill,
  onDrillIntent,
}: {
  onNavigate: (view: View) => void
  initialDrill: DrillIntent | null
  onDrillIntent: () => void
}) {
  const store = useStore()
  const { t } = useLocale()
  const [snippet, setSnippet] = useState<Snippet>(() =>
    initialDrill ? drillSnippet(initialDrill, store.keys) : pickSnippet('typescript'),
  )
  const [runId, setRunId] = useState(0)

  const save = useCallback((done: Session) => {
    if (!done.result) return
    // Free tests earn practice minutes and a small, capped XP reward.
    const xp = Math.min(30, 5 + Math.round(done.result.seconds / 20))
    addResult(done.result, done.keys, xp)
  }, [])

  const lang = snippet.lang
  const strict = snippet.id === STRICT_DRILL.id

  const load = useCallback((next: Snippet) => {
    setSnippet(next)
    setRunId((value) => value + 1)
  }, [])

  const startFor = useCallback(
    (next: Lang) =>
      next === 'drill' ? buildDrill(store.keys) : pickSnippet(next, snippet.id),
    [snippet.id, store.keys],
  )

  const chooseLang = useCallback((next: Lang) => load(startFor(next)), [load, startFor])

  const nextTest = useCallback(
    () => load(strict ? STRICT_DRILL : startFor(lang)),
    [lang, load, startFor, strict],
  )

  const restart = useCallback(() => load(snippet), [load, snippet])

  useEffect(() => {
    if (!initialDrill) return
    // A drill request from another view is already in the initial snippet. A
    // request made while this view is mounted (the Alt+0 shortcut) still has
    // to replace the current snippet before the intent is consumed.
    const matches =
      typeof initialDrill === 'object'
        ? snippet === initialDrill
        : initialDrill === 'strict'
          ? snippet.id === STRICT_DRILL.id
          : initialDrill === 'bench'
            ? snippet.id === 'bench-2min'
            : initialDrill === 'daily'
              ? snippet.id.startsWith('daily-')
              : snippet.lang === 'drill' && !snippet.limitMs && snippet.id !== STRICT_DRILL.id
    if (!matches) load(drillSnippet(initialDrill, store.keys))
    onDrillIntent()
  }, [initialDrill, load, onDrillIntent, snippet, store.keys])

  // The timed daily drill is not the coding lab: it gets its own short header
  // and no language tabs, so a click from the course home lands in context.
  // The two-minute bench is timed too, but stays in the lab and keeps its tabs.
  const timed = Boolean(snippet.limitMs)
  const daily = snippet.id.startsWith('daily-')
  const bench = snippet.id === 'bench-2min'
  const rematch = Boolean(snippet.rematch)

  const chrome = (
    <>
      <div className="hero">
        <span className="kicker">
          {daily ? t('dash.daily') : rematch ? 'Payback round' : 'Coding speed lab'}
        </span>
        <h1>
          {daily
            ? t('dash.dailyMain')
            : rematch
              ? 'The keys that got you are back.'
              : 'Your hands are the slowest part of the pipeline.'}
        </h1>
        {!daily && (
          <p>
            {rematch
              ? 'Hit each target to clear it. Finish the drill for a clean payback.'
              : 'A timed test on real code, a record of every run, and the honest math on faster typing. No account. Nothing leaves this browser.'}
          </p>
        )}
      </div>

      <div className="langbar">
        {!daily && (
        <div className="tabs" role="group" aria-label="Test type">
          {LANGS.map((entry) => (
            <button
              key={entry.id}
              type="button"
              aria-pressed={lang === entry.id && !bench}
              className="tab"
              onClick={() => chooseLang(entry.id)}
            >
              {entry.label}
            </button>
          ))}
          <button
            type="button"
            aria-pressed={lang === 'drill' && !bench && !strict}
            className="tab tab-drill"
            onClick={() => chooseLang('drill')}
          >
            <IconTarget size={13} />
            Drill
          </button>
          <button
            type="button"
            aria-pressed={strict}
            className="tab"
            onClick={() => load(STRICT_DRILL)}
          >
            Strict
          </button>
          <button
            type="button"
            aria-pressed={bench}
            className="tab"
            title="Two-minute code bench"
            onClick={() => load(benchSnippet())}
          >
            2 min
          </button>
        </div>
        )}
        <button type="button" className="ghost-btn" onClick={restart}>
          {t('run.restart')} <kbd>esc</kbd>
        </button>
      </div>
      {strict && (
        <div className="chart-sub">
          Strict drill: press the correct key and the opposite-hand Shift. Keyflow cannot check
          your finger.
        </div>
      )}
    </>
  )

  return (
    <TypingRunner
      snippet={snippet}
      runId={runId}
      onDone={save}
      guideDefault={store.profile?.guide ?? false}
      mode="test"
      before={chrome}
      badge={
        <span className="code-lang">
          {snippet.limitMs
            ? `${snippet.limitMs / 1000}s`
                          : strict
                ? 'strict'
                : rematch
                  ? 'payback'
                  : lang === 'drill'
                    ? 'weak keys'
                    : lang}
        </span>
      }
      after={timed ? undefined : <Pipeline />}
      renderResult={(done) => {
        if (!done.result) return null
        const prevBest = store.results
          .filter((run) => run.id !== done.result?.id && isTestRun(run))
          .reduce((best, run) => Math.max(best, run.wpm), 0)
        const payback =
          snippet.rematch &&
          Object.entries(snippet.rematch).every(
            ([key, need]) => (done.keys[key]?.hits ?? 0) >= need,
          )
        return (
          <ResultPanel
            result={done.result}
            prevBest={prevBest}
            payback={Boolean(payback)}
            onNext={nextTest}
            onDrill={() => chooseLang('drill')}
            onImpact={() => onNavigate('impact')}
          />
        )
      }}
    />
  )
}
