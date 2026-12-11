import { Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { saveBaseline } from '../lib/storage'
import type { BaselineScore } from '../lib/storage'
import type { KeyDelta } from '../lib/typing'
import type { TestResult } from '../lib/types'
import { useLocale } from '../lib/useLocale'
import { BaselineTestLazy } from './BaselineTestLazy'

export function BaselinePanel({
  onSaved,
  onClose,
}: {
  onSaved: (score: BaselineScore) => void
  onClose: () => void
}) {
  const { t } = useLocale()
  const [score, setScore] = useState<BaselineScore | null>(null)
  const doneRef = useRef<HTMLButtonElement | null>(null)

  const finish = useCallback(
    (result: TestResult, keys: Record<string, KeyDelta>) => {
      const next = saveBaseline(result, keys)
      setScore(next)
      onSaved(next)
    },
    [onSaved],
  )

  useEffect(() => {
    if (score) doneRef.current?.focus()
  }, [score])

  return (
    <div className="card card-pad baseline-panel" aria-labelledby="baseline-panel-title">
      <div className="baseline-panel-head">
        <div>
          <span className="kicker">{t('wizard.step.baseline')}</span>
          <h2 id="baseline-panel-title">{t('wizard.title.baseline')}</h2>
        </div>
        <button type="button" className="ghost-btn" onClick={onClose}>
          {t('panel.close')}
        </button>
      </div>

      {score ? (
        <div className="baseline-panel-done" role="status">
          <p>
            <b>{t('panel.saved')}</b> {Math.round(score.wpm)} wpm ·{' '}
            {score.accuracy.toFixed(0)}% {t('run.accuracy')}.
          </p>
          <button ref={doneRef} type="button" className="btn btn-primary" onClick={onClose}>
            {t('panel.backToPlan')}
          </button>
        </div>
      ) : (
        <Suspense
          fallback={
            <div className="wizard-loading" role="status">
              {t('wizard.loading')}
            </div>
          }
        >
          <BaselineTestLazy onDone={finish} />
        </Suspense>
      )}
    </div>
  )
}
