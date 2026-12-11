interface IconProps {
  size?: number
}

function frame(size: number) {
  return {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.7,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true,
  }
}

export function IconBolt({ size = 18 }: IconProps) {
  return (
    <svg {...frame(size)}>
      <path d="M13 2 4.5 13.5H11l-1 8.5 9-12h-6.5L13 2Z" />
    </svg>
  )
}

export function IconChart({ size = 18 }: IconProps) {
  return (
    <svg {...frame(size)}>
      <path d="M4 20V6M4 20h16" />
      <path d="M8 16v-4M12 16V8M16 16v-6M20 16v-2" />
    </svg>
  )
}

export function IconClock({ size = 18 }: IconProps) {
  return (
    <svg {...frame(size)}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </svg>
  )
}

export function IconTarget({ size = 18 }: IconProps) {
  return (
    <svg {...frame(size)}>
      <circle cx="12" cy="12" r="8.5" />
      <circle cx="12" cy="12" r="4" />
      <path d="M12 12h.01" />
    </svg>
  )
}

export function IconStar({ size = 16, filled = false }: IconProps & { filled?: boolean }) {
  return (
    <svg {...frame(size)} fill={filled ? 'currentColor' : 'none'}>
      <path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8L3.5 9.7l5.9-.9L12 3.5Z" />
    </svg>
  )
}

export function IconBook({ size = 18 }: IconProps) {
  return (
    <svg {...frame(size)}>
      <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15.5H6.5A2.5 2.5 0 0 0 4 21V5.5Z" />
      <path d="M4 18.5A2.5 2.5 0 0 1 6.5 16H20M8 7h8M8 11h6" />
    </svg>
  )
}

export function IconFlame({ size = 16 }: IconProps) {
  return (
    <svg {...frame(size)}>
      <path d="M12 3s5 4.2 5 9a5 5 0 0 1-10 0c0-2 1-3.5 2-4.5 0 2 1 3 2 3 1.5 0 2-2 1-7.5Z" />
    </svg>
  )
}

export function IconLock({ size = 14 }: IconProps) {
  return (
    <svg {...frame(size)}>
      <rect x="5" y="10" width="14" height="10" rx="2" />
      <path d="M8 10V7a4 4 0 0 1 8 0v3" />
    </svg>
  )
}

export function IconCheck({ size = 14 }: IconProps) {
  return (
    <svg {...frame(size)}>
      <path d="m4.5 12.5 5 5 10-11" />
    </svg>
  )
}

export function IconPlay({ size = 14 }: IconProps) {
  return (
    <svg {...frame(size)} fill="currentColor">
      <path d="M8 5.5v13l10-6.5-10-6.5Z" />
    </svg>
  )
}

export function IconArrowLeft({ size = 15 }: IconProps) {
  return (
    <svg {...frame(size)}>
      <path d="M20 12H5M11 6l-6 6 6 6" />
    </svg>
  )
}

export function IconSparkles({ size = 16 }: IconProps) {
  return (
    <svg {...frame(size)}>
      <path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1" />
    </svg>
  )
}

export function IconTrophy({ size = 16 }: IconProps) {
  return (
    <svg {...frame(size)}>
      <path d="M8 4h8v4a4 4 0 0 1-8 0V4Z" />
      <path d="M8 6H5v1.5A3.5 3.5 0 0 0 8.5 11M16 6h3v1.5a3.5 3.5 0 0 1-3.5 3.5" />
      <path d="M12 12v4M8.5 20h7M10 20v-2.5h4V20" />
    </svg>
  )
}

export function IconArrowRight({ size = 16 }: IconProps) {
  return (
    <svg {...frame(size)}>
      <path d="M4 12h15M13 6l6 6-6 6" />
    </svg>
  )
}

export function IconTrash({ size = 16 }: IconProps) {
  return (
    <svg {...frame(size)}>
      <path d="M4 7h16M9 7V4.5h6V7M6 7l1 13h10l1-13" />
      <path d="M10 11v5M14 11v5" />
    </svg>
  )
}

