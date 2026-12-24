import { useMemo } from 'react'
import { langLabel } from '../data/snippets'
import { formatAccuracy } from '../lib/format'
import { displayKey } from '../lib/fingers'
import { useLocale } from '../lib/useLocale'
import { ASSUMPTIONS, calculateImpact, loadAssumptions } from '../lib/impact'
import type { TestResult } from '../lib/types'
import { IconArrowRight, IconTarget } from './Icons'
import { ResultScreen } from './RunSurface'

export function ResultPanel({
  result,
  prevBest,
  onNext,
  onDrill,
  onImpact,
  payback,
}: {
  result: TestResult
  prevBest: number
  onNext: () => void
  onDrill: () => void
  onImpact: () => void
  payback?: boolean
}) {
  const { t } = useLocale()
  const tuned = useMemo(loadAssumptions, [])
  const hours = tuned?.hours ?? ASSUMPTIONS.hoursPerDay
  const share = tuned?.share ?? ASSUMPTIONS.typingShare
  const extra = tuned?.targetDelta ?? 20
  const targetWpm = result.wpm + extra
  const upside = calculateImpact({
    hoursPerDay: hours,
    typingShare: share,
    wpm: result.wpm,
    accuracy: result.accuracy,
    targetWpm,
    daysPerYear: ASSUMPTIONS.daysPerYear,
  })
  const delta = prevBest > 0 ? result.wpm - prevBest : 0

  return (
    <ResultScreen
      variant="test"
      kicker="Run complete"
      result={result}
      chips={
        <>
          {payback && <span className="chip good">Payback complete!</span>}
          {delta > 0 ? (
            <span className="chip good">+{Math.round(delta)} vs your best</span>
          ) : prevBest > 0 ? (
            <span className="chip">personal best {Math.round(prevBest)}</span>
          ) : (
            <span className="chip">first recorded run</span>
          )}
          <span className="chip">{langLabel(result.lang)}</span>
          <span className="chip dim">{result.snippet}</span>
        </>
      }
      announcement={`Run complete. ${Math.round(result.wpm)} words per minute, ${formatAccuracy(
        result.accuracy,
      )} accuracy, ${result.errors} ${result.errors === 1 ? 'error' : 'errors'}.`}
      celebration={prevBest === 0 || delta > 0 || Boolean(payback)}
      onContinue={onNext}
      note={
        payback
          ? 'Payback served. Those keys will think twice next time.'
          : result.errors === 0
            ? 'Clean run, no errors. That accuracy is what makes the speed usable.'
            : result.accuracy >= 92
              ? 'Solid accuracy. Shaving the last few percent is usually cheaper than adding raw speed.'
              : 'Accuracy is the bottleneck: every wrong key costs two keystrokes, so clean it up before chasing speed.'
      }
      aside={
        <div className="card card-pad upside-card">
          <span className="kicker">The upside</span>
          <div className="upside-number">
            +{Math.round(upside.savedHoursPerYear)}
            <span>
              {Math.round(upside.savedHoursPerYear) === 1 ? 'hour a year' : 'hours a year'}
            </span>
          </div>
          <p>
            Get to <b>{Math.round(targetWpm)} wpm</b> and keep this accuracy, and the same work
            costs you roughly{' '}
            <b>
              {Math.round(upside.savedMinutesPerDay)}{' '}
              {Math.round(upside.savedMinutesPerDay) === 1 ? 'minute' : 'minutes'} less
            </b>{' '}
            every day.
          </p>
          <p className="muted">
            That's about {Math.round(upside.savedDaysPerYear)} work days back, using {hours}h of
            coding a day and {Math.round(share * 100)}% of it at the keyboard.
          </p>
          <button type="button" className="btn btn-ghost" onClick={onImpact}>
            Open the full math
            <IconArrowRight size={15} />
          </button>
        </div>
      }
      details={
        result.focusStats && result.focusStats.length > 0 ? (
          <div className="card card-pad drill-check">
            <div>
              <div className="chart-title">Drill check</div>
              <div className="chart-sub">
                accuracy on the keys this drill targeted · aim for 95%+
              </div>
            </div>
            <div className="drill-keys">
              {result.focusStats.map((stat) => {
                const attempts = stat.hits + stat.misses
                const percent = attempts > 0 ? (stat.hits / attempts) * 100 : 0
                return (
                  <span
                    className={attempts > 0 && percent >= 95 ? 'chip good' : 'chip'}
                    key={stat.key}
                  >
                    {displayKey(stat.key)} · {Math.round(percent)}%
                  </span>
                )
              })}
            </div>
          </div>
        ) : undefined
      }
      actions={
        <>
          <button type="button" className="btn btn-primary" onClick={onNext}>
            {t('result.nextTest')}
            <kbd>↵</kbd>
          </button>
          <button type="button" className="btn" onClick={onDrill}>
            <IconTarget size={15} />
            Drill my weak keys
          </button>
          <button type="button" className="btn btn-ghost" onClick={onImpact}>
            See the time saved
          </button>
        </>
      }
    />
  )
}
