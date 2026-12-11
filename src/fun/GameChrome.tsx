import type { ReactNode } from 'react'
import { IconArrowLeft } from '../components/Icons'

export interface GameStat {
  label: string
  value: ReactNode
}

interface GameHeaderBase {
  kicker: ReactNode
  title: ReactNode
  subtitle?: ReactNode
  onExit: () => void
}

type GameHeaderProps = GameHeaderBase &
  (
    | { note: ReactNode; controls?: never }
    | { controls: ReactNode; note?: never }
    | { note?: never; controls?: never }
  )

/** The common game bar: exit, title block, and one right-hand slot. */
export function GameHeader({ kicker, title, subtitle, onExit, note, controls }: GameHeaderProps) {
  return (
    <div className="game-top">
      <button type="button" className="text-btn" onClick={onExit}>
        <IconArrowLeft size={15} /> All games
      </button>
      <div>
        <span className="kicker">{kicker}</span>
        <h1>{title}</h1>
        {subtitle ? <p className="game-sub">{subtitle}</p> : null}
      </div>
      {note ? (
        <span className="game-top-note">{note}</span>
      ) : controls ? (
        <div className="game-controls">{controls}</div>
      ) : null}
    </div>
  )
}

export function GameStats({ stats }: { stats: GameStat[] }) {
  return (
    <div className="game-stats">
      {stats.map((stat) => (
        <div key={stat.label}>
          <span>{stat.label}</span>
          <strong>{stat.value}</strong>
        </div>
      ))}
    </div>
  )
}

export function GameProgress({ value }: { value: number }) {
  // Defensive guard only; every game supplies a 0–100 value.
  const clamped = Math.max(0, Math.min(100, value))
  return (
    <div className="game-progress" aria-hidden="true">
      <span style={{ transform: `scaleX(${clamped / 100})` }} />
    </div>
  )
}

interface GameResultProps {
  grade: string
  kicker: ReactNode
  headline: ReactNode
  stats: GameStat[]
  note?: ReactNode
  actions: ReactNode
  live?: ReactNode
}

/** Grade, summary and actions. Each game owns its surrounding panel/overlay. */
export function GameResult({ grade, kicker, headline, stats, note, actions, live }: GameResultProps) {
  return (
    <>
      {live}
      <span className="result-grade">{grade}</span>
      <span className="kicker">{kicker}</span>
      <h2>{headline}</h2>
      <div className="result-grid">
        {stats.map((stat) => (
          <span key={stat.label}>
            <b>{stat.value}</b> {stat.label}
          </span>
        ))}
      </div>
      {note ? <p className="side-small">{note}</p> : null}
      <div className="overlay-actions">{actions}</div>
    </>
  )
}
