import { memo } from 'react'
import type { CSSProperties } from 'react'
import type { KeyDelta } from '../lib/typing'
import type { Finger } from '../lib/fingers'
import {
  FINGER_INFO,
  KEY_ROWS,
  displayKey,
  fingerForChar,
  keyAccuracy,
  shiftSideForChar,
} from '../lib/fingers'

const FINGER_HEIGHTS: Record<string, number> = {
  pinky: 22,
  ring: 30,
  middle: 37,
  index: 33,
  thumb: 16,
}

const HAND_FINGERS: Record<'left' | 'right', readonly string[]> = {
  left: ['pinky', 'ring', 'middle', 'index', 'thumb'],
  right: ['thumb', 'index', 'middle', 'ring', 'pinky'],
}

function keyMatches(label: string, shift: string | undefined, char: string | undefined): boolean {
  if (!char) return false
  if (label === char) return true
  if (shift === char) return true
  if ((char === '\n' || char === 'enter') && label === 'enter') return true
  if ((char === '\t' || char === 'tab') && label === 'tab') return true
  if (label.length === 1 && char.length === 1 && label.toLowerCase() === char.toLowerCase()) {
    return true
  }
  return false
}

function heatStyle(accuracy: number) {
  const hue = Math.max(0, Math.min(120, accuracy * 1.2))
  return {
    background: `hsla(${hue}, 72%, 55%, 0.22)`,
    borderColor: `hsla(${hue}, 72%, 60%, 0.45)`,
  }
}

interface KeyCapProps {
  label: string
  shift?: string
  finger: Finger
  wide?: number
  bump?: boolean
  muted?: boolean
  active: boolean
  accuracy?: number
}

function KeyCapView({ label, shift, finger, wide, bump, muted, active, accuracy }: KeyCapProps) {
  const shown = label === 'backspace' ? 'bksp' : label
  const shiftLabel = shift && shift !== label.toUpperCase() ? shift : ''
  const info = FINGER_INFO[finger]
  // In the heat map the tint is the only encoding, so each key carries its
  // accuracy as an accessible name instead of relying on colour.
  const style = {
    flexGrow: wide ?? 1,
    flexBasis: `${(wide ?? 1) * 34}px`,
    '--fc': info.color,
    ...(accuracy !== undefined ? heatStyle(accuracy) : undefined),
  } as CSSProperties
  return (
    <span
      className={['kkey', muted ? 'muted' : '', bump ? 'bump' : '', active ? 'next' : '']
        .filter(Boolean)
        .join(' ')}
      style={style}
      role={accuracy !== undefined ? 'img' : undefined}
      aria-label={accuracy !== undefined ? `${label} ${Math.round(accuracy)}%` : undefined}
      title={`${label}${shift ? ` / ${shift}` : ''} · ${info.name}${accuracy !== undefined ? ` · ${Math.round(accuracy)}%` : ''}`}
    >
      {shiftLabel && <em>{shiftLabel}</em>}
      {shown}
    </span>
  )
}

const KeyCap = memo(KeyCapView)

function HandView({ hand, activeFinger }: { hand: 'left' | 'right'; activeFinger: Finger | null }) {
  return (
    <div className={`hand ${hand}`}>
      <span className="hand-label">{hand}</span>
      <div className="hand-fingers">
        {HAND_FINGERS[hand].map((short) => {
          const id = `${hand[0]}-${short}` as Finger
          const info = FINGER_INFO[id]
          return (
            <i
              key={id}
              className={activeFinger === id ? 'on' : ''}
              style={{
                '--fc': info.color,
                height: `${FINGER_HEIGHTS[short]}px`,
              } as CSSProperties}
              title={info.name}
            />
          )
        })}
      </div>
    </div>
  )
}

const Hand = memo(HandView)

export function KeyboardGuide({
  nextChar,
  keys,
  heat = false,
  showHands = true,
  caption,
}: {
  nextChar?: string
  keys?: Record<string, KeyDelta>
  heat?: boolean
  showHands?: boolean
  caption?: string
}) {
  const activeFinger = fingerForChar(nextChar)
  const shiftSide = shiftSideForChar(nextChar)
  const shiftFinger: Finger | null =
    shiftSide === 'left' ? 'l-pinky' : shiftSide === 'right' ? 'r-pinky' : null
  const accuracy = heat && keys ? keyAccuracy(keys) : null
  const finger = activeFinger ? FINGER_INFO[activeFinger] : null

  return (
    <div className={heat ? 'kguide heat' : 'kguide'}>
      {heat ? (
        <div className="kguide-top">
          <span className="kguide-title">Finger map</span>
          <span className="kguide-legend">
            <i className="cold" />
            shaky
            <i className="warm" />
            solid
            <i className="hot" />
            clean
          </span>
        </div>
      ) : (
        <div className="kguide-top">
          <span className="kguide-title">
            {caption ??
              (finger && nextChar
                ? `Use your ${finger.name} for "${displayKey(nextChar)}"`
                : 'Finger guide')}
          </span>
          {finger && (
            <span className="kguide-finger" style={{ color: finger.color }}>
              <i style={{ background: finger.color }} />
              {finger.name}
            </span>
          )}
        </div>
      )}

      <div className="kboard" aria-hidden={heat ? undefined : 'true'}>
        {KEY_ROWS.map((row, rowIndex) => (
          <div className="krow" key={rowIndex}>
            {row.map((key, keyIndex) => {
              const isNext =
                !heat &&
                (keyMatches(key.label, key.shift, nextChar) ||
                  (key.label === 'shift' && shiftFinger === key.finger))
              return (
                <KeyCap
                  key={`${rowIndex}-${keyIndex}-${key.label}`}
                  label={key.label}
                  shift={key.shift}
                  finger={key.finger}
                  wide={key.wide}
                  bump={key.bump}
                  muted={key.muted}
                  active={isNext}
                  accuracy={accuracy?.get(key.label)}
                />
              )
            })}
          </div>
        ))}
        <div className="krow krow-space">
          <span
            className={`kkey space ${nextChar === ' ' ? 'next' : ''}`}
            style={{ '--fc': FINGER_INFO['l-thumb'].color } as CSSProperties}
          >
            space
          </span>
        </div>
      </div>

      {showHands && !heat && (
        <div className="hands">
          {(['left', 'right'] as const).map((hand) => (
            <Hand key={hand} hand={hand} activeFinger={activeFinger} />
          ))}
        </div>
      )}
    </div>
  )
}
