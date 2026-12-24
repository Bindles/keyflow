import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react'
import { ErrorBoundary } from './components/ErrorBoundary'
import { IconBolt, IconBook, IconChart, IconClock, IconFlame, IconSparkles } from './components/Icons'
import { LoadingView } from './components/LoadingView'
import type { Snippet } from './data/snippets'
import { activityStreak, levelInfo, totalXp } from './lib/progress'
import type { Locale } from './lib/i18n'
import { useStorageStatus, useStore } from './lib/storage'
import { useLocale } from './lib/useLocale'
import type { View } from './lib/types'
import { CourseView } from './views/CourseView'

// Keep the first paint to the course. Everything else is a chunk that warms on
// hover, focus or pointer-down, so a click rarely waits on the network.
const loadView = {
  fun: () => import('./views/FunView'),
  type: () => import('./views/TypeView'),
  progress: () => import('./views/ProgressView'),
  impact: () => import('./views/ImpactView'),
}

const TypeView = lazy(() => loadView.type().then((module) => ({ default: module.TypeView })))
const ProgressView = lazy(() =>
  loadView.progress().then((module) => ({ default: module.ProgressView })),
)
const ImpactView = lazy(() =>
  loadView.impact().then((module) => ({ default: module.ImpactView })),
)
const FunView = lazy(() => loadView.fun().then((module) => ({ default: module.FunView })))

const warmed = new Set<View>()

function warm(view: View) {
  if (view === 'course' || warmed.has(view)) return
  warmed.add(view)
  void loadView[view]()
}

const NAV = [
  { id: 'course' as const, label: 'nav.course' as const, Icon: IconBook },
  { id: 'fun' as const, label: 'nav.fun' as const, Icon: IconSparkles },
  { id: 'type' as const, label: 'nav.type' as const, Icon: IconBolt },
  { id: 'progress' as const, label: 'nav.progress' as const, Icon: IconChart },
  { id: 'impact' as const, label: 'nav.impact' as const, Icon: IconClock },
]

type DrillIntent = 'weak' | 'daily' | 'strict' | 'bench' | Snippet

export default function App() {
  const [view, setView] = useState<View>('course')
  const [drillIntent, setDrillIntent] = useState<DrillIntent | null>(null)
  const [funEpoch, setFunEpoch] = useState(0)
  const [courseEpoch, setCourseEpoch] = useState(0)
  const store = useStore()
  const storage = useStorageStatus()
  const { locale, t, setLocale, options } = useLocale()
  const xp = totalXp(store.activity)
  const level = levelInfo(xp)
  const streak = activityStreak(store.activity, store.freeze)
  const mainRef = useRef<HTMLElement | null>(null)
  const previousView = useRef<View>(view)
  const previousFunEpoch = useRef(funEpoch)

  // One navigation owner: preload, render, reset scroll, move focus.
  const navigate = useCallback(
    (next: View) => {
      // The active Fun tab means “back to the Fun hub”. Without a remount,
      // clicking it while inside a game would otherwise leave the game mounted.
      if (next === 'fun' && view === 'fun') setFunEpoch((epoch) => epoch + 1)
      // The active Course tab means “back to the course home”, even when a
      // lesson or the reset path is open inside it.
      if (next === 'course' && view === 'course') setCourseEpoch((epoch) => epoch + 1)
      warm(next)
      setView(next)
    },
    [view],
  )

  useEffect(() => {
    const viewChanged = previousView.current !== view
    const funReset = view === 'fun' && previousFunEpoch.current !== funEpoch
    if (!viewChanged && !funReset) return
    previousView.current = view
    previousFunEpoch.current = funEpoch
    window.scrollTo(0, 0)
    mainRef.current?.focus({ preventScroll: true })
  }, [funEpoch, view])

  // One intent for both entry points: the weak-key drill from Progress and the
  // timed daily drill from the course home.
  const openDrill = useCallback(
    (kind: DrillIntent = 'weak') => {
      setDrillIntent(kind)
      navigate('type')
    },
    [navigate],
  )

  const consumeIntent = useCallback(() => setDrillIntent(null), [])

  // Keyboard-first navigation: Alt+1..5 switch views, Alt+0 starts the daily
  // drill. Alt keeps the digits out of the typing surface, whose handler
  // ignores modifier combinations.
  useEffect(() => {
    const onShortcut = (event: KeyboardEvent) => {
      if (
        !event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey ||
        event.isComposing ||
        storage.readOnly
      ) {
        return
      }
      const target = event.target instanceof HTMLElement ? event.target : null
      if (target?.closest('input, select, textarea, [contenteditable="true"]')) return
      if (event.key === '0') {
        event.preventDefault()
        openDrill('daily')
        return
      }
      const index = Number(event.key)
      if (index < 1 || index > NAV.length) return
      event.preventDefault()
      navigate(NAV[index - 1].id)
    }
    window.addEventListener('keydown', onShortcut)
    return () => window.removeEventListener('keydown', onShortcut)
  }, [navigate, openDrill, storage.readOnly])

  return (
    <div className="app">
      <div className="bg-grid" aria-hidden="true" />

      <header className="topbar">
        <button type="button" className="brand" onClick={() => navigate('course')}>
          <span className="brand-mark" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none">
              <path
                d="M8 5v14M18 5l-6 7 6 7"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </span>
          <span className="brand-name">keyflow</span>
        </button>

        <nav className="nav" aria-label={t('nav.label')}>
          {NAV.map(({ id, label, Icon }, index) => (
            <button
              key={id}
              type="button"
              className={view === id ? 'nav-btn active' : 'nav-btn'}
              aria-current={view === id ? 'page' : undefined}
              aria-keyshortcuts={`Alt+${index + 1}`}
              disabled={storage.readOnly}
              onMouseEnter={() => warm(id)}
              onFocus={() => warm(id)}
              onPointerDown={() => warm(id)}
              onClick={() => navigate(id)}
            >
              <Icon size={15} />
              <span>{t(label)}</span>
            </button>
          ))}
        </nav>

        <div className="topbar-right">
          {streak > 0 && (
            <span className="streak-chip" title={t('top.streak', { days: streak })}>
              <IconFlame size={13} />
              {streak}
            </span>
          )}
          <span className="level-chip" title={t('top.xp', { xp })}>
            <span>LV</span>
            {level.level}
          </span>
          <label className="locale-picker" title={t('language.note')}>
            <select
              value={locale}
              aria-label={t('language.label')}
              onChange={(event) => setLocale(event.target.value as Locale)}
            >
              {options.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.short}
                </option>
              ))}
            </select>
          </label>
          <span
            className="local-chip"
            title={
              storage.readOnly ? `${t('readonly.title')} ${t('readonly.next')}` : undefined
            }
          >
            <i />
            {storage.readOnly ? t('top.readonly') : t('top.local')}
          </span>
        </div>
      </header>

      <main className="shell" ref={mainRef} tabIndex={-1}>
        <p className="input-note card card-pad">
          <strong>{t('note.strong')}</strong> {t('note.body')}
        </p>
        {storage.readOnly ? (
          <div className="card card-pad" role="status">
            <span className="kicker">{t('readonly.kicker')}</span>
            <h2>{t('readonly.title')}</h2>
            <p>{t('readonly.body')}</p>
            <p>{t('readonly.next')}</p>
          </div>
        ) : (
          <ErrorBoundary>
            <Suspense fallback={<LoadingView label={t('view.loading')} />}>
              {view === 'course' && (
                <CourseView
                  key={courseEpoch}
                  onDaily={() => openDrill('daily')}
                  onDrill={openDrill}
                />
              )}
              {view === 'fun' && <FunView key={funEpoch} onNavigate={navigate} />}
              {view === 'type' && (
                <TypeView
                  onNavigate={navigate}
                  initialDrill={drillIntent}
                  onDrillIntent={consumeIntent}
                />
              )}
              {view === 'progress' && <ProgressView onNavigate={navigate} onDrill={openDrill} />}
              {view === 'impact' && <ImpactView />}
            </Suspense>
          </ErrorBoundary>
        )}
      </main>

      <footer className="foot">
        <div className="foot-inner">
          <span>{t('foot.data')}</span>
          <span className="foot-hint">
            <kbd>alt</kbd>+<kbd>1–5</kbd> {t('run.hintViews')} · <kbd>alt</kbd>+<kbd>0</kbd>{' '}
            {t('run.hintDaily')} · <kbd>esc</kbd> {t('run.hintRestarts')} · <kbd>tab</kbd>{' '}
            {t('run.hintTabSkips')}
          </span>
        </div>
      </footer>
    </div>
  )
}
