import { IconFlame } from '../../components/Icons'
import { LESSONS } from '../../data/course'
import { activityStreak, levelInfo, todayActivity, totalXp } from '../../lib/progress'
import type { Store } from '../../lib/storage'
import { useLocale } from '../../lib/useLocale'

interface CourseDashboardProps {
  store: Store
  totalCompleted: number
  completedInTrack: number
  onDaily: () => void
}

/** Level, streak, daily goal and course progress for the active track. */
export function CourseDashboard({
  store,
  totalCompleted,
  completedInTrack,
  onDaily,
}: CourseDashboardProps) {
  const { t } = useLocale()
  const xp = totalXp(store.activity)
  const level = levelInfo(xp)
  const streak = activityStreak(store.activity, store.freeze)
  const goal = store.profile?.dailyGoal ?? 10
  const today = todayActivity(store.activity)
  const goalPct = Math.min(100, (today.minutes / goal) * 100)
  const minutesLabel =
    today.minutes === 0
      ? '0'
      : today.minutes < 10
        ? today.minutes.toFixed(1)
        : String(Math.round(today.minutes))

  return (
    <>
    <div className="course-dash">
      <div className="card dash-card">
        <span className="dash-label">level</span>
        <div className="dash-level">
          <b>{level.level}</b>
          <span>
            {level.into} / {level.span} xp
          </span>
        </div>
        <div className="xp-bar">
          <i style={{ transform: `scaleX(${level.pct / 100})` }} />
        </div>
        <span className="dash-note">{xp} xp earned</span>
      </div>

      <div className="card dash-card" title={store.freeze ? undefined : t('dash.freezeReady')}>
        <span className="dash-label">streak</span>
        <div className="dash-streak">
          <IconFlame size={22} />
          <b>{streak}</b>
          <span>{streak === 1 ? 'day' : 'days'}</span>
        </div>
        <span className="dash-note">
          {store.freeze
            ? t('dash.freezeUsed')
            : streak > 1
              ? 'Keep the chain alive.'
              : streak === 1
                ? 'Started today. Tomorrow makes two.'
                : 'One lesson starts the chain.'}
        </span>
      </div>

      <div className="card dash-card">
        <span className="dash-label">daily goal</span>
        <div className="dash-goal">
          <svg viewBox="0 0 44 44" className="goal-ring" aria-hidden="true">
            <circle cx="22" cy="22" r="18" pathLength={100} className="ring-track" />
            <circle
              cx="22"
              cy="22"
              r="18"
              pathLength={100}
              className="ring-fill"
              strokeDasharray={`${goalPct} ${100 - goalPct}`}
            />
          </svg>
          <div>
            <b>{minutesLabel}</b>
            <span>of {goal} min</span>
          </div>
        </div>
        <span className="dash-note">
          {goalPct >= 100 ? 'Goal cleared. Anything else is a bonus.' : 'Short and often wins.'}
        </span>
      </div>

      <div className="card dash-card">
        <span className="dash-label">course</span>
        <div className="dash-level">
          <b>{totalCompleted}</b>
          <span>of {LESSONS.length} lessons</span>
        </div>
        <div className="xp-bar">
          <i style={{ transform: `scaleX(${totalCompleted / LESSONS.length})` }} />
        </div>
        <span className="dash-note">{completedInTrack} done in this track</span>
      </div>
    </div>

    <button type="button" className="start-here" onClick={onDaily} aria-keyshortcuts="Alt+0">
      <span className="start-here-label">{t('dash.daily')}</span>
      <span className="start-here-main">{t('dash.dailyMain')}</span>
    </button>
    </>
  )
}
