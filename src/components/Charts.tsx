import { useId } from 'react'

export interface ChartPoint {
  label: string
  value: number
}

const WIDTH = 720

function smoothPath(points: [number, number][]): string {
  if (points.length === 0) return ''
  if (points.length === 1) return `M ${points[0][0]} ${points[0][1]}`
  let path = `M ${points[0][0]} ${points[0][1]}`
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] ?? points[i]
    const p1 = points[i]
    const p2 = points[i + 1]
    const p3 = points[i + 2] ?? p2
    const t = 0.18
    const c1x = p1[0] + (p2[0] - p0[0]) * t
    const c1y = p1[1] + (p2[1] - p0[1]) * t
    const c2x = p2[0] - (p3[0] - p1[0]) * t
    const c2y = p2[1] - (p3[1] - p1[1]) * t
    path += ` C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`
  }
  return path
}

export function TrendChart({
  data,
  height = 190,
  unit = 'wpm',
  color = 'var(--accent)',
  fill = true,
  axis = true,
  markers = [],
  formatValue,
}: {
  data: ChartPoint[]
  height?: number
  unit?: string
  color?: string
  fill?: boolean
  axis?: boolean
  markers?: { index: number; label: string }[]
  formatValue?: (value: number) => string
}) {
  const rawId = useId()
  const gradientId = `kf-${rawId.replace(/[^a-zA-Z0-9]/g, '')}`
  const count = data.length
  const pad = { l: axis ? 40 : 6, r: axis ? 14 : 6, t: 22, b: axis ? 26 : 6 }
  const innerW = WIDTH - pad.l - pad.r
  const innerH = height - pad.t - pad.b
  const values = data.map((point) => point.value)
  const max = Math.max(1, ...values)
  const top = max * 1.12
  const x = (index: number) =>
    pad.l + (count <= 1 ? innerW / 2 : (index / (count - 1)) * innerW)
  const y = (value: number) => pad.t + innerH - (Math.max(0, value) / top) * innerH
  const pts: [number, number][] = data.map((point, index) => [x(index), y(point.value)])
  const line = smoothPath(pts)
  const area =
    count > 1
      ? `${line} L ${x(count - 1).toFixed(1)} ${pad.t + innerH} L ${x(0).toFixed(1)} ${pad.t + innerH} Z`
      : ''
  const tickValues = Array.from({ length: 5 }, (_, i) => (top * i) / 4)
  const labelIndices = Array.from(
    new Set(
      count <= 1 ? [0] : [0, Math.floor((count - 1) / 2), count - 1],
    ),
  )
  const fmt = formatValue ?? ((value: number) => String(Math.round(value)))

  return (
    <svg
      className="chart"
      viewBox={`0 0 ${WIDTH} ${height}`}
      role="img"
      aria-label={`${unit} chart, ${count} points: ${fmt(values[0] ?? 0)}–${fmt(
        values[count - 1] ?? 0,
      )}, peak ${fmt(max)}`}
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.26" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>

      {axis &&
        tickValues.map((value, index) => (
          <g key={index}>
            <line
              x1={pad.l}
              x2={WIDTH - pad.r}
              y1={y(value)}
              y2={y(value)}
              stroke="rgba(255,255,255,0.06)"
              strokeDasharray="2 7"
            />
            <text x={pad.l - 10} y={y(value) + 3.5} textAnchor="end" className="chart-label">
              {fmt(value)}
            </text>
          </g>
        ))}

      {fill && area && <path d={area} fill={`url(#${gradientId})`} />}

      <path d={line} fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round" />

      {count <= 30 &&
        data.map((point, index) => (
          <circle
            key={index}
            cx={x(index)}
            cy={y(point.value)}
            r={2.6}
            className="chart-dot"
            stroke={color}
          >
            <title>{`${point.label}: ${fmt(point.value)} ${unit}`}</title>
          </circle>
        ))}

      {markers.map((marker) => {
        const index = Math.min(count - 1, Math.max(0, marker.index))
        const point = data[index]
        if (!point) return null
        return (
          <g key={marker.label}>
            <line
              x1={x(index)}
              x2={x(index)}
              y1={pad.t}
              y2={pad.t + innerH}
              stroke="rgba(255,255,255,0.28)"
              strokeDasharray="3 5"
            />
            <circle cx={x(index)} cy={y(point.value)} r="3.4" fill={color} />
            <text
              x={x(index)}
              y={Math.max(12, y(point.value) - 10)}
              textAnchor="middle"
              className="chart-marker-label"
            >
              {marker.label}
            </text>
          </g>
        )
      })}

      {axis &&
        labelIndices.map((index) => {
          const point = data[index]
          if (!point) return null
          const anchor =
            index === 0 ? 'start' : index === count - 1 ? 'end' : 'middle'
          return (
            <text
              key={`x-${index}`}
              x={x(index)}
              y={height - 7}
              textAnchor={anchor}
              className="chart-label"
            >
              {point.label}
            </text>
          )
        })}
    </svg>
  )
}

export function Donut({
  slices,
  center,
  sub,
  size = 200,
  thickness = 22,
}: {
  slices: { label: string; value: number; color: string }[]
  center: string
  sub?: string
  size?: number
  thickness?: number
}) {
  const total = slices.reduce((sum, slice) => sum + slice.value, 0)
  const radius = (size - thickness) / 2
  const circumference = 2 * Math.PI * radius
  const gap = total > 1 ? 3.5 : 0
  let offset = 0

  return (
    <div className="donut" style={{ width: size, height: size }}>
      <svg viewBox={`0 0 ${size} ${size}`} className="donut-svg" role="img" aria-label="Runs by language">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="rgba(255,255,255,0.055)"
          strokeWidth={thickness}
        />
        {slices.map((slice) => {
          const length = total > 0 ? (slice.value / total) * circumference : 0
          const dash = Math.max(0.5, length - gap)
          const element = (
            <circle
              key={slice.label}
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke={slice.color}
              strokeWidth={thickness}
              strokeDasharray={`${dash} ${circumference - dash}`}
              strokeDashoffset={-offset}
              transform={`rotate(-90 ${size / 2} ${size / 2})`}
            >
              <title>{`${slice.label}: ${slice.value} runs`}</title>
            </circle>
          )
          offset += length
          return element
        })}
      </svg>
      <div className="donut-center">
        <b>{center}</b>
        {sub && <span>{sub}</span>}
      </div>
    </div>
  )
}
