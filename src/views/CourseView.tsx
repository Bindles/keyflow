import { Suspense, lazy, useEffect, useRef, useState } from 'react'
import { LoadingView } from '../components/LoadingView'
import { LESSONS, trackLessons } from '../data/course'
import type { Lesson, Track } from '../data/course'
import { updateProfile, useStore } from '../lib/storage'
import { useLocale } from '../lib/useLocale'
import type { BaselineScore } from '../lib/storage'
import { SetupWizard } from './SetupWizard'
import { CourseDashboard } from './course/CourseDashboard'
import { CoursePath } from './course/CoursePath'
import { MethodSection } from './course/MethodSection'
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

function warmLesson() {
  void loadLesson()
}

export function CourseView({ onDaily }: { onDaily: () => void }) {
  const store = useStore()
  const { t } = useLocale()
  const profile = store.profile
  // A confident touch typist starts on real words, not the home-row refresher.
  const [track, setTrack] = useState<Track>(() =>
    profile?.experience === 'fast' ? 'everyday' : 'foundations',
  )
  const [active, setActive] = useState<Lesson | null>(null)
  const [baselineOpen, setBaselineOpen] = useState(false)
  const baselineTriggerRef = useRef<HTMLButtonElement | null>(null)
  const planRef = useRef<HTMLParagraphElement | null>(null)
  const placed = useRef(Boolean(profile))

  useEffect(() => {
    if (!placed.current && profile) {
      placed.current = true
      if (profile.experience === 'fast') setTrack('everyday')
    }
  }, [profile])

  const passed = (lesson: Lesson) => (store.lessons[lesson.id]?.stars ?? 0) >= 2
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

  if (active) {
    return (
      <Suspense fallback={<LoadingView label={t('lesson.loading')} />}>
        <LessonView lesson={active} onExit={closeLesson} />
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

          <MethodSection />
        </>
      ) : (
        <SetupWizard onComplete={(firstLesson) => firstLesson && setActive(firstLesson)} />
      )}
    </section>
  )
}
