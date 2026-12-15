import type { CSSProperties } from 'react'
import {
  IconArrowRight,
  IconCheck,
  IconLock,
  IconPlay,
  IconSparkles,
  IconTarget,
} from '../../components/Icons'
import { Stars } from '../../components/Stars'
import { TRACKS, trackLessons } from '../../data/course'
import type { LessonInput, LessonMeta, Track } from '../../data/course'
import { buildDrill, weakKeyList } from '../../lib/drill'
import type { Store } from '../../lib/storage'

interface CoursePathProps {
  store: Store
  track: Track
  passed: (lesson: LessonMeta) => boolean
  completedInTrack: number
  onTrackChange: (track: Track) => void
  onStart: (lesson: LessonInput) => void
  warmLesson: () => void
}

function focusLabel(focus: string): string {
  if (focus === 'space') return '␣'
  if (focus === 'enter') return '↵'
  if (focus === 'shift') return '⇧'
  return focus
}

/** Track tabs, generated review/Flow drills and the unlocked lesson path. */
export function CoursePath({
  store,
  track,
  passed,
  completedInTrack,
  onTrackChange,
  onStart,
  warmLesson,
}: CoursePathProps) {
  const lessons = trackLessons(track)
  const activeTrack = TRACKS.find((entry) => entry.id === track) ?? TRACKS[0]
  const isUnlocked = (index: number) => index === 0 || passed(lessons[index - 1])
  const currentIndex = lessons.findIndex(
    (lesson, index) => isUnlocked(index) && !passed(lesson),
  )
  const weak = weakKeyList(store.keys, 6, 8)
  const weakest = weak.filter((entry) => entry.accuracy < 97)

  const startReview = () => {
    const drill = buildDrill(store.keys, track === 'foundations' ? 320 : 480, track)
    onStart({
      id: 'smart-review',
      track,
      title: weakest.length ? 'Smart review' : 'Track practice',
      subtitle: drill.title,
      tip: weakest.length
        ? track === 'code'
          ? 'These are the keys costing you the most time in code. Accuracy first; the speed follows.'
          : 'These are the keys costing you the most time in real writing. Accuracy first; the speed follows.'
        : 'A balanced set from this track. Keep the rhythm clean and let the speed follow.',
      focus: drill.focus ?? [],
      text: drill.code,
      targetWpm: track === 'foundations' ? 25 : 35,
      targetAccuracy: 97,
    })
  }

  const startFlow = () => {
    const drill = buildDrill(store.keys, 600, track)
    onStart({
      id: 'flow-test',
      track,
      title: 'Flow test',
      subtitle: 'A longer set at a harder target',
      tip: 'Hold one rhythm for the whole set. If accuracy drops, slow down until it recovers.',
      focus: drill.focus ?? [],
      text: drill.code,
      targetWpm: track === 'foundations' ? 40 : 60,
      targetAccuracy: 98,
    })
  }

  return (
    <>
      {completedInTrack === 0 && currentIndex >= 0 && (
        <button
          type="button"
          className="start-here"
          onMouseEnter={warmLesson}
          onFocus={warmLesson}
          onPointerDown={warmLesson}
          onClick={() => onStart(lessons[currentIndex])}
        >
          <span className="start-here-label">Start here</span>
          <span className="start-here-main">
            <b>{lessons[currentIndex].title}</b>
            <small>{lessons[currentIndex].subtitle}</small>
          </span>
          <span className="start-here-go">
            Begin lesson <IconArrowRight size={15} />
          </span>
        </button>
      )}

      <div className="track-tabs" role="group" aria-label="Course tracks">
        {TRACKS.map((entry) => {
          const done = trackLessons(entry.id).filter(passed).length
          return (
            <button
              key={entry.id}
              type="button"
              aria-pressed={track === entry.id}
              className={track === entry.id ? 'track-tab active' : 'track-tab'}
              style={{ '--tc': entry.color } as CSSProperties}
              onClick={() => onTrackChange(entry.id)}
            >
              <i />
              <span>{entry.title}</span>
              <em>
                {done}/{trackLessons(entry.id).length}
              </em>
            </button>
          )
        })}
      </div>

      <p className="track-blurb">
        <b>{activeTrack.tag}</b> {activeTrack.blurb}
      </p>

      {weak.length > 0 && (
        <button
          type="button"
          className="review-card"
          onMouseEnter={warmLesson}
          onFocus={warmLesson}
          onPointerDown={warmLesson}
          onClick={startReview}
        >
          <span className="review-icon">
            <IconSparkles size={18} />
          </span>
          <span className="review-main">
            <b>{weakest.length ? 'Smart review' : 'Track practice'}</b>
            <small>
              {weakest.length
                ? `Generated from your runs: ${weakest
                    .slice(0, 5)
                    .map((entry) => focusLabel(entry.key))
                    .join(' ')}`
                : `A balanced ${activeTrack.title.toLowerCase()} set from your practice`}
            </small>
          </span>
          <span className="review-cta">
            {weakest.length ? `${Math.round(weakest[0].accuracy)}% worst key` : 'mixed set'}
            <IconArrowRight size={15} />
          </span>
        </button>
      )}

      <button
        type="button"
        className="review-card flow-card"
        onMouseEnter={warmLesson}
        onFocus={warmLesson}
        onPointerDown={warmLesson}
        onClick={startFlow}
      >
        <span className="review-icon">
          <IconTarget size={18} />
        </span>
        <span className="review-main">
          <b>Flow test</b>
          <small>
            A longer {activeTrack.title.toLowerCase()} set ·{' '}
            {track === 'foundations' ? 40 : 60} wpm target
          </small>
        </span>
        <span className="review-cta">
          mastery tier
          <IconArrowRight size={15} />
        </span>
      </button>

      <div className="path">
        {lessons.map((lesson, index) => {
          const progress = store.lessons[lesson.id]
          const unlocked = isUnlocked(index)
          const current = index === currentIndex
          const complete = passed(lesson)
          return (
            <button
              key={lesson.id}
              type="button"
              className={[
                'lesson-card',
                unlocked ? '' : 'locked',
                complete ? 'done' : '',
                current ? 'current' : '',
              ]
                .filter(Boolean)
                .join(' ')}
              disabled={!unlocked}
              onMouseEnter={unlocked ? warmLesson : undefined}
              onFocus={unlocked ? warmLesson : undefined}
              onPointerDown={unlocked ? warmLesson : undefined}
              onClick={() => unlocked && onStart(lesson)}
            >
              <span className="lesson-num">
                {unlocked ? (
                  complete ? (
                    <IconCheck size={15} />
                  ) : (
                    String(index + 1).padStart(2, '0')
                  )
                ) : (
                  <IconLock size={14} />
                )}
              </span>
              <span className="lesson-main">
                <span className="lesson-title">
                  {lesson.title}
                  {current && <em className="next-tag">next up</em>}
                </span>
                <span className="lesson-sub">{lesson.subtitle}</span>
                <span className="lesson-focus">
                  {lesson.focus.slice(0, 6).map((focus) => (
                    <kbd key={focus}>{focusLabel(focus)}</kbd>
                  ))}
                  <small>
                    {lesson.targetWpm} wpm · {lesson.targetAccuracy}%
                  </small>
                </span>
              </span>
              <span className="lesson-side">
                {progress ? (
                  <>
                    <Stars count={progress.stars} />
                    <b>{Math.round(progress.bestWpm)} wpm</b>
                    <small>{Math.round(progress.bestAccuracy)}% accuracy</small>
                  </>
                ) : (
                  <span className="lesson-go">
                    {unlocked ? <IconPlay size={13} /> : <IconLock size={13} />}
                    {unlocked ? 'start' : 'locked'}
                  </span>
                )}
              </span>
            </button>
          )
        })}
      </div>

      <div className="path-end">
        {currentIndex === -1 ? (
          <p>
            <IconTarget size={15} /> Track complete. Keep it sharp with smart review, or move to
            another track.
          </p>
        ) : (
          <p>
            Lessons unlock one at a time. Finish the current one to open the next; review is always
            available once you have keystroke data.
          </p>
        )}
      </div>
    </>
  )
}
