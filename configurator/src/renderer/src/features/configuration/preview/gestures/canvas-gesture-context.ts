import type { RefObject } from 'react'
import type { DeviceConfiguration, DisplayDescriptor } from '@shared/device'
import type { WidgetSelection } from '../../dashboard-editor'
import type {
  Draw,
  Interaction,
  InteractionMode,
  Marquee,
  Placement,
  PreviewLayer
} from '../canvas-geometry'
import type { PreviewValues } from '../values/preview-values'
import type { SnapGuide, GapLabel, SnapMode } from './snapping'
import type { CanvasTool } from '../../editor/store'
import type { useSnapStore } from '../../editor/snap-store'

export interface Feedback {
  guides: SnapGuide[]
  gaps: GapLabel[]
  highlighted: string[]
  badge?: { placement: Placement; mode: 'move' | 'resize' }
  pointer?: { x: number; y: number }
}

export const NO_FEEDBACK: Feedback = { guides: [], gaps: [], highlighted: [] }

export interface Modifiers {
  metaKey: boolean
  ctrlKey: boolean
  shiftKey: boolean
  altKey: boolean
}

export interface Press {
  widget: string
  click?: string
}

export interface CanvasContext {
  svgRef: RefObject<SVGSVGElement | null>
  configuration: DeviceConfiguration
  display: DisplayDescriptor
  layers: PreviewLayer[]
  slotPage: Record<string, number>
  values: PreviewValues
  placements: Map<string, Placement>
  gridSize: number
  snap: ReturnType<typeof useSnapStore.getState>
  view: { zoom: number; panX: number; panY: number }
  drillIn: string | undefined
  locked: Record<string, boolean>
  hidden: Record<string, boolean>
  selection: WidgetSelection | undefined
  selectedIds: readonly string[]
  select: (selection: WidgetSelection) => void
  extendSelection: (id: string) => void
  selectMany: (ids: string[]) => void
  activeTool: CanvasTool
  setActiveTool: (tool: CanvasTool) => void
}

export interface GestureHandlers {
  interaction: Interaction | undefined
  draw: Draw | undefined
  marquee: Marquee | undefined
  feedback: Feedback
  dropContainer: string | undefined
  hoverLocked: string | undefined
  beginInteraction: (
    event: React.PointerEvent<SVGElement>,
    target: WidgetSelection,
    mode: InteractionMode,
    placement: Placement,
    click?: string
  ) => void
  movePointer: (event: React.PointerEvent<SVGSVGElement>) => void
  finishPointer: (event: React.PointerEvent<SVGSVGElement>) => void
  cancelPointer: (event: React.PointerEvent<SVGSVGElement>) => void
  beginBackground: (event: React.PointerEvent<SVGSVGElement>) => void
  leavePointer: () => void
}

export function snapMode(event: { metaKey: boolean; ctrlKey: boolean }): SnapMode {
  return event.metaKey || event.ctrlKey ? 'none' : 'all'
}

export const MINIMUM_DRAWN_PX = 4

const MINIMUM_DRAWN_SIZE: Partial<
  Record<Exclude<CanvasTool, 'select'>, { width: number; height: number }>
> = {
  arc: { width: 24, height: 24 },
  indicator: { width: 26, height: 6 },
  graph: { width: 16, height: 16 },
  slot: { width: 16, height: 16 },
  track_map: { width: 16, height: 16 }
}

export function minimumDrawnSize(tool: Exclude<CanvasTool, 'select'>): {
  width: number
  height: number
} {
  return MINIMUM_DRAWN_SIZE[tool] ?? { width: MINIMUM_DRAWN_PX, height: MINIMUM_DRAWN_PX }
}

export function drawnBox(
  start: { x: number; y: number },
  current: { x: number; y: number }
): Placement {
  return {
    x: Math.round(Math.min(start.x, current.x)),
    y: Math.round(Math.min(start.y, current.y)),
    width: Math.round(Math.abs(current.x - start.x)),
    height: Math.round(Math.abs(current.y - start.y))
  }
}

export function unionOf(placements: readonly Placement[]): Placement | undefined {
  if (placements.length === 0) return undefined
  const left = Math.min(...placements.map((box) => box.x))
  const top = Math.min(...placements.map((box) => box.y))
  const right = Math.max(...placements.map((box) => box.x + box.width))
  const bottom = Math.max(...placements.map((box) => box.y + box.height))
  return { x: left, y: top, width: right - left, height: bottom - top }
}
