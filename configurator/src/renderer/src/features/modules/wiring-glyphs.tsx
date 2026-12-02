import type { MatrixOrigin, MatrixOrder } from '@shared/configuration-schema'

const SIZE = 18
const STROKE = { stroke: 'currentColor', strokeWidth: 1.5, fill: 'none', strokeLinecap: 'round' as const }

function Frame({ children }: { children: React.ReactNode }): React.JSX.Element {
  return (
    <svg width={SIZE} height={SIZE} viewBox="0 0 18 18" aria-hidden="true">
      {children}
    </svg>
  )
}

function Head({ x, y, left }: { x: number; y: number; left?: boolean }): React.JSX.Element {
  const back = left ? 3 : -3
  return <path d={`M${x + back} ${y - 2.5}L${x} ${y}L${x + back} ${y + 2.5}`} {...STROKE} />
}

export function OrderGlyph({ order }: { order: MatrixOrder }): React.JSX.Element {
  if (order === 'serpentine') {
    return (
      <Frame>
        <path d="M3 4H15V9H3V14H15" {...STROKE} />
        <Head x={15} y={14} />
      </Frame>
    )
  }
  return (
    <Frame>
      <path d="M3 4H15M3 9H15M3 14H15" {...STROKE} />
      <Head x={15} y={4} />
      <Head x={15} y={9} />
      <Head x={15} y={14} />
    </Frame>
  )
}

const CORNERS: Record<MatrixOrigin, { x: number; y: number }> = {
  top_left: { x: 4, y: 4 },
  top_right: { x: 14, y: 4 },
  bottom_left: { x: 4, y: 14 },
  bottom_right: { x: 14, y: 14 }
}

export function OriginGlyph({ origin }: { origin: MatrixOrigin }): React.JSX.Element {
  const corner = CORNERS[origin]
  return (
    <Frame>
      <rect x="2.5" y="2.5" width="13" height="13" rx="2" {...STROKE} opacity="0.6" />
      <circle cx={corner.x} cy={corner.y} r="2.6" fill="currentColor" />
    </Frame>
  )
}

export function TurnGlyph({ degrees }: { degrees: number }): React.JSX.Element {
  return (
    <Frame>
      <g transform={`rotate(${degrees} 9 9)`}>
        <path d="M9 15V4M5 8L9 4L13 8" {...STROKE} />
      </g>
    </Frame>
  )
}
