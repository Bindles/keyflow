import { useCallback, useEffect, useRef, useState } from 'react'
import { IconBolt, IconPlay, IconTarget, IconTrophy } from '../components/Icons'
import { FINGER_INFO, fingerForChar } from '../lib/fingers'
import { recordArcadeRun, useStore } from '../lib/storage'
import { GameHeader, GameProgress, GameResult, GameStats } from './GameChrome'
import { resetFunScroll } from './reset'
import { accuracyPercent, streakPoints } from './scoring'

type Phase = 'ready' | 'playing' | 'done'

interface WordStats {
  score: number
  chars: number
  errors: number
  words: number
  combo: number
  maxCombo: number
}

interface RunState {
  words: string[]
  index: number
  pos: number
  stats: WordStats
}

interface Result extends WordStats {
  accuracy: number
  seconds: number
}

const DURATION_MS = 50_000

const WORD_POOL = [
  'type', 'flow', 'key', 'home', 'row', 'finger', 'rhythm', 'light', 'quick', 'smile',
  'focus', 'sound', 'arrow', 'space', 'return', 'little', 'happy', 'bright', 'music', 'pulse',
  'clean', 'sharp', 'steady', 'stream', 'warm', 'play', 'dance', 'beat', 'joy', 'move',
  'under', 'over', 'every', 'word', 'line', 'craft', 'touch', 'press', 'spring', 'spark',
  'climb', 'float', 'drift', 'bloom', 'glide', 'swift', 'quiet', 'vivid', 'fresh', 'ready',
  'hand', 'finger', 'keyboard', 'rhythm', 'practice', 'progress', 'simple', 'better', 'daily',
  'gentle', 'strong', 'little', 'second', 'minute', 'moment', 'little', 'wonder', 'travel',
]

const ZERO: WordStats = { score: 0, chars: 0, errors: 0, words: 0, combo: 0, maxCombo: 0 }

function shuffledWords(): string[] {
  const pool = [...WORD_POOL]
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[pool[i], pool[j]] = [pool[j], pool[i]]
  }
  return pool.slice(0, 60)
}

function nextRun(): RunState {
  return { words: shuffledWords(), index: 0, pos: 0, stats: { ...ZERO } }
}

function accuracyOf(stats: WordStats): number {
  return accuracyPercent(stats.chars, stats.errors)
}

export function WordRush({ onExit }: { onExit: () => void }) {
  const store = useStore()
  const best = store.arcade['words:rush']?.score ?? 0
  const [phase, setPhase] = useState<Phase>('ready')
  const [run, setRun] = useState<RunState>(nextRun)
  const [result, setResult] = useState<Result | null>(null)
  const [msLeft, setMsLeft] = useState(DURATION_MS)
  const [errorFlash, setErrorFlash] = useState(false)
  const [wordFlash, setWordFlash] = useState(false)
  const [newBest, setNewBest] = useState(false)

  const runRef = useRef(run)
  const resultRef = useRef<HTMLDivElement | null>(null)
  const startedAtRef = useRef(0)
  const hiddenAtRef = useRef(0)
  const endedRef = useRef(false)
  const flashTimer = useRef<number | null>(null)

  const sync = useCallback((next: RunState) => {
    runRef.current = next
    setRun(next)
  }, [])

  const finish = useCallback(() => {
    if (endedRef.current) return
    endedRef.current = true
    const final = runRef.current.stats
    const accuracy = accuracyOf(final)
    const seconds = Math.min(DURATION_MS, performance.now() - startedAtRef.current) / 1000
    resetFunScroll()
    setPhase('done')
    setMsLeft(0)
    setResult({ ...final, accuracy, seconds })
    try {
      setNewBest(recordArcadeRun('words:rush', final.score, accuracy, final.maxCombo))
    } catch {
      setNewBest(false)
    }
  }, [])

  const start = useCallback(() => {
    const fresh = nextRun()
    runRef.current = fresh
    setRun(fresh)
    setResult(null)
    setNewBest(false)
    setErrorFlash(false)
    setWordFlash(false)
    setMsLeft(DURATION_MS)
    endedRef.current = false
    startedAtRef.current = performance.now()
    hiddenAtRef.current = document.hidden ? startedAtRef.current : 0
    resetFunScroll()
    setPhase('playing')
  }, [])

  useEffect(() => {
    if (phase === 'done') resultRef.current?.focus()
  }, [phase])

  useEffect(() => {
    if (phase !== 'playing') return
    const id = window.setInterval(() => {
      if (document.hidden) return
      const left = Math.max(0, DURATION_MS - (performance.now() - startedAtRef.current))
      setMsLeft(left)
      if (left <= 0) finish()
    }, 100)
    return () => window.clearInterval(id)
  }, [finish, phase])

  // A background tab should not consume the run. Freeze the clock while hidden
  // and shift the run's start by exactly the hidden duration when it returns.
  useEffect(() => {
    if (phase !== 'playing') return
    const onVisibility = () => {
      if (document.hidden) {
        hiddenAtRef.current = performance.now()
      } else if (hiddenAtRef.current) {
        startedAtRef.current += performance.now() - hiddenAtRef.current
        hiddenAtRef.current = 0
      }
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [phase])

  useEffect(() => {
    return () => {
      if (flashTimer.current) window.clearTimeout(flashTimer.current)
    }
  }, [])

  const flash = useCallback((kind: 'error' | 'word') => {
    if (kind === 'error') {
      setErrorFlash(true)
      if (flashTimer.current) window.clearTimeout(flashTimer.current)
      flashTimer.current = window.setTimeout(() => setErrorFlash(false), 180)
    } else {
      setWordFlash(true)
      if (flashTimer.current) window.clearTimeout(flashTimer.current)
      flashTimer.current = window.setTimeout(() => setWordFlash(false), 260)
    }
  }, [])

  const acceptChar = useCallback(
    (char: string) => {
      if (phase !== 'playing' || endedRef.current) return
      const current = runRef.current
      const target = current.words[current.index]
      if (!target) return
      if (current.pos >= target.length) {
        flash('error')
        return
      }
      if (char.toLowerCase() !== target[current.pos]) {
        const next = {
          ...current,
          stats: {
            ...current.stats,
            errors: current.stats.errors + 1,
            combo: 0,
          },
        }
        sync(next)
        flash('error')
        return
      }

      const stats = { ...current.stats }
      stats.chars += 1
      stats.combo += 1
      stats.maxCombo = Math.max(stats.maxCombo, stats.combo)
      stats.score += streakPoints(stats.combo)
      sync({ ...current, pos: current.pos + 1, stats })
    },
    [flash, phase, sync],
  )

  const submitWord = useCallback(() => {
    if (phase !== 'playing' || endedRef.current) return
    const current = runRef.current
    const target = current.words[current.index]
    if (!target) return
    if (current.pos < target.length) {
      sync({
        ...current,
        stats: { ...current.stats, errors: current.stats.errors + 1, combo: 0 },
      })
      flash('error')
      return
    }

    const stats = { ...current.stats }
    stats.words += 1
    stats.score += 30 + target.length * 3
    const nextIndex = (current.index + 1) % current.words.length
    sync({ ...current, index: nextIndex, pos: 0, stats })
    flash('word')
  }, [flash, phase, sync])

  useEffect(() => {
    if (phase !== 'playing') return
    const onKey = (event: KeyboardEvent) => {
      if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return
      if (event.key === 'Escape') {
        event.preventDefault()
        finish()
        return
      }
      if (event.key === ' ') {
        event.preventDefault()
        submitWord()
        return
      }
      if (event.key === 'Backspace' || event.key === 'Tab') return
      if (event.key.length !== 1) return
      event.preventDefault()
      acceptChar(event.key)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [acceptChar, finish, phase, submitWord])

  const target = run.words[run.index] ?? ''
  const typed = target.slice(0, run.pos)
  const activeChar = target[run.pos]
  const rest = target.slice(run.pos + 1)
  const finger = fingerForChar(activeChar)
  const fingerInfo = finger ? FINGER_INFO[finger] : null
  const timeSeconds = Math.ceil(msLeft / 1000)

  if (phase === 'ready') {
    return (
      <div className="fun-game">
        <GameHeader
          kicker="Word Rush"
          title="Fifty seconds of momentum."
          subtitle="Type the word, press space to lock it in, and let the combo climb."
          onExit={onExit}
          note={<><IconBolt size={14} /> no downloads</>}
        />

        <div className="rush-ready">
          <div className="rush-card">
            <div className="rush-ready-icon"><IconBolt size={24} /></div>
            <h2>Small words. Fast fingers.</h2>
            <p>
              You have <strong>50 seconds</strong>. Correct letters build your streak. Mistakes reset it.
              Lock a completed word with <kbd>space</kbd> to bank the word bonus.
            </p>
            <div className="rule-grid">
              <span><b>+10</b> per letter</span>
              <span><b>+30</b> word bonus</span>
              <span><b>+2</b> per 10 streak</span>
            </div>
            <button type="button" className="play-btn" onClick={start}>
              <IconPlay size={15} /> Start rush
            </button>
            <p className="side-small">Best {best.toLocaleString()} · results stay in this browser.</p>
          </div>
          <aside className="game-side">
            <div className="side-heading"><IconTarget size={16} /> Finger first</div>
            <p>
              The next key and the finger that owns it are shown during the run. Type with the correct
              finger, not just the right letter.
            </p>
            <div className="finger-map">
              <div className="finger-row"><span className="finger-key">F</span><span><strong>left index</strong><small>home key</small></span></div>
              <div className="finger-row"><span className="finger-key">J</span><span><strong>right index</strong><small>home key</small></span></div>
              <div className="finger-row"><span className="finger-key">D</span><span><strong>left middle</strong><small>one key left</small></span></div>
              <div className="finger-row"><span className="finger-key">K</span><span><strong>right middle</strong><small>one key right</small></span></div>
            </div>
            <p className="side-small">Esc ends a run early. Physical keyboard only.</p>
          </aside>
        </div>
      </div>
    )
  }

  return (
    <div className="fun-game">
      <p className="sr-only" aria-live="polite">
        {phase === 'done' && result
          ? `Run complete. ${result.score} points, ${result.words} words, ${result.accuracy.toFixed(0)} percent accuracy.`
          : ''}
      </p>
      <GameHeader
        kicker="Word Rush"
        title="Keep it moving."
        onExit={onExit}
        controls={<>
          <span className="time-chip"><IconBolt size={13} /> {timeSeconds}s</span>
          {phase === 'playing' && (
            <button type="button" className="chip-btn" onClick={finish}>End run</button>
          )}
        </>}
      />

      <GameStats
        stats={[
          { label: 'Score', value: run.stats.score.toLocaleString() },
          { label: 'Words', value: run.stats.words },
          { label: 'Streak', value: run.stats.combo },
          { label: 'Accuracy', value: `${accuracyOf(run.stats).toFixed(0)}%` },
        ]}
      />

      <GameProgress value={(msLeft / DURATION_MS) * 100} />

      <div className="rush-body">
        <section className={`rush-stage ${errorFlash ? 'error' : ''}`} aria-label="Word Rush game">
          {phase === 'done' && result ? (
            <div className="rush-result" ref={resultRef} tabIndex={-1} role="group" aria-label="Run results">
              <GameResult
                grade={result.accuracy >= 97 ? 'S' : result.accuracy >= 90 ? 'A' : result.accuracy >= 80 ? 'B' : 'C'}
                kicker={newBest ? 'New personal best' : 'Time'}
                headline={`${result.score.toLocaleString()} points`}
                stats={[
                  { label: 'words', value: result.words },
                  { label: 'accuracy', value: `${result.accuracy.toFixed(0)}%` },
                  { label: 'best streak', value: result.maxCombo },
                  { label: 'played', value: `${Math.round(result.seconds)}s` },
                ]}
                note={`Best ${Math.max(best, result.score).toLocaleString()} · every run is saved locally.`}
                actions={<>
                  <button type="button" className="play-btn" onClick={start}><IconPlay size={14} /> Rush again</button>
                  <button type="button" className="text-btn" onClick={onExit}>All games</button>
                </>}
              />
            </div>
          ) : (
            <>
              <div className="rush-label">
                <span>word {run.stats.words + 1}</span>
                <span className={wordFlash ? 'rush-flash' : ''}>space to lock in</span>
              </div>
              <div className="word-line">
                <span className="word-done">{typed}</span>
                {activeChar ? (
                  <span className={`word-now ${errorFlash ? 'bad' : ''}`}>{activeChar}</span>
                ) : (
                  <span className="word-complete">✓</span>
                )}
                <span className="word-rest">{rest}</span>
              </div>
              <div className="word-under">
                {activeChar && fingerInfo ? (
                  <span className="finger-chip">
                    <span className="finger-dot" style={{ background: fingerInfo.color }} />
                    next: <b>{activeChar}</b> · {fingerInfo.name}
                  </span>
                ) : (
                  <span className="finger-chip ready">press <kbd>space</kbd> to lock in</span>
                )}
              </div>
              <div className="next-words">
                <span>next</span>
                {run.words.slice(run.index + 1, run.index + 4).map((word, i) => (
                  <b key={`${word}-${i}`}>{word}</b>
                ))}
              </div>
              {errorFlash && <p className="rush-error-note" role="status">wrong key — try the finger on the home row</p>}
            </>
          )}
        </section>

        <aside className="game-side">
          <div className="side-heading"><IconTrophy size={16} /> Run details</div>
          <div className="live-counts">
            <span>CHARACTERS <b>{run.stats.chars}</b></span>
            <span>MISTAKES <b>{run.stats.errors}</b></span>
            <span>BEST SCORE <b>{Math.max(best, run.stats.score).toLocaleString()}</b></span>
          </div>
          <p className="side-small">
            Letters count as soon as you type them. Mistakes do not erase progress; they only break the
            streak. Use the same finger that owns the key.
          </p>
        </aside>
      </div>
    </div>
  )
}
