import { useEffect, useMemo, useState } from 'react'
import type { CSSProperties } from 'react'
import { TrendChart } from '../components/Charts'
import {
  ASSUMPTIONS,
  calculateImpact,
  clamp,
  loadAssumptions,
  projection,
  saveAssumptions,
} from '../lib/impact'
import { avg, isTestRun, num } from '../lib/format'
import { useStore } from '../lib/storage'

function fill(value: number, min: number, max: number): CSSProperties {
  const percent = ((value - min) / (max - min)) * 100
  return { '--p': `${Math.min(100, Math.max(0, percent))}%` } as CSSProperties
}

export function ImpactView() {
  const store = useStore()
  // Course lessons are practice at lesson-sized targets; the time-saved model
  // should use benchmark tests only.
  const tests = useMemo(() => store.results.filter(isTestRun), [store.results])
  const history = tests.slice(-10)
  const historyWpm = Math.round(avg(history.map((run) => run.wpm)))
  const historyAccuracy = Math.round(avg(history.map((run) => run.accuracy)))
  const best = Math.round(tests.reduce((max, run) => Math.max(max, run.wpm), 0))

  const saved = useMemo(loadAssumptions, [])
  const measuredWpm = historyWpm > 0 ? historyWpm : 55
  const measuredAccuracy = historyAccuracy > 0 ? historyAccuracy : 96
  const [hours, setHours] = useState(saved?.hours ?? ASSUMPTIONS.hoursPerDay)
  const [share, setShare] = useState(saved?.share ?? ASSUMPTIONS.typingShare)
  const [wpm, setWpm] = useState(clamp(measuredWpm, 20, 160))
  const [accuracy, setAccuracy] = useState(clamp(measuredAccuracy, 75, 100))
  const [target, setTarget] = useState(
    clamp(measuredWpm + (saved?.targetDelta ?? 25), clamp(measuredWpm, 20, 160) + 5, 200),
  )

  useEffect(() => {
    if (target < wpm + 5) setTarget(Math.min(200, wpm + 5))
  }, [target, wpm])

  // Range inputs fire on every pixel. Browser storage is synchronous; save once
  // the hand pauses instead of blocking the drag.
  useEffect(() => {
    const timeout = window.setTimeout(() => {
      saveAssumptions({
        hours,
        share,
        targetDelta: clamp(target - wpm, 5, 90),
      })
    }, 250)
    return () => window.clearTimeout(timeout)
  }, [hours, share, target, wpm])

  const input = useMemo(
    () => ({
      hoursPerDay: hours,
      typingShare: share,
      wpm: Math.max(1, wpm),
      accuracy,
      targetWpm: Math.max(target, wpm),
      daysPerYear: ASSUMPTIONS.daysPerYear,
    }),
    [hours, share, wpm, accuracy, target],
  )

  const out = useMemo(() => calculateImpact(input), [input])

  const points = useMemo(() => {
    const end = Math.max(160, Math.ceil((target + 30) / 5) * 5)
    return projection(input, end, 5)
  }, [input, target])

  const targetIndex = useMemo(() => {
    let index = 0
    let diff = Infinity
    points.forEach((point, i) => {
      const gap = Math.abs(Number(point.label) - target)
      if (gap < diff) {
        diff = gap
        index = i
      }
    })
    return index
  }, [points, target])

  const hasHistory = tests.length > 0

  return (
    <section>
      <div className="hero">
        <span className="kicker">Time recovered</span>
        <h1>Faster hands are free hours.</h1>
        <p>
          The same maths voice-coding tools use, applied to your keyboard. Tune the assumptions
          until they match your actual week.
        </p>
      </div>

      <div className="impact-grid">
        <div className="card card-pad controls">
          <div className="controls-head">
            <span className="chart-title">Your week</span>
            {hasHistory && (
              <div className="presets">
                <button
                  type="button"
                  className="preset"
                  onClick={() => {
                    setWpm(clamp(historyWpm || wpm, 20, 160))
                    setAccuracy(clamp(historyAccuracy || accuracy, 75, 100))
                  }}
                >
                  my average
                </button>
                <button
                  type="button"
                  className="preset"
                  onClick={() => {
                    setWpm(clamp(best || wpm, 20, 160))
                    setAccuracy(clamp(historyAccuracy || accuracy, 75, 100))
                  }}
                >
                  my best
                </button>
              </div>
            )}
          </div>

          <label className="control">
            <div className="control-top">
              <span>Hours you code per day</span>
              <b>{hours.toFixed(1)} h</b>
            </div>
            <input
              type="range"
              min={0.5}
              max={10}
              step={0.5}
              value={hours}
              style={fill(hours, 0.5, 10)}
              onChange={(event) => setHours(Number(event.target.value))}
            />
            <small>Editor open, actually working.</small>
          </label>

          <label className="control">
            <div className="control-top">
              <span>Share of that time typing</span>
              <b>{Math.round(share * 100)}%</b>
            </div>
            <input
              type="range"
              min={0.05}
              max={0.8}
              step={0.05}
              value={share}
              style={fill(share, 0.05, 0.8)}
              onChange={(event) => setShare(Number(event.target.value))}
            />
            <small>The rest is reading, thinking and debugging.</small>
          </label>

          <label className="control">
            <div className="control-top">
              <span>Your speed</span>
              <b>{wpm} wpm</b>
            </div>
            <input
              type="range"
              min={20}
              max={160}
              step={1}
              value={wpm}
              style={fill(wpm, 20, 160)}
              onChange={(event) => setWpm(Number(event.target.value))}
            />
            <small>
              {hasHistory ? 'Measured across your last ten tests.' : 'A test pre-fills this.'}
            </small>
          </label>

          <label className="control">
            <div className="control-top">
              <span>Accuracy</span>
              <b>{accuracy}%</b>
            </div>
            <input
              type="range"
              min={75}
              max={100}
              step={1}
              value={accuracy}
              style={fill(accuracy, 75, 100)}
              onChange={(event) => setAccuracy(Number(event.target.value))}
            />
            <small>A wrong key costs two keystrokes in this model.</small>
          </label>

          <label className="control">
            <div className="control-top">
              <span>Target speed</span>
              <b>{target} wpm</b>
            </div>
            <input
              type="range"
              min={Math.min(200, wpm + 5)}
              max={200}
              step={1}
              value={target}
              style={fill(target, Math.min(200, wpm + 5), 200)}
              onChange={(event) => setTarget(Number(event.target.value))}
            />
            <small>{target - wpm} wpm above where you are now.</small>
          </label>
        </div>

        <div className="impact-out">
          <div className="card card-pad outcome">
            <span className="kicker">You get back</span>
            <div className="outcome-number">
              {Math.round(out.savedHoursPerYear)}
              <span>
                {Math.round(out.savedHoursPerYear) === 1 ? 'hour a year' : 'hours a year'}
              </span>
            </div>
            <p>
              About <b>{Math.round(out.savedDaysPerYear)} work days</b>, or{' '}
              <b>{Math.round(out.savedMinutesPerDay)} minutes</b> every single day, for the same
              output.
            </p>
            <div className="outcome-chips">
              <span className="chip">+{Math.round(out.gainPercent)}% typing throughput</span>
              <span className="chip dim">
                {num(Math.round(out.keystrokesPerDay))} keys/day
              </span>
            </div>
          </div>

          <div className="card card-pad">
            <div className="chart-head">
              <div>
                <div className="chart-title">Hours recovered per year</div>
                <div className="chart-sub">by target typing speed</div>
              </div>
              <span className="chip good">{Math.round(out.savedHoursPerYear)} h</span>
            </div>
            <TrendChart
              data={points}
              height={210}
              unit="hours/yr"
              color="var(--sky)"
              markers={[
                { index: 0, label: 'today' },
                { index: targetIndex, label: `${target}` },
              ]}
              formatValue={(value) => `${Math.round(value)}h`}
            />
          </div>

          <div className="card card-pad breakdown">
            <div className="brow">
              <span>Keyboard time today</span>
              <b>{Math.round(out.typingMinutes)} min/day</b>
            </div>
            <div className="brow">
              <span>At {target} wpm</span>
              <b>{Math.round(out.minutesAfter)} min/day</b>
            </div>
            <div className="brow accent">
              <span>Time freed</span>
              <b>{Math.round(out.savedMinutesPerDay)} min/day</b>
            </div>
            <div className="brow">
              <span>Typing hours per year</span>
              <b>
                {Math.round(out.annualTypingHours)} h →{' '}
                {Math.round(out.annualTypingHours - out.savedHoursPerYear)} h
              </b>
            </div>
          </div>
        </div>
      </div>

      <p className="model-note">
        <b>How this is calculated.</b> You produce {Math.round(wpm * 5 * (accuracy / 100))}{' '}
        characters a minute at your current speed, and each mistyped key costs two keystrokes.
        Improving speed shrinks the time spent producing the same characters; accuracy is held
        flat on purpose. A year is {ASSUMPTIONS.daysPerYear} working days, and a work day is
        8 hours. It is a model, not a promise.
      </p>
    </section>
  )
}
