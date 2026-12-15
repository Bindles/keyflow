import { useEffect, useRef } from 'react'
import { IconCheck, IconPlay } from '../components/Icons'
import { Stars } from '../components/Stars'
import { LESSONS, type LessonMeta } from '../data/course'
import {
  RESET_PATH,
  pathProgress,
  runsFor,
  stepDone,
  type PathDrill,
  type PathStep,
} from '../data/path'
import { fingerSummary, type Finger } from '../lib/fingers'
import { lessonPassed } from '../lib/progress'
import type { Store } from '../lib/storage'
import { useLocale } from '../lib/useLocale'

export interface PathViewProps {
  store: Store
  onExit: () => void
  onStart: (lesson: LessonMeta) => void
  onDrill: (kind: PathDrill) => void
  warmLesson: () => void
}

const BY_ID = new Map(LESSONS.map((lesson) => [lesson.id, lesson]))

const lessonsFor = (step: PathStep) =>
  (step.lessonIds ?? [])
    .map((id) => BY_ID.get(id))
    .filter((lesson): lesson is LessonMeta => Boolean(lesson))

function startLabel() {
  return (
    <span className="lesson-go">
      <IconPlay size={13} />
      start
    </span>
  )
}

/** Stars and best numbers for a card made of one or more lessons. */
function LessonSide({ step, store }: { step: PathStep; store: Store }) {
  const lessons = lessonsFor(step)

  if (lessons.length > 1) {
    const passed = lessons.filter((lesson) => lessonPassed(store, lesson.id))
    if (passed.length === 0) return startLabel()
    return (
      <>
        <b>
          {passed.length}/{lessons.length}
        </b>
        <small>lessons done</small>
      </>
    )
  }

  const progress = lessons[0] ? store.lessons[lessons[0].id] : undefined
  if (!progress) return startLabel()
  return (
    <>
      <Stars count={progress.stars} />
      <b>{Math.round(progress.bestWpm)} wpm</b>
      <small>{Math.round(progress.bestAccuracy)}% accuracy</small>
    </>
  )
}

/** Best result for a drill card, or a start prompt before the first run. */
function DrillSide({ step, store }: { step: PathStep; store: Store }) {
  const runs = runsFor(step, store.results)

  if (runs.length === 0) return startLabel()
  if (step.drill === 'strict') {
    const best = Math.min(...runs.map((run) => run.errors))
    return (
      <>
        <b>
          {best} {best === 1 ? 'error' : 'errors'}
        </b>
        <small>best strict run</small>
      </>
    )
  }
  const best = Math.round(Math.max(...runs.map((run) => run.wpm)))
  return (
    <>
      <b>{best} wpm</b>
      <small>{step.drill === 'bench' ? 'best bench' : 'best daily'}</small>
    </>
  )
}

export function PathView({ store, onExit, onStart, onDrill, warmLesson }: PathViewProps) {
  const { t } = useLocale()
  const heading = useRef<HTMLHeadingElement>(null)
  const { done, total, next } = pathProgress(store)
  const summary = fingerSummary(store.keys)

  useEffect(() => {
    heading.current?.focus({ preventScroll: true })
  }, [])

  const load = (fingers: Finger[]) => {
    let attempts = 0
    let misses = 0
    for (const entry of summary) {
      if (!fingers.includes(entry.finger)) continue
      attempts += entry.attempts
      misses += entry.misses
    }
    return attempts > 0 ? Math.round(((attempts - misses) / attempts) * 100) : null
  }

  const strong = load(['l-index', 'r-index', 'l-middle', 'r-middle'])
  const ringPinky = load(['l-ring', 'r-ring', 'l-pinky', 'r-pinky'])
  const noKeys = strong === null && ringPinky === null

  const startStep = (step: PathStep) => {
    if (step.drill) {
      onDrill(step.drill)
      return
    }
    const lessons = lessonsFor(step)
    const target = lessons.find((lesson) => !lessonPassed(store, lesson.id)) ?? lessons[0]
    if (target) onStart(target)
  }

  return (
    <section className="course">
      <div className="hero">
        <span className="kicker">your reset path</span>
        <h1 ref={heading} tabIndex={-1}>
          Four fingers per hand. Keep the speed.
        </h1>
        <p>
          Fast hands often borrow fingers. This path moves the load to four fingers per hand —
          eight typing fingers in total, thumbs on space — without giving up the speed you built.
          The app cannot see your fingers. It can check the key you press and, in the strict drill,
          which Shift key you use.
        </p>
      </div>

      <div className="langbar">
        <button type="button" className="ghost-btn" onClick={onExit}>
          {t('result.backToCourse')}
        </button>
      </div>

      <div className="card card-pad">
        <span className="dash-label">your progress</span>
        <div className="dash-level">
          <b>{done}</b> <span>of {total} cards</span>
        </div>
        <div className="xp-bar" aria-hidden="true">
          <i style={{ transform: `scaleX(${done / total})` }} />
        </div>
        <div className="dash-note">
          {next
            ? `Next up: ${next.title}.`
            : 'All cards are done. Keep the habit with the daily drill.'}
        </div>
        <div className="dash-note">
          {noKeys
            ? 'Your key load appears after your first run.'
            : `Ring + pinky: ${ringPinky === null ? '—' : `${ringPinky}%`} · Index + middle: ${
                strong === null ? '—' : `${strong}%`
              }`}
        </div>
        <div className="dash-note">
          Lesson cards need two stars, the same pass as the course.
        </div>
      </div>

      <div className="path">
        {RESET_PATH.map((step, index) => {
          const isDone = stepDone(step, store)
          const isNext = next?.id === step.id
          const className = ['lesson-card', isDone ? 'done' : '', isNext ? 'current' : '']
            .filter(Boolean)
            .join(' ')
          return (
            <button
              key={step.id}
              type="button"
              className={className}
              onMouseEnter={step.drill ? undefined : warmLesson}
              onFocus={step.drill ? undefined : warmLesson}
              onPointerDown={step.drill ? undefined : warmLesson}
              onClick={() => startStep(step)}
            >
              <span className="lesson-num">
                {isDone ? <IconCheck size={15} /> : String(index + 1).padStart(2, '0')}
              </span>
              <span className="lesson-main">
                <span className="lesson-title">
                  {isDone && <span className="sr-only">Done. </span>}
                  {step.title}
                  {isNext && <em className="next-tag">next up</em>}
                </span>
                <span className="lesson-sub">{step.note}</span>
              </span>
              <span className="lesson-side">
                {step.drill ? (
                  <DrillSide step={step} store={store} />
                ) : (
                  <LessonSide step={step} store={store} />
                )}
              </span>
            </button>
          )
        })}
      </div>

      {done === total && (
        <p className="chart-sub">
          Path complete: four fingers per hand, same speed. Keep it with the daily drill.
        </p>
      )}
    </section>
  )
}
