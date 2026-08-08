// Inline stroke icons, sized by CSS (width/height on the svg).
type IconProps = { className?: string }
const base = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.7,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
}

export const DroneIcon = ({ className }: IconProps) => (
  <svg {...base} className={className}>
    <path d="M9 4v8a3 3 0 0 0 6 0V4" />
    <path d="M12 15v5" />
    <path d="M4 20c1.5-2 3-2 4 0" opacity="0.6" />
    <path d="M16 20c1.5-2 3-2 4 0" opacity="0.6" />
  </svg>
)

export const MetronomeIcon = ({ className }: IconProps) => (
  <svg {...base} className={className}>
    <path d="M9 3h6l3 17H6L9 3Z" />
    <path d="M7.5 15h9" />
    <path d="M12 15 15 6" />
    <circle cx="15" cy="6" r="1" fill="currentColor" />
  </svg>
)

export const PipeIcon = ({ className }: IconProps) => (
  <svg {...base} className={className}>
    <rect x="4" y="8" width="4" height="8" rx="1" />
    <rect x="9" y="5" width="4" height="14" rx="1" />
    <rect x="14" y="9" width="4" height="6" rx="1" />
  </svg>
)

export const TunerIcon = ({ className }: IconProps) => (
  <svg {...base} className={className}>
    <path d="M4 15a8 8 0 0 1 16 0" />
    <path d="M12 15 15 9" />
    <circle cx="12" cy="15" r="1.4" fill="currentColor" />
    <path d="M4 15h1M19 15h1M12 6v1" opacity="0.6" />
  </svg>
)

export const PlayIcon = ({ className }: IconProps) => (
  <svg {...base} className={className} strokeWidth={1.4}>
    <path d="M8 5.5v13l11-6.5-11-6.5Z" fill="currentColor" />
  </svg>
)

export const StopIcon = ({ className }: IconProps) => (
  <svg {...base} className={className}>
    <rect x="6.5" y="6.5" width="11" height="11" rx="2.5" fill="currentColor" stroke="none" />
  </svg>
)
