import { useCallback } from 'react'
import type { KeyDelta, Session } from '../lib/typing'
import { clock } from '../lib/format'
import { useTypingSession } from '../lib/useTypingSession'
import type { TestResult } from '../lib/types'
import type { Snippet } from '../data/snippets'
import { useLocale } from '../lib/useLocale'
import { CodeSurface } from './RunSurface'

const BASELINE: Snippet = {
  id: 'starting-baseline',
  lang: 'baseline',
  title: 'Starting baseline',
  code: 'the home row is your home base. rest your fingers on f and j and keep your eyes on the screen.',
  focus: ['f', 'j', 'space'],
}

export function BaselineTest({
  onDone,
}: {
  onDone: (result: TestResult, keys: Record<string, KeyDelta>) => void
}) {
  const complete = useCallback(
    (session: Session) => {
      if (session.result) onDone(session.result, session.keys)
    },
    [onDone],
  )
  const { t } = useLocale()
  const { session, live, focused, setFocused, surfaceRef, start, handleKey } =
    useTypingSession(BASELINE, complete)

  return (
    <div className="baseline-test">
      <div className="baseline-note">
        <span className="kicker">{t('wizard.step.baseline')}</span>
        <p>{t('baseline.copy')}</p>
      </div>

      <div className="live baseline-live">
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
        <div className={focused ? 'live-note' : 'live-note alert'}>
          {focused ? t('run.startTyping') : t('run.clickText')}
        </div>
      </div>

      <CodeSurface
        session={session}
        surfaceRef={surfaceRef}
        onKeyDown={handleKey}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        badge={<span className="code-lang">baseline</span>}
        label={t('baseline.label')}
      />

      <div className="test-foot baseline-foot">
        <span>
          <kbd>esc</kbd> {t('run.hintRestarts')}
        </span>
        <button type="button" className="ghost-btn" onClick={() => start(BASELINE)}>
          {t('baseline.restart')}
        </button>
        <span>
          {session.pos} / {BASELINE.code.length}
        </span>
      </div>
    </div>
  )
}
