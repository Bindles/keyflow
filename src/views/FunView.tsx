import { useState } from 'react'
import { IconArrowRight, IconBolt, IconSparkles, IconTarget, IconTrophy } from '../components/Icons'
import { useStore } from '../lib/storage'
import type { View } from '../lib/types'
import { FingerFlow } from '../fun/FingerFlow'
import { RhythmGame } from '../fun/RhythmGame'
import { resetFunScroll } from '../fun/reset'
import { SONGS, songBestKey } from '../fun/songs'
import { WordRush } from '../fun/WordRush'
import '../fun/fun.css'

type Mode = 'hub' | 'rhythm' | 'words' | 'fingers'

export function FunView({ onNavigate }: { onNavigate: (view: View) => void }) {
  const store = useStore()
  const [mode, setMode] = useState<Mode>('hub')

  const openMode = (next: Mode) => {
    setMode(next)
    resetFunScroll()
  }
  const backToHub = () => {
    setMode('hub')
    resetFunScroll()
  }

  if (mode === 'rhythm') return <RhythmGame onExit={backToHub} />
  if (mode === 'words') return <WordRush onExit={backToHub} />
  if (mode === 'fingers') return <FingerFlow onExit={backToHub} />

  const rhythmBest = Math.max(
    0,
    ...SONGS.map((song) => store.arcade[songBestKey(song)]?.score ?? 0),
  )
  const wordBest = store.arcade['words:rush']?.score ?? 0
  const flowBest = Math.max(
    0,
    ...Object.entries(store.arcade)
      .filter(([key]) => key.startsWith('flow:'))
      .map(([, value]) => value.score),
  )

  return (
    <section className="fun">
      <div className="fun-hero">
        <div>
          <span className="kicker">The fun section</span>
          <h1>
            Play. <span>Type better.</span>
          </h1>
          <p>
            Three small arcade games that train the same home-row habits as the course. No accounts,
            no downloads, no dead time between runs.
          </p>
        </div>
        <div className="fun-hero-mark" aria-hidden="true">
          <span>D</span><span>F</span><span>J</span><span>K</span>
          <small>home row</small>
        </div>
      </div>

      <div className="fun-grid">
        <article className="fun-card fun-rhythm">
          <button
            type="button"
            className="fun-card-hit"
            aria-label="Play Rhythm Run"
            onClick={() => openMode('rhythm')}
          />
          <div className="fun-card-top">
            <span className="fun-icon"><IconSparkles size={20} /></span>
            <span className="fun-tag">FFR-style</span>
          </div>
          <div>
            <h2>Rhythm Run</h2>
            <p>
              Falling arrows, synthesised songs, and four lanes tied to <b>D F J K</b>. Hit the right
              arrow with the right finger.
            </p>
          </div>
          <div className="fun-card-bottom">
            <span>{SONGS.length} original songs</span>
            <span className="fun-go">Best {rhythmBest.toLocaleString()} <IconArrowRight size={14} /></span>
          </div>
        </article>

        <article className="fun-card fun-words">
          <button
            type="button"
            className="fun-card-hit"
            aria-label="Play Word Rush"
            onClick={() => openMode('words')}
          />
          <div className="fun-card-top">
            <span className="fun-icon"><IconBolt size={20} /></span>
            <span className="fun-tag">50 seconds</span>
          </div>
          <div>
            <h2>Word Rush</h2>
            <p>
              One word at a time, one finger at a time. Build a streak, lock words with space, and keep
              the clock honest.
            </p>
          </div>
          <div className="fun-card-bottom">
            <span>Finger hint on every key</span>
            <span className="fun-go">Best {wordBest.toLocaleString()} <IconArrowRight size={14} /></span>
          </div>
        </article>

        <article className="fun-card fun-flow">
          <button
            type="button"
            className="fun-card-hit"
            aria-label="Play Finger Flow"
            onClick={() => openMode('fingers')}
          />
          <div className="fun-card-top">
            <span className="fun-icon"><IconTarget size={20} /></span>
            <span className="fun-tag">No timer</span>
          </div>
          <div>
            <h2>Finger Flow</h2>
            <p>
              A quiet, guided drill for the finger that is supposed to press the key. Slow it down until
              the movement is automatic.
            </p>
          </div>
          <div className="fun-card-bottom">
            <span>5 guided drills</span>
            <span className="fun-go">Best {flowBest.toLocaleString()} <IconArrowRight size={14} /></span>
          </div>
        </article>
      </div>

      <div className="fun-lesson">
        <div className="fun-lesson-copy">
          <span className="kicker">Learning by stealth</span>
          <h2>Every game is a typing lesson wearing a costume.</h2>
          <p>
            The rhythm lanes are deliberately limited to the four home-row fingers. That is the
            constraint that turns a rhythm game into practice: the chart cannot ask your pinky to do
            your index finger's job.
          </p>
        </div>
        <div className="fun-lesson-points">
          <div><span><IconTrophy size={15} /> Rhythm</span><p>Timing, accuracy and clean lane changes.</p></div>
          <div><span><IconBolt size={15} /> Rush</span><p>Word-level flow and a habit of looking ahead.</p></div>
          <div><span><IconTarget size={15} /> Flow</span><p>One correct finger at a time, with no clock pressure.</p></div>
        </div>
      </div>

      <div className="fun-foot">
        <p>
          <b>Physical keyboard only.</b> Scores live in this browser, alongside your course progress.
          The rhythm tracks are original live-synthesised arrangements; no commercial recording or lyrics
          ship with Keyflow.
        </p>
        <button type="button" className="text-btn" onClick={() => onNavigate('course')}>
          Back to the course <IconArrowRight size={14} />
        </button>
      </div>
    </section>
  )
}
