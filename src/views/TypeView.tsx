import { useCallback, useEffect, useState } from 'react'
import { IconTarget } from '../components/Icons'
import { Pipeline } from '../components/Pipeline'
import { ResultPanel } from '../components/ResultPanel'
import { TypingRunner } from '../components/RunSurface'
import type { Snippet } from '../data/snippets'
import { LANGS, pickSnippet } from '../data/snippets'
import { buildDrill } from '../lib/drill'
import { isTestRun } from '../lib/format'
import { addResult, useStore } from '../lib/storage'
import { useLocale } from '../lib/useLocale'
import type { Session } from '../lib/typing'
import type { Lang, View } from '../lib/types'

export function TypeView({
  onNavigate,
  initialDrill,
  onDrillIntent,
}: {
  onNavigate: (view: View) => void
  initialDrill: boolean
  onDrillIntent: () => void
}) {
  const store = useStore()
  const { t } = useLocale()
  const [snippet, setSnippet] = useState<Snippet>(() =>
    initialDrill ? buildDrill(store.keys) : pickSnippet('typescript'),
  )
  const [runId, setRunId] = useState(0)

  const save = useCallback((done: Session) => {
    if (!done.result) return
    // Free tests earn practice minutes and a small, capped XP reward.
    const xp = Math.min(30, 5 + Math.round(done.result.seconds / 20))
    addResult(done.result, done.keys, xp)
  }, [])

  const lang = snippet.lang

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

  const nextTest = useCallback(() => load(startFor(lang)), [lang, load, startFor])

  const restart = useCallback(() => load(snippet), [load, snippet])

  useEffect(() => {
    if (initialDrill) onDrillIntent()
  }, [initialDrill, onDrillIntent])

  const chrome = (
    <>
      <div className="hero">
        <span className="kicker">Coding speed lab</span>
        <h1>Your hands are the slowest part of the pipeline.</h1>
        <p>
          A one-minute test on real code, a record of every run, and the honest math on what
          faster typing is worth in hours. No account. Nothing leaves this browser.
        </p>
      </div>

      <div className="langbar">
        <div className="tabs" role="group" aria-label="Snippet language">
          {LANGS.map((entry) => (
            <button
              key={entry.id}
              type="button"
              aria-pressed={lang === entry.id}
              className="tab"
              onClick={() => chooseLang(entry.id)}
            >
              {entry.label}
            </button>
          ))}
          <button
            type="button"
            aria-pressed={lang === 'drill'}
            className="tab tab-drill"
            onClick={() => chooseLang('drill')}
          >
            <IconTarget size={13} />
            Drill
          </button>
        </div>
        <button type="button" className="ghost-btn" onClick={restart}>
          {t('run.restart')} <kbd>esc</kbd>
        </button>
      </div>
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
      badge={<span className="code-lang">{lang === 'drill' ? 'weak keys' : lang}</span>}
      after={<Pipeline />}
      renderResult={(done) => {
        if (!done.result) return null
        const prevBest = store.results
          .filter((run) => run.id !== done.result?.id && isTestRun(run))
          .reduce((best, run) => Math.max(best, run.wpm), 0)
        return (
          <ResultPanel
            result={done.result}
            prevBest={prevBest}
            onNext={nextTest}
            onDrill={() => chooseLang('drill')}
            onImpact={() => onNavigate('impact')}
          />
        )
      }}
    />
  )
}
