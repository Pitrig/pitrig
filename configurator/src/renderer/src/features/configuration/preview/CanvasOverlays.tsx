import React from 'react'

import type { DisplayDescriptor } from '@shared/device'
import type { Placement, ResizeMode } from './canvas-geometry'
import type { GapLabel, SnapGuide } from './gestures/snapping'
import { t } from '@shared/ui-text'

const GUIDE_COLOR = '#F472B6'
const SELECTION_COLOR = '#38BDF8'
const TARGET_COLOR = '#F59E0B'

export function GridOverlay({ display, size, zoom }: { display: DisplayDescriptor; size: number; zoom: number }): React.JSX.Element | null {
  if (size <= 0) return null
  const step = size * zoom >= 4 ? size : size * Math.ceil(4 / (size * zoom))
  const lines: React.JSX.Element[] = []
  for (let x = step; x < display.width; x += step) {
    lines.push(<line key={`x${x}`} x1={x} y1={0} x2={x} y2={display.height} stroke="#94A3B8" strokeOpacity={0.18} strokeWidth={1 / zoom} />)
  }
  for (let y = step; y < display.height; y += step) {
    lines.push(<line key={`y${y}`} x1={0} y1={y} x2={display.width} y2={y} stroke="#94A3B8" strokeOpacity={0.18} strokeWidth={1 / zoom} />)
  }
  return <g pointerEvents="none">{lines}</g>
}

export function GuideOverlay({ guides, zoom }: { guides: readonly SnapGuide[]; zoom: number }): React.JSX.Element {
  return (
    <g pointerEvents="none">
      {guides.map((guide, index) =>
        guide.axis === 'x' ? (
          <line
            key={index}
            x1={guide.position}
            y1={guide.from}
            x2={guide.position}
            y2={guide.to}
            stroke={GUIDE_COLOR}
            strokeWidth={1 / zoom}
          />
        ) : (
          <line
            key={index}
            x1={guide.from}
            y1={guide.position}
            x2={guide.to}
            y2={guide.position}
            stroke={GUIDE_COLOR}
            strokeWidth={1 / zoom}
          />
        )
      )}
    </g>
  )
}

export function GapOverlay({ gaps, zoom }: { gaps: readonly GapLabel[]; zoom: number }): React.JSX.Element {
  const tick = 3 / zoom
  return (
    <g pointerEvents="none">
      {gaps.map((gap, index) => {
        const horizontal = gap.axis === 'x'
        const x1 = horizontal ? gap.from : gap.at
        const y1 = horizontal ? gap.at : gap.from
        const x2 = horizontal ? gap.to : gap.at
        const y2 = horizontal ? gap.at : gap.to
        const color = gap.matched ? GUIDE_COLOR : '#94A3B8'
        return (
          <g key={index} opacity={gap.matched ? 1 : 0.75}>
            <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={color} strokeWidth={1 / zoom} />
            <line
              x1={horizontal ? x1 : x1 - tick}
              y1={horizontal ? y1 - tick : y1}
              x2={horizontal ? x1 : x1 + tick}
              y2={horizontal ? y1 + tick : y1}
              stroke={color}
              strokeWidth={1 / zoom}
            />
            <line
              x1={horizontal ? x2 : x2 - tick}
              y1={horizontal ? y2 - tick : y2}
              x2={horizontal ? x2 : x2 + tick}
              y2={horizontal ? y2 + tick : y2}
              stroke={color}
              strokeWidth={1 / zoom}
            />
            <text
              x={horizontal ? (x1 + x2) / 2 : x1 + 4 / zoom}
              y={horizontal ? y1 - 4 / zoom : (y1 + y2) / 2}
              fill={color}
              fontSize={9 / zoom}
              textAnchor={horizontal ? 'middle' : 'start'}
              dominantBaseline={horizontal ? 'auto' : 'middle'}
            >
              {gap.distance}
            </text>
          </g>
        )
      })}
    </g>
  )
}

export function TargetOutline({ boxes, zoom }: { boxes: readonly Placement[]; zoom: number }): React.JSX.Element {
  return (
    <g pointerEvents="none">
      {boxes.map((box, index) => (
        <rect
          key={index}
          {...box}
          fill="none"
          stroke={TARGET_COLOR}
          strokeOpacity={0.9}
          strokeWidth={1 / zoom}
        />
      ))}
    </g>
  )
}

export function HitArea({ placement }: { placement?: Placement }): React.JSX.Element | null {
  return placement ? <rect {...placement} fill="transparent" className="cursor-move" /> : null
}

const HANDLE_CURSORS: Record<ResizeMode, string> = {
  nw: 'nwse-resize',
  n: 'ns-resize',
  ne: 'nesw-resize',
  e: 'ew-resize',
  se: 'nwse-resize',
  s: 'ns-resize',
  sw: 'nesw-resize',
  w: 'ew-resize'
}

const HANDLE_SIZE_PX = 10
const HIT_SIZE_PX = 16
const SHORT_SIDE_PX = 48
const OUTSIDE_PX = 9

interface Handle {
  mode: ResizeMode
  x: number
  y: number
}

function handlesOf(placement: Placement, scale: number): Handle[] {
  const shortWide = placement.width * scale < SHORT_SIDE_PX
  const shortTall = placement.height * scale < SHORT_SIDE_PX
  const out = OUTSIDE_PX / scale
  const modes: ResizeMode[] = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w']
  return modes
    .filter((mode) => !(shortWide && (mode === 'n' || mode === 's')))
    .filter((mode) => !(shortTall && (mode === 'e' || mode === 'w')))
    .map((mode) => {
      const x = mode.includes('w')
        ? placement.x - (shortWide ? out : 0)
        : mode.includes('e')
          ? placement.x + placement.width + (shortWide ? out : 0)
          : placement.x + placement.width / 2
      const y = mode.includes('n')
        ? placement.y - (shortTall ? out : 0)
        : mode.includes('s')
          ? placement.y + placement.height + (shortTall ? out : 0)
          : placement.y + placement.height / 2
      return { mode, x, y }
    })
}

export function SelectionFrame({
  placement,
  scale,
  group,
  onResize
}: {
  placement: Placement
  scale: number
  group?: boolean
  onResize: (event: React.PointerEvent<SVGElement>, mode: ResizeMode) => void
}): React.JSX.Element {
  const px = 1 / scale
  return <g aria-label={group ? t('canvas.canvasOverlays.selectedWidgetsBounds') : t('canvas.canvasOverlays.selectedWidgetBounds')}>
    <rect {...placement} fill="none" stroke={SELECTION_COLOR} strokeWidth={2 * px} strokeDasharray={`${5 * px} ${3 * px}`} pointerEvents="none" />
    {handlesOf(placement, scale).map(({ mode, x, y }) => (
      <g key={mode} style={{ cursor: HANDLE_CURSORS[mode] }} onPointerDown={(event) => onResize(event, mode)}>
        <rect x={x - (HIT_SIZE_PX / 2) * px} y={y - (HIT_SIZE_PX / 2) * px} width={HIT_SIZE_PX * px} height={HIT_SIZE_PX * px} fill="transparent" />
        <rect
          x={x - (HANDLE_SIZE_PX / 2) * px}
          y={y - (HANDLE_SIZE_PX / 2) * px}
          width={HANDLE_SIZE_PX * px}
          height={HANDLE_SIZE_PX * px}
          fill={group ? '#0F172A' : '#0EA5E9'}
          stroke="#E0F2FE"
          strokeWidth={1.5 * px}
          pointerEvents="none"
        />
      </g>
    ))}
  </g>
}

export function LockBadge({
  placement,
  scale,
  label,
  onUnlock
}: {
  placement: Placement
  scale: number
  label: string
  onUnlock: () => void
}): React.JSX.Element {
  const size = 18
  const x = placement.x + placement.width - (size + 3) / scale
  const y = placement.y + 3 / scale
  return (
    <g
      role="button"
      aria-label={label}
      transform={`translate(${x} ${y}) scale(${1 / scale})`}
      style={{ cursor: 'pointer' }}
      onPointerDown={(event) => {
        event.stopPropagation()
        event.preventDefault()
      }}
      onClick={onUnlock}
    >
      <title>{label}</title>
      <rect width={size} height={size} rx={4} fill="#0F172A" fillOpacity={0.92} stroke={SELECTION_COLOR} strokeWidth={1} />
      <rect x={5} y={9} width={8} height={6} rx={1} fill="#E0F2FE" />
      <path d="M7 9V7a2 2 0 0 1 4 0v2" fill="none" stroke="#E0F2FE" strokeWidth={1.5} />
    </g>
  )
}
