import { useCallback, useEffect, useRef, useState } from 'react'
import { IconPlay, IconTarget, IconTrophy } from '../components/Icons'
import { KeyboardGuide } from '../components/KeyboardGuide'
import { FINGER_INFO, displayKey, fingerForChar } from '../lib/fingers'
import { recordArcadeRun, useStore } from '../lib/storage'
import { GameHeader, GameProgress, GameResult, GameStats } from './GameChrome'
import { resetFunScroll } from './reset'
import { accuracyPercent, streakPoints } from './scoring'

type Phase = 'ready' | 'playing' | 'done'

interface Drill {
  id: string
  title: string
  rhythm: string
  description: string
  sequence: string
}

interface FlowStats {
  score: number
  correct: number
  errors: number
  combo: number
  maxCombo: number
}

interface FlowRun {
  sequence: string
  pos: number
  stats: FlowStats
}

interface FlowResult extends FlowStats {
  accuracy: number
  drill: Drill
}

const DRILLS: Drill[] = [
  {
    id: 'anchor',
    title: 'Home row anchor',
    rhythm: '8 keys · 2 rounds',
    description: 'The warm-up. F and J are your bumps; let every other finger find its neighbour.',
    sequence: 'asdfjkl;',
  },
  {
    id: 'index',
    title: 'Index reaches',
    rhythm: '8 keys · 2 rounds',
    description: 'The index finger covers two home columns. Reach without moving the whole hand.',
    sequence: 'frfvjujm',
  },
  {
    id: 'middle',
    title: 'Middle control',
    rhythm: '8 keys · 2 rounds',
    description: 'Middle fingers travel up and down their own columns. Keep the adjacent fingers quiet.',
    sequence: 'dedc kik,',
  },
  {
    id: 'ring',
    title: 'Ring precision',
    rhythm: '8 keys · 2 rounds',
    description: 'The ring finger is the wild card. Slow down and hit the centre of each key.',
    sequence: 'swsx lol.',
  },
  {
    id: 'mixed',
    title: 'Full board flow',
    rhythm: '30 keys · 2 rounds',
    description: 'All ten fingers, every row. A longer guided loop for when the basics feel automatic.',
    sequence: 'qazwsxedcrfvtgbyhnujmik,ol.p;/',
  },
]

const ZERO: FlowStats = { score: 0, correct: 0, errors: 0, combo: 0, maxCombo: 0 }

function cleanSequence(drill: Drill): string {
  return drill.sequence.replace(/\s/g, '').repeat(2)
}

function newRun(drill: Drill): FlowRun {
  return { sequence: cleanSequence(drill), pos: 0, stats: { ...ZERO } }
}

function accuracyOf(stats: FlowStats): number {
  return accuracyPercent(stats.correct, stats.errors)
}

function gradeOf(accuracy: number): string {
  if (accuracy >= 99) return 'S'
  if (accuracy >= 95) return 'A'
  if (accuracy >= 88) return 'B'
  if (accuracy >= 75) return 'C'
  return 'D'
}

export function FingerFlow({ onExit }: { onExit: () => void }) {
  const store = useStore()
  const [drill, setDrill] = useState<Drill>(DRILLS[0])
  const [phase, setPhase] = useState<Phase>('ready')
  const [run, setRun] = useState<FlowRun>(() => newRun(DRILLS[0]))
  const [result, setResult] = useState<FlowResult | null>(null)
  const [newBest, setNewBest] = useState(false)
  const [errorFlash, setErrorFlash] = useState(false)
  const [successFlash, setSuccessFlash] = useState(false)

  const runRef = useRef(run)
  const resultRef = useRef<HTMLDivElement | null>(null)
  const endedRef = useRef(false)
  const flashTimer = useRef<number | null>(null)
  const successTimer = useRef<number | null>(null)

  const sync = useCallback((next: FlowRun) => {
    runRef.current = next
    setRun(next)
  }, [])

  const finish = useCallback(
    (finalStats?: FlowStats) => {
      if (endedRef.current) return
      endedRef.current = true
      const stats = finalStats ?? runRef.current.stats
      const accuracy = accuracyOf(stats)
      resetFunScroll()
      setPhase('done')
      setResult({ ...stats, accuracy, drill })
      try {
        setNewBest(recordArcadeRun(`flow:${drill.id}`, stats.score, accuracy, stats.maxCombo))
      } catch {
        setNewBest(false)
      }
    },
    [drill],
  )

  const start = useCallback(() => {
    const fresh = newRun(drill)
    runRef.current = fresh
    setRun(fresh)
    setResult(null)
    setNewBest(false)
    setErrorFlash(false)
    setSuccessFlash(false)
    endedRef.current = false
    resetFunScroll()
    setPhase('playing')
  }, [drill])

  useEffect(() => {
    if (phase === 'done') resultRef.current?.focus()
  }, [phase])

  useEffect(() => {
    return () => {
      if (flashTimer.current) window.clearTimeout(flashTimer.current)
      if (successTimer.current) window.clearTimeout(successTimer.current)
    }
  }, [])

  const flash = useCallback((kind: 'error' | 'success') => {
    if (kind === 'error') {
      setErrorFlash(true)
      if (flashTimer.current) window.clearTimeout(flashTimer.current)
      flashTimer.current = window.setTimeout(() => setErrorFlash(false), 180)
    } else {
      setSuccessFlash(true)
      if (successTimer.current) window.clearTimeout(successTimer.current)
      successTimer.current = window.setTimeout(() => setSuccessFlash(false), 160)
    }
  }, [])

  const acceptKey = useCallback(
    (char: string) => {
      if (phase !== 'playing' || endedRef.current) return
      const current = runRef.current
      const expected = current.sequence[current.pos]
      if (!expected) return
      if (char.toLowerCase() !== expected.toLowerCase()) {
        sync({
          ...current,
          stats: { ...current.stats, errors: current.stats.errors + 1, combo: 0 },
        })
        flash('error')
        return
      }

      const stats = { ...current.stats }
      stats.correct += 1
      stats.combo += 1
      stats.maxCombo = Math.max(stats.maxCombo, stats.combo)
      stats.score += streakPoints(stats.combo)
      const next = { ...current, pos: current.pos + 1, stats }
      sync(next)
      flash('success')
      if (next.pos >= next.sequence.length) finish(stats)
    },
    [finish, flash, phase, sync],
  )

  useEffect(() => {
    if (phase !== 'playing') return
    const onKey = (event: KeyboardEvent) => {
      if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return
      if (event.key === 'Escape') {
        event.preventDefault()
        finish()
        return
      }
      if (event.key === ' ' || event.key === 'Backspace' || event.key === 'Tab') return
      if (event.key.length !== 1) return
      event.preventDefault()
      acceptKey(event.key)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [acceptKey, finish, phase])

  const expected = run.sequence[run.pos]
  const finger = fingerForChar(expected)
  const fingerInfo = finger ? FINGER_INFO[finger] : null
  const progress = Math.min(100, (run.pos / Math.max(1, run.sequence.length)) * 100)

  if (phase === 'ready') {
    return (
      <div className="fun-game">
        <GameHeader
          kicker="Finger Flow"
          title="Slow is smooth."
          subtitle="A guided drill that names the correct finger for every single key."
          onExit={onExit}
          note={<><IconTarget size={14} /> technique first</>}
        />

        <div className="flow-ready">
          <section className="flow-card-list" aria-label="Choose a drill">
            {DRILLS.map((candidate) => {
              const candidateBest = store.arcade[`flow:${candidate.id}`]?.score ?? 0
              const active = candidate.id === drill.id
              return (
                <button
                  type="button"
                  key={candidate.id}
                  className={active ? 'drill-card active' : 'drill-card'}
                  onClick={() => setDrill(candidate)}
                  aria-pressed={active}
                >
                  <span className="drill-mark">{candidate.title.slice(0, 1)}</span>
                  <span className="drill-copy">
                    <strong>{candidate.title}</strong>
                    <span>{candidate.description}</span>
                    <small>{candidate.rhythm} · best {candidateBest.toLocaleString()}</small>
                  </span>
                </button>
              )
            })}
          </section>

          <aside className="game-side flow-side">
            <div className="side-heading"><IconTrophy size={16} /> Drill notes</div>
            <p>{drill.description}</p>
            <div className="finger-map">
              <div className="finger-row"><span className="finger-key">F</span><span><strong>left index</strong><small>home bump</small></span></div>
              <div className="finger-row"><span className="finger-key">J</span><span><strong>right index</strong><small>home bump</small></span></div>
              <div className="finger-row"><span className="finger-key">⌫</span><span><strong>no corrections</strong><small>type forward</small></span></div>
            </div>
            <button type="button" className="play-btn wide" onClick={start}>
              <IconPlay size={15} /> Start {drill.title}
            </button>
            <p className="side-small">No timer. Finish the sequence at your own pace. Esc ends early.</p>
          </aside>
        </div>
      </div>
    )
  }

  if (phase === 'done' && result) {
    return (
      <div className="fun-game">
        <GameHeader
          kicker={`Finger Flow · ${result.drill.title}`}
          title="Drill complete."
          onExit={onExit}
        />
        <div className="flow-result" ref={resultRef} tabIndex={-1} role="group" aria-label="Drill results">
          <GameResult
            live={
              <p className="sr-only" role="status">
                Drill complete. {result.correct} correct, {result.errors} mistakes, {result.accuracy.toFixed(0)} percent
                accuracy.
              </p>
            }
            grade={gradeOf(result.accuracy)}
            kicker={newBest ? 'New personal best' : result.correct === 0 ? 'Run ended' : 'Nice work'}
            headline={result.correct === 0 ? 'No keys hit' : `${result.accuracy.toFixed(0)}% clean`}
            stats={[
              { label: 'correct', value: result.correct },
              { label: 'mistakes', value: result.errors },
              { label: 'max streak', value: result.maxCombo },
              { label: 'score', value: result.score.toLocaleString() },
            ]}
            note={
              result.correct === 0
                ? 'No keys completed. Start with the home row and let the guide name the finger.'
                : result.errors === 0
                  ? 'A clean run. Keep the same posture when you speed up.'
                  : 'A mistake is data, not a failure. Notice which finger drifted, then run it again.'
            }
            actions={<>
              <button type="button" className="play-btn" onClick={start}><IconPlay size={14} /> Run it again</button>
              <button type="button" className="text-btn" onClick={() => { resetFunScroll(); setPhase('ready') }}>Choose drill</button>
            </>}
          />
        </div>
      </div>
    )
  }

  return (
    <div className="fun-game">
      <GameHeader
        kicker="Finger Flow"
        title={drill.title}
        subtitle={drill.rhythm}
        onExit={onExit}
        controls={<>
          <span className="time-chip">{run.pos} / {run.sequence.length}</span>
          <button type="button" className="chip-btn" onClick={() => finish()}>End</button>
        </>}
      />

      <GameStats
        stats={[
          { label: 'Correct', value: run.stats.correct },
          { label: 'Streak', value: run.stats.combo },
          { label: 'Mistakes', value: run.stats.errors },
          { label: 'Accuracy', value: `${accuracyOf(run.stats).toFixed(0)}%` },
        ]}
      />

      <GameProgress value={progress} />

      <div className="flow-play">
        <section className={`flow-stage ${errorFlash ? 'is-error' : ''} ${successFlash ? 'is-good' : ''}`} aria-label="Finger Flow drill">
          <div className="flow-next-label">type this key with your {fingerInfo?.name ?? 'correct finger'}</div>
          <div className="flow-key" aria-live="polite">{expected ? displayKey(expected) : '✓'}</div>
          <div className={`flow-finger ${fingerInfo ? 'has-color' : ''}`} style={fingerInfo ? { color: fingerInfo.color } : undefined}>
            <span className="finger-dot" style={fingerInfo ? { background: fingerInfo.color } : undefined} />
            {fingerInfo?.name ?? 'drill complete'}
          </div>
          <div className="flow-upcoming">
            <span>next</span>
            {run.sequence.slice(run.pos + 1, run.pos + 9).split('').map((char, index) => (
              <kbd key={`${char}-${index}`}>{displayKey(char)}</kbd>
            ))}
          </div>
          {errorFlash && <p className="flow-note" role="status">not that finger — try {fingerInfo?.name ?? 'the highlighted key'}</p>}
        </section>

        <aside className="flow-guide">
          <KeyboardGuide nextChar={expected} caption={`Finger guide · ${fingerInfo?.name ?? 'done'}`} />
          <p className="side-small">
            Keep your wrists level and let the named finger do the work. The highlight is a teaching cue,
            not a race.
          </p>
        </aside>
      </div>
    </div>
  )
}
