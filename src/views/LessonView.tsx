import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { IconArrowLeft, IconArrowRight, IconPlay, IconSparkles, IconTarget } from '../components/Icons'
import { KeyboardGuide } from '../components/KeyboardGuide'
import { Stars } from '../components/Stars'
import { ResultScreen, TypingRunner } from '../components/RunSurface'
import { TRACKS, lessonSnippet, nextLessonOf, trackLessons } from '../data/course'
import type { Lesson, LessonInput, LessonMeta } from '../data/course'
import { withText } from '../data/lessonText'
import type { Snippet } from '../data/snippets'
import { missedDrill } from '../lib/drill'
import { FINGER_INFO, displayKey, fingerForLabel, fingerSummary } from '../lib/fingers'
import type { Finger } from '../lib/fingers'
import { clock, formatAccuracy } from '../lib/format'
import type { MessageKey } from '../lib/i18n'
import { gradeLesson, lessonPassed, levelInfo, passedStars, rankLabel, totalXp } from '../lib/progress'
import { recordLessonRun, useStore } from '../lib/storage'
import type { Session } from '../lib/typing'
import { useLocale } from '../lib/useLocale'

interface Outcome {
  session: Session
  stars: number
  xp: number
  newBest: boolean
}

function LessonRunner({
  lesson,
  onDone,
  onExit,
  guideDefault,
}: {
  lesson: Lesson
  onDone: (session: Session) => void
  onExit: () => void
  guideDefault: boolean
}) {
  const { t } = useLocale()
  const snippet = useMemo(() => lessonSnippet(lesson), [lesson])
  const [runId, setRunId] = useState(0)

  return (
    <section className="lesson">
      <div className="lesson-bar">
        <button type="button" className="ghost-btn" onClick={onExit}>
          <IconArrowLeft size={14} />
          {t('nav.course')}
        </button>
        <span className="lesson-bar-title">{lesson.title}</span>
        <span className="lesson-bar-target">
          {t('run.target', { wpm: lesson.targetWpm, accuracy: lesson.targetAccuracy })}
        </span>
      </div>

      <TypingRunner
        snippet={snippet}
        runId={runId}
        onDone={onDone}
        guideDefault={guideDefault}
        mode="lesson"
        badge={<span className="chip dim">{t('run.lessonBadge')}</span>}
        label={t('run.lessonLabel', { title: lesson.title })}
        after={
          <button
            type="button"
            className="ghost-btn lesson-restart"
            onClick={() => setRunId((value) => value + 1)}
          >
            {t('lesson.restart')}
          </button>
        }
      />
    </section>
  )
}

function LessonIntro({
  lesson,
  onStart,
  onExit,
}: {
  lesson: Lesson
  onStart: () => void
  onExit: () => void
}) {
  const store = useStore()
  const { t } = useLocale()
  const group = trackLessons(lesson.track)
  const index = group.findIndex((entry) => entry.id === lesson.id)
  const track = TRACKS.find((entry) => entry.id === lesson.track)
  const progress = store.lessons[lesson.id]
  const next = nextLessonOf(lesson)
  const headRef = useRef<HTMLHeadingElement | null>(null)

  // The course path unmounts when a lesson opens, so land focus on the intro
  // heading instead of letting it fall back to <body>.
  useEffect(() => {
    headRef.current?.focus({ preventScroll: true })
  }, [lesson.id])

  return (
    <section className="lesson-intro">
      <button type="button" className="ghost-btn" onClick={onExit}>
        <IconArrowLeft size={14} />
        {t('result.backToCourse')}
      </button>

      <div className="lesson-intro-head">
        <span className="kicker">
          {lesson.id === 'smart-review'
            ? t('lesson.kicker.review')
            : lesson.id === 'flow-test'
              ? t('lesson.kicker.flow')
              : track?.title}
          {index >= 0 ? t('lesson.step', { index: index + 1, total: group.length }) : ''}
        </span>
        <h1 ref={headRef} tabIndex={-1}>
          {lesson.title}
        </h1>
        <p>{lesson.subtitle}</p>
      </div>

      <div className="lesson-brief card card-pad">
        <div className="brief-item">
          <span className="brief-label">{t('lesson.focusKeys')}</span>
          <div className="focus-chips">
            {lesson.focus.map((focus) => (
              <kbd key={focus}>
                {focus === 'space' ? '␣' : focus === 'enter' ? '↵' : focus === 'shift' ? '⇧' : focus}
              </kbd>
            ))}
          </div>
        </div>
        <div className="brief-item">
          <span className="brief-label">{t('lesson.starsAt')}</span>
          <b>
            {lesson.targetWpm} wpm · {lesson.targetAccuracy}% {t('run.accuracy')}
          </b>
        </div>
        <div className="brief-item">
          <span className="brief-label">{t('lesson.record')}</span>
          <b>
            {progress
              ? `${Math.round(progress.bestWpm)} wpm · ${Math.round(progress.bestAccuracy)}%`
              : t('lesson.firstAttempt')}
          </b>
          {progress && <Stars count={progress.stars} />}
        </div>
      </div>

      <div className="lesson-tip">
        <IconSparkles size={16} />
        <p>{lesson.tip}</p>
      </div>

      <button type="button" className="btn btn-primary btn-wide" onClick={onStart}>
        <IconPlay size={13} />
        {t('lesson.start')}
      </button>

      <KeyboardGuide
        nextChar={lesson.text[0]}
        caption={t('lesson.firstKey', { key: displayKey(lesson.text[0]) })}
      />

      {next && (
        <p className="lesson-next-hint">
          {t('lesson.next')} <b>{next.title}</b>
        </p>
      )}
    </section>
  )
}

function LessonResult({
  lesson,
  outcome,
  next,
  onRetry,
  onNext,
  onExit,
  onDrill,
}: {
  lesson: Lesson
  outcome: Outcome
  next?: LessonMeta
  onRetry: () => void
  onNext: () => void
  onExit: () => void
  onDrill: (snippet: Snippet) => void
}) {
  const store = useStore()
  const { t } = useLocale()
  // A bad repeat must not close a lesson that is already passed.
  const passed = lessonPassed(store, lesson.id)

  // Enter continues the run from the result: retry below a pass, next when
  // passed, back to the course when the track is finished.
  const continueRun = useCallback(() => {
    if (!passed) onRetry()
    else if (next) onNext()
    else onExit()
  }, [passed, next, onNext, onRetry, onExit])

  const result = outcome.session.result
  if (!result) return null

  const xpNow = totalXp(store.activity)
  const before = xpNow - outcome.xp
  const level = levelInfo(xpNow)
  const leveledUp = level.level > levelInfo(before).level

  const focusSet = new Set(
    lesson.focus
      .map((focus) => fingerForLabel(focus))
      .filter((finger): finger is Finger => Boolean(finger)),
  )
  const fingers = fingerSummary(outcome.session.keys).filter(
    (entry) =>
      entry.attempts > 0 && (focusSet.size === 0 || focusSet.has(entry.finger)),
  )

  const tip: MessageKey =
    !passed
      ? result.accuracy < lesson.targetAccuracy
        ? 'result.tip.accuracy'
        : result.wpm < lesson.targetWpm
          ? 'result.tip.pace'
          : 'result.tip.cleared'
      : !passedStars(outcome.stars)
        ? 'result.tip.slipped'
        : 'result.tip.cleared'

  return (
    <ResultScreen
      variant="lesson"
      kicker={leveledUp ? t('result.levelUp') : t('result.lessonComplete')}
      result={result}
      chips={
        <>
          <span className="chip">{rankLabel(result.wpm)}</span>
          <span
            className={
              result.accuracy >= lesson.targetAccuracy ? 'chip good' : 'chip'
            }
          >
            {formatAccuracy(result.accuracy)} {t('run.accuracy')}
          </span>
          <span className="chip">{clock(result.seconds)}</span>
          <span className="chip">
            {t('result.bestCombo', { combo: result.maxCombo ?? 0 })}
          </span>
          {outcome.newBest && <span className="chip good">{t('result.newBest')}</span>}
        </>
      }
      announcement={t('result.announce.lesson', {
        wpm: Math.round(result.wpm),
        accuracy: formatAccuracy(result.accuracy),
        stars: outcome.stars,
        xp: outcome.xp,
      })}
      onContinue={continueRun}
      celebration={outcome.stars === 3}
      back={
        <button type="button" className="ghost-btn" onClick={onExit}>
          <IconArrowLeft size={14} />
          {t('result.backToCourse')}
        </button>
      }
      summary={
        <div className="lesson-outcome card card-pad">
          <div className="outcome-stars">
            <Stars count={outcome.stars} size={30} />
            <span>
              {outcome.stars === 3
                ? t('result.threeStars')
                : passedStars(outcome.stars)
                  ? t('result.passed')
                  : passed
                    ? t('result.alreadyPassed')
                    : t('result.notYet')}
            </span>
          </div>
          <div className="xp-gain">
            <b>+{outcome.xp} xp</b>
            <div className="xp-bar">
              <i style={{ transform: `scaleX(${level.pct / 100})` }} />
            </div>
            <small>
              {t('result.levelLine', { level: level.level, into: level.into, span: level.span })}
            </small>
          </div>
          <p className="lesson-tip-text">{t(tip)}</p>
        </div>
      }
      details={
        fingers.length > 0 ? (
          <div className="card card-pad">
            <div className="chart-head">
              <div>
                <div className="chart-title">{t('result.fingerCheck')}</div>
                <div className="chart-sub">{t('result.fingerCheckSub')}</div>
              </div>
            </div>
            <div className="finger-checks">
              {fingers.map((entry) => (
                <div className="finger-check" key={entry.finger}>
                  <span
                    className="finger-dot"
                    style={{ background: FINGER_INFO[entry.finger].color }}
                  />
                  <span>{FINGER_INFO[entry.finger].name}</span>
                  <div className="key-meter">
                    <i
                      style={{
                        width: `${Math.max(4, entry.accuracy)}%`,
                        background: FINGER_INFO[entry.finger].color,
                      }}
                    />
                  </div>
                  <b>{Math.round(entry.accuracy)}%</b>
                  <small>{t('result.presses', { count: entry.attempts })}</small>
                </div>
              ))}
            </div>
          </div>
        ) : undefined
      }
      actions={
        <>
          {!passed && (
            <button type="button" className="btn btn-primary" onClick={onRetry}>
              {t('result.retryPass')}
              <IconArrowRight size={15} />
            </button>
          )}
          {next && (
            <button
              type="button"
              className={passed ? 'btn btn-primary' : 'btn'}
              onClick={onNext}
            >
              {t('result.nextLesson')}
              <IconArrowRight size={15} />
            </button>
          )}
          {passed && (
            <button type="button" className="btn" onClick={onRetry}>
              {outcome.stars < 3 ? t('result.pushThree') : t('result.oneMore')}
            </button>
          )}
          {result.errors > 0 && (
            <button
              type="button"
              className="btn"
              onClick={() => onDrill(missedDrill(outcome.session.keys, lesson.track))}
            >
              <IconTarget size={15} />
              {t('result.drillMissed')}
            </button>
          )}
          <button
            type="button"
            className={passed && !next ? 'btn btn-primary' : 'btn btn-ghost'}
            onClick={onExit}
          >
            {t('result.backToCourse')}
          </button>
        </>
      }
    />
  )
}

export function LessonView({
  lesson,
  onExit,
  onDrill,
}: {
  lesson: LessonInput
  onExit: () => void
  onDrill: (snippet: Snippet) => void
}) {
  const store = useStore()

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [])
  const [current, setCurrent] = useState<LessonInput>(lesson)
  const currentFull = useMemo(() => withText(current), [current])
  const [phase, setPhase] = useState<'intro' | 'run' | 'result'>('intro')
  const [outcome, setOutcome] = useState<Outcome | null>(null)
  const [runId, setRunId] = useState(0)

  const next = nextLessonOf(current)

  const handleDone = useCallback(
    (done: Session) => {
      if (!done.result) return
      const prior = store.lessons[currentFull.id]
      const grade = gradeLesson(done.result, currentFull)
      const first = !prior
      const newBest = !prior || done.result.wpm > prior.bestWpm
      // Full XP the first time, a smaller reward for a personal best, and a
      // reduced practice reward afterwards so repeating one easy lesson does
      // not become the fastest way to level up.
      const xp = first
        ? grade.xp + 40
        : newBest
          ? grade.xp + 20
          : Math.max(8, Math.round(grade.xp * 0.3))
      recordLessonRun(currentFull.id, done.result, done.keys, grade.stars, xp)
      setOutcome({ session: done, stars: grade.stars, xp, newBest })
      setPhase('result')
    },
    [currentFull, store.lessons],
  )

  if (phase === 'intro') {
    return (
      <LessonIntro
        lesson={currentFull}
        onStart={() => {
          setOutcome(null)
          setRunId((value) => value + 1)
          setPhase('run')
        }}
        onExit={onExit}
      />
    )
  }

  if (phase === 'run' && !outcome) {
    return (
      <LessonRunner
        key={`${current.id}-${runId}`}
        lesson={currentFull}
        onDone={handleDone}
        onExit={onExit}
        guideDefault={store.profile?.guide ?? true}
      />
    )
  }

  if (outcome) {
    return (
      <LessonResult
        lesson={currentFull}
        outcome={outcome}
        next={next}
        onRetry={() => {
          setOutcome(null)
          setRunId((value) => value + 1)
          setPhase('run')
        }}
        onNext={() => {
          if (!next) {
            onExit()
            return
          }
          setCurrent(next)
          setOutcome(null)
          setRunId((value) => value + 1)
          setPhase('intro')
        }}
        onExit={onExit}
        onDrill={onDrill}
      />
    )
  }

  return null
}
