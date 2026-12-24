import { useEffect, useMemo, useRef, useState } from 'react'
import { Donut, TrendChart } from '../components/Charts'
import { DataPanel } from '../components/DataPanel'
import { KeyboardGuide } from '../components/KeyboardGuide'
import { Pipeline } from '../components/Pipeline'
import { IconArrowRight, IconChart, IconTarget, IconTrash } from '../components/Icons'
import { LANG_COLORS, langLabel } from '../data/snippets'
import { weakKeyList } from '../lib/drill'
import { FINGER_INFO, fingerSummary, keyDelayList } from '../lib/fingers'
import { avg, isLessonRun, isTestRun, num, relative } from '../lib/format'
import { activityStreak } from '../lib/progress'
import { clearHistory, useStore } from '../lib/storage'
import type { View } from '../lib/types'

export function ProgressView({
  onNavigate,
  onDrill,
}: {
  onNavigate: (view: View) => void
  onDrill: () => void
}) {
  const store = useStore()
  const [confirming, setConfirming] = useState(false)
  const [fingerView, setFingerView] = useState<'accuracy' | 'load'>('accuracy')
  const [keyView, setKeyView] = useState<'accuracy' | 'delay'>('accuracy')
  const clearRef = useRef<HTMLButtonElement | null>(null)
  const cancelRef = useRef<HTMLButtonElement | null>(null)
  const wasConfirming = useRef(false)

  // The trash trigger unmounts when the confirmation opens; without this the
  // keyboard would fall back to <body> and Tab would restart at the topbar.
  useEffect(() => {
    if (confirming) cancelRef.current?.focus()
    else if (wasConfirming.current) clearRef.current?.focus()
    wasConfirming.current = confirming
  }, [confirming])

  const results = useMemo(
    () => [...store.results].sort((a, b) => a.at - b.at),
    [store.results],
  )
  // Keep lesson runs out of speed and accuracy benchmarks; they have their own
  // targets and would distort the coding-test trend.
  const tests = useMemo(() => results.filter(isTestRun), [results])
  const lessonRuns = useMemo(() => results.filter(isLessonRun), [results])
  const last10 = tests.slice(-10)
  const best = tests.reduce((max, run) => Math.max(max, run.wpm), 0)
  const recent = results.slice(-7).reverse()
  const streak = activityStreak(store.activity)

  const trend = tests.slice(-24).map((run) => ({
    label: new Date(run.at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
    value: Math.round(run.wpm),
  }))

  const slices = useMemo(() => {
    const counts = new Map<string, number>()
    for (const run of results) {
      counts.set(run.lang, (counts.get(run.lang) ?? 0) + 1)
    }
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([lang, value]) => ({
        label: langLabel(lang as keyof typeof LANG_COLORS),
        value,
        color: LANG_COLORS[lang as keyof typeof LANG_COLORS] ?? '#c8f65d',
      }))
  }, [results])

  const keyRows = useMemo(() => {
    if (keyView === 'delay') {
      const slow = keyDelayList(store.keys)
      const top = slow[0]?.latency ?? 1
      return slow.map((entry) => ({
        key: entry.key,
        width: Math.max(4, (entry.latency / top) * 100),
        value: `${Math.round(entry.latency)}ms`,
        note: `${entry.hits} hits`,
      }))
    }
    return weakKeyList(store.keys, 4, 8)
      .slice(0, 6)
      .map((entry) => ({
        key: entry.key,
        width: Math.max(4, entry.accuracy),
        value: `${Math.round(entry.accuracy)}%`,
        note: `${entry.attempts} tries${entry.latency > 0 ? ` · ${Math.round(entry.latency)}ms` : ''}`,
      }))
  }, [keyView, store.keys])
  const fingers = useMemo(() => fingerSummary(store.keys), [store.keys])
  const fingerRows = useMemo(
    () =>
      fingerView === 'load'
        ? [...fingers].sort((a, b) => b.attempts - a.attempts)
        : fingers
            .filter((entry) => entry.attempts >= 3)
            .sort((a, b) => a.accuracy - b.accuracy)
            .slice(0, 6),
    [fingerView, fingers],
  )
  const totalFingerPresses = fingers.reduce((sum, entry) => sum + entry.attempts, 0)
  const leftPresses = fingers.reduce(
    (sum, entry) => (FINGER_INFO[entry.finger].hand === 'left' ? sum + entry.attempts : sum),
    0,
  )
  const leftShare = totalFingerPresses ? Math.round((leftPresses / totalFingerPresses) * 100) : 0
  const styleNote = store.profile
    ? `You said you use ${
        store.profile.fingers === 'few'
          ? '2–4 fingers'
          : store.profile.fingers === 'some'
            ? '5–7 fingers'
            : '8–10 fingers'
      }.`
    : ''

  const kpis = [
    {
      label: 'best speed',
      value: best > 0 ? String(Math.round(best)) : '—',
      note: best > 0 ? 'words per minute' : 'run a test to start',
    },
    {
      label: 'last 10 average',
      value: last10.length ? String(Math.round(avg(last10.map((r) => r.wpm)))) : '—',
      note: last10.length ? 'wpm, last 10 tests' : 'no test runs yet',
    },
    {
      label: 'accuracy',
      value: last10.length ? `${Math.round(avg(last10.map((r) => r.accuracy)))}%` : '—',
      note: last10.length ? 'last 10 tests' : 'no test runs yet',
    },
    {
      label: 'runs',
      value: String(results.length),
      note: streak > 1 ? `${streak}-day streak` : `${num(results.reduce((s, r) => s + r.chars, 0))} chars typed`,
    },
  ]

  if (results.length === 0) {
    return (
      <section>
        <div className="hero">
          <span className="kicker">Progress</span>
          <h1>Small gains, compounding.</h1>
          <p>
            Every run is stored on this device. One number is a mood; a trend is a signal.
          </p>
        </div>
        <div className="empty card">
          <div className="empty-mark">
            <IconChart size={26} />
          </div>
          <h2>No runs recorded yet</h2>
          <p>Take the first test to fill this page: speed trend, language split, weakest keys and run log.</p>
          <button type="button" className="btn btn-primary" onClick={() => onNavigate('type')}>
            Take the first test
            <IconArrowRight size={15} />
          </button>
        </div>
        {/* Same key in both branches: an import or reset must not remount the
            panel and lose its confirmation message. */}
        <DataPanel key="data" onReset={() => onNavigate('course')} />
        <Pipeline />
      </section>
    )
  }

  return (
    <section>
      <div className="hero compact">
        <span className="kicker">Progress</span>
        <h1>Small gains, compounding.</h1>
        <p>Every run is stored on this device. One number is a mood; a trend is a signal.</p>
      </div>

      <div className="kpis">
        {kpis.map((kpi) => (
          <div className="card kpi" key={kpi.label}>
            <span className="kpi-label">{kpi.label}</span>
            <b className="kpi-value">{kpi.value}</b>
            <span className="kpi-note">{kpi.note}</span>
          </div>
        ))}
      </div>

      {lessonRuns.length > 0 && (
        <div className="card card-pad practice-strip">
          <div>
            <div className="chart-title">Course practice</div>
            <div className="chart-sub">
              {lessonRuns.length} lesson {lessonRuns.length === 1 ? 'run' : 'runs'} ·{' '}
              {Math.round(lessonRuns.reduce((sum, run) => sum + run.seconds / 60, 0))} min ·
              kept separate from test benchmarks
            </div>
          </div>
          <button type="button" className="btn btn-small" onClick={() => onNavigate('course')}>
            Open course
            <IconArrowRight size={14} />
          </button>
        </div>
      )}

      <div className="progress-grid">
        <div className="card card-pad">
          <div className="chart-head">
            <div>
              <div className="chart-title">Speed trend</div>
              <div className="chart-sub">
                {tests.length === 0
                  ? 'no test runs yet'
                  : trend.length === 1
                    ? '1 test'
                    : `last ${trend.length} tests`}{' '}
                · wpm
              </div>
            </div>
            {tests.length > 0 && <span className="chip good">best {Math.round(best)}</span>}
          </div>
          {tests.length === 0 ? (
            <div className="chart-empty">
              <p>
                Lessons are practice, not benchmarks. Take a one-minute test to start this trend.
              </p>
              <button type="button" className="btn btn-small" onClick={() => onNavigate('type')}>
                Take a test
                <IconArrowRight size={14} />
              </button>
            </div>
          ) : (
            <TrendChart data={trend} height={230} unit="wpm" />
          )}
        </div>

        <div className="card card-pad">
          <div className="chart-head">
            <div>
              <div className="chart-title">What you practice</div>
              <div className="chart-sub">runs by language</div>
            </div>
          </div>
          <div className="donut-wrap">
            <Donut
              slices={slices}
              center={String(results.length)}
              sub="runs"
              size={190}
              thickness={20}
            />
            <div className="legend">
              {slices.map((slice) => (
                <div className="legend-item" key={slice.label}>
                  <i style={{ background: slice.color }} />
                  <span>{slice.label}</span>
                  <b>{slice.value}</b>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="progress-grid">
        <div className="card card-pad">
          <div className="chart-head">
            <div>
              <div className="chart-title">
                {keyView === 'delay' ? 'Slowest keys' : 'Your weakest keys'}
              </div>
              <div className="chart-sub">
                {keyView === 'delay'
                  ? 'average delay per key'
                  : 'accuracy per key, all recorded runs'}
              </div>
            </div>
            <div className="tabs" role="group" aria-label="Key stats view">
              <button
                type="button"
                className="tab"
                aria-pressed={keyView === 'accuracy'}
                onClick={() => setKeyView('accuracy')}
              >
                Accuracy
              </button>
              <button
                type="button"
                className="tab"
                aria-pressed={keyView === 'delay'}
                onClick={() => setKeyView('delay')}
              >
                Delay
              </button>
            </div>
          </div>
          {keyRows.length === 0 ? (
            <p className="muted pad-top">
              Type a couple more runs to fill this ranking.
            </p>
          ) : (
            <div className="keys">
              {keyRows.map((entry) => (
                <div className="key-row" key={entry.key}>
                  <kbd className="key-cap">
                    {entry.key === 'space' ? '␣' : entry.key === 'enter' ? '↵' : entry.key}
                  </kbd>
                  <div className="key-meter" aria-hidden="true">
                    <i style={{ width: `${entry.width}%` }} />
                  </div>
                  <span className="key-val">
                    {entry.value}
                    <small>{entry.note}</small>
                  </span>
                </div>
              ))}
            </div>
          )}
          {keyView === 'accuracy' && (
            <div className="data-actions">
              <button type="button" className="btn btn-small" onClick={() => onDrill()}>
                <IconTarget size={14} />
                Drill these
              </button>
            </div>
          )}
        </div>

        <div className="card card-pad">
          <div className="chart-head">
            <div>
              <div className="chart-title">Recent runs</div>
              <div className="chart-sub">newest first</div>
            </div>
            {confirming ? (
              <div className="confirm-row">
                <button
                  type="button"
                  className="btn btn-small danger"
                  onClick={() => {
                    clearHistory()
                    setConfirming(false)
                  }}
                >
                  Clear runs
                </button>
                <button
                  ref={cancelRef}
                  type="button"
                  className="btn btn-small btn-ghost"
                  onClick={() => setConfirming(false)}
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                ref={clearRef}
                type="button"
                className="icon-btn"
                onClick={() => setConfirming(true)}
                aria-label="Clear runs; course progress and XP stay"
              >
                <IconTrash size={15} />
              </button>
            )}
          </div>
          <table className="runs">
            <thead>
              <tr>
                <th>when</th>
                <th>snippet</th>
                <th className="right">wpm</th>
                <th className="right">acc</th>
              </tr>
            </thead>
            <tbody>
              {recent.map((run) => (
                <tr key={run.id}>
                  <td className="dim">{relative(run.at)}</td>
                  <td>
                    <span className="run-title">{run.snippet}</span>
                    <span className="run-lang">{langLabel(run.lang)}</span>
                  </td>
                  <td className="right strong">{Math.round(run.wpm)}</td>
                  <td className="right">{Math.round(run.accuracy)}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card card-pad finger-map-card">
        <div className="chart-head">
          <div>
            <div className="chart-title">Finger use</div>
            <div className="chart-sub">
              {fingerView === 'load'
                ? 'share of keystrokes by finger'
                : 'accuracy for the keys each finger owns · hover any key'}
            </div>
          </div>
          <div className="tabs" role="group" aria-label="Finger map view">
            <button
              type="button"
              className="tab"
              aria-pressed={fingerView === 'accuracy'}
              onClick={() => setFingerView('accuracy')}
            >
              Accuracy
            </button>
            <button
              type="button"
              className="tab"
              aria-pressed={fingerView === 'load'}
              onClick={() => setFingerView('load')}
            >
              Load
            </button>
          </div>
        </div>
        <KeyboardGuide heat keys={store.keys} showHands={false} />
        <div className="finger-checks">
          {fingerRows.map((entry) => {
            const load = fingerView === 'load'
            const share = totalFingerPresses
              ? Math.round((entry.attempts / totalFingerPresses) * 100)
              : 0
            const width = load ? Math.max(2, share) : Math.max(4, entry.accuracy)
            return (
              <div className="finger-check" key={entry.finger}>
                <span
                  className="finger-dot"
                  style={{ background: FINGER_INFO[entry.finger].color }}
                />
                <span>{FINGER_INFO[entry.finger].name}</span>
                <div className="key-meter">
                  <i
                    style={{
                      width: `${width}%`,
                      background: FINGER_INFO[entry.finger].color,
                    }}
                  />
                </div>
                <b>{load ? `${share}%` : `${Math.round(entry.accuracy)}%`}</b>
                <small>{entry.attempts} presses</small>
              </div>
            )
          })}
        </div>
        {fingerView === 'load' && (
          <p className="finger-note">
            {totalFingerPresses > 0
              ? `Left hand ${leftShare}% · right hand ${100 - leftShare}% of presses.`
              : 'No presses yet. Type a run to fill this map.'}
          </p>
        )}
        {fingerView === 'accuracy' && fingerRows.length === 0 && (
          <p className="finger-note">
            No finger has 3 attempts yet. Type a run to fill this map.
          </p>
        )}
        <p className="finger-note">
          {styleNote} Keys follow the standard 10-finger model. Space is the left thumb. Keyflow
          cannot see the finger you used.
        </p>
        <details className="pad-top">
          <summary>Desk setup check</summary>
          <div className="finger-note">
            · Feet flat, knees near hip height.
            <br />· Wrists straight, not resting on the desk edge.
            <br />· Keyboard at elbow height; screen at arm’s length.
            <br />· Stand and move for a minute every 20 minutes.
          </div>
        </details>
      </div>

      <DataPanel key="data" onReset={() => onNavigate('course')} />
    </section>
  )
}
