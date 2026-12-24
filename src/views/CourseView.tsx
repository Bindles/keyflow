import { Suspense, lazy, useEffect, useRef, useState } from 'react'
import { IconArrowRight, IconTarget } from '../components/Icons'
import { LoadingView } from '../components/LoadingView'
import { LESSONS, trackLessons } from '../data/course'
import type { LessonInput, LessonMeta, Track } from '../data/course'
import type { PathDrill } from '../data/path'
import type { Snippet } from '../data/snippets'
import { lessonPassed } from '../lib/progress'
import { updateProfile, useStore } from '../lib/storage'
import { useLocale } from '../lib/useLocale'
import type { BaselineScore } from '../lib/storage'
import { SetupWizard } from './SetupWizard'
import { CourseDashboard } from './course/CourseDashboard'
import { CoursePath } from './course/CoursePath'
// The typing engine is only needed once a lesson or review starts. Warm it on
// intent so the path itself stays a light first paint.
const loadLesson = () => import('./LessonView')
const LessonView = lazy(() =>
  loadLesson().then((module) => ({ default: module.LessonView })),
)
const loadBaselinePanel = () => import('../components/BaselinePanel')
const BaselinePanel = lazy(() =>
  loadBaselinePanel().then((module) => ({ default: module.BaselinePanel })),
)
const PathView = lazy(() =>
  import('./PathView').then((module) => ({ default: module.PathView })),
)
// The method copy is long, static and below every other course card. It is the
// one piece that can leave the entry without changing what the learner sees, so
// it loads as the reader comes near it.
const MethodSection = lazy(() =>
  import('./course/MethodSection').then((module) => ({ default: module.MethodSection })),
)

function warmLesson() {
  void loadLesson()
}

function DeferredMethod() {
  const slotRef = useRef<HTMLDivElement | null>(null)
  const [near, setNear] = useState(false)

  useEffect(() => {
    const node = slotRef.current
    if (!node || near) return
    if (typeof IntersectionObserver === 'undefined') {
      setNear(true)
      return
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return
        observer.disconnect()
        setNear(true)
      },
      { rootMargin: '300px 0px' },
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [near])

  return (
    <div className="method-slot" ref={slotRef}>
      {near && (
        <Suspense fallback={null}>
          <MethodSection />
        </Suspense>
      )}
    </div>
  )
}

export function CourseView({
  onDaily,
  onDrill,
}: {
  onDaily: () => void
  onDrill: (kind: PathDrill | Snippet) => void
}) {
  const store = useStore()
  const { t } = useLocale()
  const profile = store.profile
  // A confident touch typist starts on real words, not the home-row refresher.
  const [track, setTrack] = useState<Track>(() =>
    profile?.experience === 'fast' ? 'everyday' : 'foundations',
  )
  const [active, setActive] = useState<LessonInput | null>(null)
  const [baselineOpen, setBaselineOpen] = useState(false)
  const [pathOpen, setPathOpen] = useState(false)
  const baselineTriggerRef = useRef<HTMLButtonElement | null>(null)
  const pathTriggerRef = useRef<HTMLButtonElement | null>(null)
  const planRef = useRef<HTMLParagraphElement | null>(null)
  const placed = useRef(Boolean(profile))

  useEffect(() => {
    if (!placed.current && profile) {
      placed.current = true
      if (profile.experience === 'fast') setTrack('everyday')
    }
  }, [profile])

  const passed = (lesson: LessonMeta) => lessonPassed(store, lesson.id)
  const totalCompleted = LESSONS.filter(passed).length
  const completedInTrack = trackLessons(track).filter(passed).length

  const closeBaseline = () => {
    setBaselineOpen(false)
    window.setTimeout(() => {
      if (baselineTriggerRef.current?.isConnected) baselineTriggerRef.current.focus()
      else planRef.current?.focus()
    }, 0)
  }

  // Leaving a lesson unmounts its only button; return focus to the plan line
  // so the keyboard picks up where the course left off.
  const closeLesson = () => {
    setActive(null)
    window.setTimeout(() => planRef.current?.focus(), 0)
  }

  // The path is a screen of its own, but a lesson still takes over the view.
  // Leaving that lesson brings the path back with its new card state.
  const closePath = () => {
    setPathOpen(false)
    window.setTimeout(() => pathTriggerRef.current?.focus(), 0)
  }

  if (active) {
    return (
      <Suspense fallback={<LoadingView label={t('lesson.loading')} />}>
        <LessonView lesson={active} onExit={closeLesson} onDrill={onDrill} />
      </Suspense>
    )
  }

  if (pathOpen) {
    return (
      <Suspense fallback={<LoadingView label="Loading your path" />}>
        <PathView
          store={store}
          onExit={closePath}
          onStart={setActive}
          onDrill={onDrill}
          warmLesson={warmLesson}
        />
      </Suspense>
    )
  }

  return (
    <section className="course">
      <div className="hero">
        <span className="kicker">
          {profile ? t('hero.kicker.course') : t('hero.kicker.setup')}
        </span>
        <h1>{profile ? t('hero.title.course') : t('hero.title.setup')}</h1>
        <p>
          {profile
            ? t('hero.copy.course', { lessons: LESSONS.length })
            : t('hero.copy.setup')}
        </p>
      </div>

      {profile ? (
        <>
          <CourseDashboard
            store={store}
            totalCompleted={totalCompleted}
            completedInTrack={completedInTrack}
            onDaily={onDaily}
          />

          <button
            ref={pathTriggerRef}
            type="button"
            className="review-card"
            onClick={() => setPathOpen(true)}
          >
            <span className="review-icon">
              <IconTarget size={18} />
            </span>
            <span className="review-main">
              <b>Your four-finger reset</b>
              <small>Eight cards from fast hands to proper fingers.</small>
            </span>
            <span className="review-cta">
              open path <IconArrowRight size={15} />
            </span>
          </button>

          <p className="plan-line" ref={planRef} tabIndex={-1}>
            <span className="plan-tag">{t('plan.tag')}</span>
            <span>
              {profile.experience === 'new'
                ? t('plan.scratch')
                : profile.experience === 'some'
                  ? t('plan.basics')
                  : t('plan.polish')}
            </span>
            <i />
            <span>
              {profile.fingers === 'few'
                ? t('plan.fingers.few')
                : profile.fingers === 'some'
                  ? t('plan.fingers.some')
                  : t('plan.fingers.ten')}
            </span>
            <i />
            <button
              type="button"
              className="plan-toggle"
              onClick={() => updateProfile({ guide: !profile.guide })}
            >
              {t('wizard.guide')} {profile.guide ? t('wizard.plan.on') : t('wizard.plan.off')}
            </button>
            <i />
            <span className="plan-goals">
              {[5, 10, 20].map((minutes) => (
                <button
                  key={minutes}
                  type="button"
                  className={profile.dailyGoal === minutes ? 'on' : ''}
                  onClick={() => updateProfile({ dailyGoal: minutes })}
                >
                  {minutes}m
                </button>
              ))}
            </span>
            <i />
            <button
              ref={baselineTriggerRef}
              type="button"
              className={profile.baseline ? 'plan-baseline' : 'plan-baseline-link'}
              aria-label={
                profile.baseline
                  ? t('plan.baselineLabel', { wpm: Math.round(profile.baseline.wpm) })
                  : undefined
              }
              onClick={() => setBaselineOpen(true)}
            >
              {profile.baseline ? (
                <>
                  {t('plan.baseline', {
                    wpm: Math.round(profile.baseline.wpm),
                    accuracy: Math.round(profile.baseline.accuracy),
                  })}{' '}
                  <em>{t('wizard.retake')}</em>
                </>
              ) : (
                t('plan.addBaseline')
              )}
            </button>
          </p>

          {baselineOpen && (
            <Suspense
              fallback={
                <div className="card card-pad baseline-panel">
                  <div className="wizard-loading" role="status">
                    Preparing the baseline passage…
                  </div>
                </div>
              }
            >
              <BaselinePanel
                onSaved={(score: BaselineScore) => updateProfile({ baseline: score })}
                onClose={closeBaseline}
              />
            </Suspense>
          )}

          <CoursePath
            store={store}
            track={track}
            passed={passed}
            completedInTrack={completedInTrack}
            onTrackChange={setTrack}
            onStart={setActive}
            warmLesson={warmLesson}
          />

          <DeferredMethod />
        </>
      ) : (
        <SetupWizard onComplete={(firstLesson) => firstLesson && setActive(firstLesson)} />
      )}
    </section>
  )
}
