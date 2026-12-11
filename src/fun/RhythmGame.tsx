import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { IconPlay, IconSparkles, IconTarget } from '../components/Icons'
import { FINGER_INFO } from '../lib/fingers'
import { recordArcadeRun, useStore } from '../lib/storage'
import { createMusicEngine, type MusicEngine } from './audio'
import { GameHeader, GameProgress, GameResult, GameStats } from './GameChrome'
import { resetFunScroll } from './reset'
import { judgeKeyInput, type RhythmStats } from './rhythm'
import { GOOD_MS, GREAT_MS, PERFECT_MS, STRAY_PENALTY, rhythmAccuracy, rhythmGrade } from './scoring'
import { LANES, SONGS, buildChart, songBestKey, type Song } from './songs'

type Phase = 'ready' | 'playing' | 'paused' | 'done'

interface RunResult extends RhythmStats {
  accuracy: number
}

const ZERO: RhythmStats = {
  score: 0,
  combo: 0,
  maxCombo: 0,
  perfect: 0,
  great: 0,
  good: 0,
  miss: 0,
  stray: 0,
}

const FALL_MS = 1800

function laneColor(lane: number): string {
  return FINGER_INFO[LANES[lane].finger].color
}

export function RhythmGame({ onExit }: { onExit: () => void }) {
  const store = useStore()
  const [song, setSong] = useState<Song>(SONGS[0])
  const [phase, setPhase] = useState<Phase>('ready')
  const [clock, setClock] = useState(0)
  const [stats, setStats] = useState<RhythmStats>(ZERO)
  const [result, setResult] = useState<RunResult | null>(null)
  const [newBest, setNewBest] = useState(false)
  const [muted, setMuted] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<{ label: string; lane?: number } | null>(null)
  const [hitLane, setHitLane] = useState(-1)

  const chart = useMemo(() => buildChart(song), [song])
  const notes = chart.notes
  const bestKey = songBestKey(song)
  const bestScore = store.arcade[bestKey]?.score ?? 0

  const engineRef = useRef<MusicEngine | null>(null)
  const rafRef = useRef<number | null>(null)
  const overlayRef = useRef<HTMLDivElement | null>(null)
  const judgedRef = useRef<Uint8Array>(new Uint8Array(notes.length))
  const missCursorRef = useRef(0)
  const statsRef = useRef<RhythmStats>(ZERO)
  const feedbackTimer = useRef<number | null>(null)
  const laneTimer = useRef<number | null>(null)

  const showFeedback = useCallback((label: string, lane?: number) => {
    setFeedback({ label, lane })
    if (feedbackTimer.current) window.clearTimeout(feedbackTimer.current)
    feedbackTimer.current = window.setTimeout(() => setFeedback(null), 420)
  }, [])

  const flashLane = useCallback((lane: number) => {
    setHitLane(lane)
    if (laneTimer.current) window.clearTimeout(laneTimer.current)
    laneTimer.current = window.setTimeout(() => setHitLane(-1), 110)
  }, [])

  const finish = useCallback(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current)
    rafRef.current = null
    const final = statsRef.current
    const accuracy = rhythmAccuracy(final, notes.length)
    const engine = engineRef.current
    engineRef.current = null
    setTimeout(() => engine?.close(), 120)
    resetFunScroll()
    setPhase('done')
    setResult({ ...final, accuracy })
    try {
      const improved = recordArcadeRun(bestKey, final.score, accuracy, final.maxCombo)
      setNewBest(improved)
    } catch {
      setNewBest(false)
    }
  }, [bestKey, notes.length])

  const loop = useCallback(() => {
    const engine = engineRef.current
    if (!engine) return
    const now = engine.clock()
    setClock(now)

    let cursor = missCursorRef.current
    let changed = false
    while (cursor < notes.length && notes[cursor].time < now - GOOD_MS) {
      if (!judgedRef.current[cursor]) {
        judgedRef.current[cursor] = 4
        const next = statsRef.current
        statsRef.current = { ...next, miss: next.miss + 1, combo: 0 }
        changed = true
      }
      cursor++
    }
    missCursorRef.current = cursor
    if (changed) setStats(statsRef.current)

    if (now >= chart.end) {
      finish()
      return
    }
    rafRef.current = requestAnimationFrame(loop)
  }, [chart.end, finish, notes])

  const start = useCallback(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current)
    engineRef.current?.close()
    engineRef.current = null
    judgedRef.current = new Uint8Array(notes.length)
    missCursorRef.current = 0
    statsRef.current = { ...ZERO }
    setStats(statsRef.current)
    setResult(null)
    setNewBest(false)
    setError(null)
    setClock(0)
    setFeedback(null)

    let engine: MusicEngine
    try {
      engine = createMusicEngine(song)
    } catch {
      setError('This browser could not start Web Audio. Try a current Chrome, Edge, Firefox or Safari.')
      return
    }
    engineRef.current = engine
    engine.setMuted(muted)
    engine.start()
    resetFunScroll()
    setPhase('playing')
    rafRef.current = requestAnimationFrame(loop)
  }, [loop, muted, notes.length, song])

  const pause = useCallback(() => {
    if (phase !== 'playing') return
    if (rafRef.current) cancelAnimationFrame(rafRef.current)
    rafRef.current = null
    engineRef.current?.pause()
    setPhase('paused')
  }, [phase])

  const resume = useCallback(() => {
    if (phase !== 'paused') return
    engineRef.current?.resume()
    setPhase('playing')
    rafRef.current = requestAnimationFrame(loop)
  }, [loop, phase])

  const quit = useCallback(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current)
    rafRef.current = null
    engineRef.current?.close()
    engineRef.current = null
    resetFunScroll()
    setPhase('ready')
    setResult(null)
    setClock(0)
    setStats(ZERO)
    setFeedback(null)
  }, [])

  const hit = useCallback(
    (key: string): boolean => {
      const engine = engineRef.current
      if (!engine) return false
      const now = engine.clock()
      const input = judgeKeyInput(key, phase === 'playing', notes, judgedRef.current, statsRef.current, now)
      if (!input) return false

      flashLane(input.lane)
      judgedRef.current = input.judged
      statsRef.current = input.stats
      setStats(input.stats)

      if (input.judgment === 'stray') {
        showFeedback('WRONG KEY', input.lane)
        engine.blip(input.lane, false)
        return true
      }

      setClock(now)
      showFeedback(input.judgment.toUpperCase(), input.lane)
      engine.blip(input.lane, true)
      return true
    },
    [flashLane, notes, phase, showFeedback],
  )

  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current)
      if (feedbackTimer.current) window.clearTimeout(feedbackTimer.current)
      if (laneTimer.current) window.clearTimeout(laneTimer.current)
      engineRef.current?.close()
      engineRef.current = null
    }
  }, [])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return
      if (event.key === 'Escape') {
        if (phase === 'playing') {
          event.preventDefault()
          pause()
        } else if (phase === 'paused') {
          event.preventDefault()
          resume()
        }
        return
      }
      if (phase !== 'playing') return
      if (hit(event.key)) event.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [hit, pause, phase, resume])

  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden) pause()
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [pause])

  useEffect(() => {
    if (phase === 'paused' || phase === 'done') overlayRef.current?.focus()
  }, [phase])

  const accuracy = rhythmAccuracy(stats, notes.length)
  const progress = Math.min(100, (clock / chart.end) * 100)

  if (phase === 'ready') {
    return (
      <div className="fun-game">
        <GameHeader
          kicker="Rhythm Run"
          title="Pick a track."
          subtitle="Four lanes, four fingers. Keep your hands anchored on the home row."
          onExit={onExit}
          note={<><IconSparkles size={14} /> original synth only</>}
        />

        {error && <p className="game-error" role="alert">{error}</p>}

        <div className="rhythm-select">
          <div className="song-list">
            {SONGS.map((candidate) => {
              const candidateChart = buildChart(candidate)
              const candidateBest = store.arcade[songBestKey(candidate)]?.score ?? 0
              const active = candidate.id === song.id
              return (
                <button
                  type="button"
                  key={candidate.id}
                  className={active ? 'song-card active' : 'song-card'}
                  onClick={() => setSong(candidate)}
                  aria-pressed={active}
                >
                  <span className="song-art" style={{ background: candidate.accent }}>
                    <span>{candidate.difficulty}</span>
                  </span>
                  <span className="song-copy">
                    <strong>{candidate.title}</strong>
                    <span>{candidate.blurb}</span>
                    <small>
                      {candidate.bpm} bpm · {candidateChart.notes.length} notes ·{' '}
                      {Math.ceil(candidateChart.end / 1000)}s · best {candidateBest.toLocaleString()}
                    </small>
                  </span>
                  {active && <span className="song-check">selected</span>}
                </button>
              )
            })}
          </div>

          <aside className="game-side rhythm-guide">
            <div className="side-heading">
              <IconTarget size={16} /> This is fingering practice
            </div>
            <p>
              Every arrow belongs to one finger. A two-arrow jump asks both named fingers to land together; do not chase
              the right answer with the wrong finger.
            </p>
            <div className="finger-map">
              {LANES.map((lane) => {
                const finger = FINGER_INFO[lane.finger]
                return (
                  <div key={lane.key} className="finger-row">
                    <span className="finger-key" style={{ borderColor: finger.color }}>
                      {lane.key.toUpperCase()}
                    </span>
                    <span>
                      <strong>{finger.name}</strong>
                      <small>arrow {lane.arrow}</small>
                    </span>
                  </div>
                )
              })}
            </div>
            <p className="side-small">
              Best scores stay in this browser. The music is synthesized live; there is no recording or
              lyric from any commercial track.
            </p>
            <button type="button" className="play-btn wide" onClick={start}>
              <IconPlay size={15} /> Start {song.title}
            </button>
          </aside>
        </div>
      </div>
    )
  }

  return (
    <div className="fun-game">
      <p className="sr-only" aria-live="polite">
        {phase === 'done' && result
          ? `Run complete. ${result.score} points, ${result.accuracy.toFixed(1)} percent accuracy, ${result.maxCombo} max combo.`
          : ''}
      </p>
      <GameHeader
        kicker="Rhythm Run"
        title={song.title}
        subtitle={song.subtitle}
        onExit={onExit}
        controls={<>
          <button
            type="button"
            className="chip-btn"
            aria-pressed={muted}
            onClick={() => {
              setMuted((value) => {
                engineRef.current?.setMuted(!value)
                return !value
              })
            }}
          >
            Sound {muted ? 'off' : 'on'}
          </button>
          {phase === 'playing' ? (
            <button type="button" className="chip-btn" onClick={pause}>
              Pause
            </button>
          ) : null}
        </>}
      />

      <GameStats
        stats={[
          { label: 'Score', value: stats.score.toLocaleString() },
          { label: 'Combo', value: stats.combo },
          { label: 'Accuracy', value: `${accuracy.toFixed(1)}%` },
          { label: 'Best', value: Math.max(bestScore, stats.score).toLocaleString() },
        ]}
      />

      <GameProgress value={progress} />

      <div className="rhythm-body">
        <div className="rhythm-stage" role="group" aria-label="Rhythm track, D F J K lanes">
          <div className="rhythm-track">
            <div className="rhythm-lane-lines" aria-hidden="true">
              {LANES.map((lane) => <span key={lane.key} />)}
            </div>
            {notes.map((note, index) => {
              if (judgedRef.current[index]) return null
              const remaining = note.time - clock
              if (remaining > FALL_MS + 80 || remaining < -GOOD_MS) return null
              const top = 1 - remaining / FALL_MS
              return (
                <span
                  key={`${note.time}-${note.lane}`}
                  className={`rnote lane-${note.lane}`}
                  style={{
                    top: `${Math.max(-4, Math.min(104, top * 100))}%`,
                    left: `${note.lane * 25 + 12.5}%`,
                    background: laneColor(note.lane),
                  }}
                  aria-hidden="true"
                >
                  {LANES[note.lane].arrow}
                </span>
              )
            })}
            {clock < chart.first - FALL_MS && (
              <div className="rhythm-listen">LISTEN · HOME ROW READY</div>
            )}
            <div className="receptor-row" aria-hidden="true">
              {LANES.map((lane, index) => (
                <span
                  key={lane.key}
                  className={`receptor ${hitLane === index ? 'flash' : ''}`}
                  style={{ color: laneColor(index) }}
                >
                  {lane.arrow}
                </span>
              ))}
            </div>
            {feedback && (
              <div
                className={`judge-pop ${feedback.label === 'WRONG KEY' ? 'bad' : ''}`}
                role="status"
                aria-live="polite"
              >
                {feedback.label}
                {feedback.lane !== undefined && <small>lane {LANES[feedback.lane].key.toUpperCase()}</small>}
              </div>
            )}

            {phase === 'paused' && (
              <div className="game-overlay" ref={overlayRef} tabIndex={-1} role="group" aria-label="Paused">
                <div className="game-overlay-inner">
                  <span className="kicker">Paused</span>
                  <h2>Take a breath.</h2>
                  <p>Your fingers stay on D, F, J and K.</p>
                  <div className="overlay-actions">
                    <button type="button" className="play-btn" onClick={resume}>
                      <IconPlay size={14} /> Resume
                    </button>
                    <button type="button" className="text-btn" onClick={start}>Restart</button>
                    <button type="button" className="text-btn" onClick={quit}>Change song</button>
                  </div>
                </div>
              </div>
            )}

            {phase === 'done' && result && (
              <div
                className="game-overlay result-overlay"
                ref={overlayRef}
                tabIndex={-1}
                role="group"
                aria-label="Run results"
              >
                <div className="game-overlay-inner">
                  <GameResult
                    grade={rhythmGrade(result.accuracy, result.miss, result.stray)}
                    kicker={newBest ? 'New personal best' : 'Run complete'}
                    headline={`${result.score.toLocaleString()} points`}
                    stats={[
                      { label: 'accuracy', value: `${result.accuracy.toFixed(1)}%` },
                      { label: 'max combo', value: result.maxCombo },
                      { label: 'perfect', value: result.perfect },
                      { label: 'missed', value: result.miss },
                      { label: 'strays', value: result.stray },
                    ]}
                    note={
                      result.stray > 0
                        ? `${result.stray} stray key${result.stray === 1 ? '' : 's'}. Keep each finger on its own lane.`
                        : result.perfect + result.great + result.good === 0
                          ? 'No notes hit. Start with one lane and watch the receptor before adding speed.'
                          : 'No stray keys.'
                    }
                    actions={<>
                      <button type="button" className="play-btn" onClick={start}>
                        <IconPlay size={14} /> Play again
                      </button>
                      <button type="button" className="text-btn" onClick={quit}>Change song</button>
                    </>}
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        <aside className="rhythm-side">
          <div className="lane-guide">
            {LANES.map((lane, index) => {
              const finger = FINGER_INFO[lane.finger]
              return (
                <div
                  key={lane.key}
                  className={`lane-guide-row ${hitLane === index ? 'flash' : ''}`}
                >
                  <span className="lane-arrow" style={{ color: laneColor(index) }}>{lane.arrow}</span>
                  <span className="lane-keys">
                    <kbd style={{ borderColor: finger.color }}>{lane.key.toUpperCase()}</kbd>
                    <strong>{finger.name}</strong>
                  </span>
                </div>
              )
            })}
          </div>
          <p className="side-small">
            Hit the lane when its arrow reaches the line. Perfect ±{PERFECT_MS}ms · great ±{GREAT_MS}ms ·
            good ±{GOOD_MS}ms. Two-arrow jumps need both fingers together. A stray key costs {STRAY_PENALTY}
            points and counts against accuracy. Esc pauses.
          </p>
          <div className="live-counts">
            <span>PERFECT <b>{stats.perfect}</b></span>
            <span>GREAT <b>{stats.great}</b></span>
            <span>GOOD <b>{stats.good}</b></span>
            <span>MISS <b>{stats.miss}</b></span>
            <span>STRAY <b>{stats.stray}</b></span>
          </div>
        </aside>
      </div>
    </div>
  )
}
