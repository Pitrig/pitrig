import { pagesOf } from '@shared/configuration-access'
import type { DeviceConfiguration } from '@shared/device'
import { findWidget } from '../dashboard-editor'
import { type Placement, visibleSlotPage } from './canvas-geometry'
import { useOutlinedSlot, useShownPages } from './slot-peek-store'

const OUTLINE_COLOR = '#C27BFF'
const PLATE_COLOR = '#7A35D6'
const LABEL_SIZE_PX = 11
const LABEL_BASELINE_PX = 12
const CHARACTER_PX = 6
const PLATE_HEIGHT_PX = 16
const PLATE_PADDING_PX = 5

export function SlotOutline({
  configuration,
  placements,
  scale,
  top,
  right
}: {
  configuration: DeviceConfiguration
  placements: ReadonlyMap<string, Placement>
  scale: number
  top: number
  right: number
}): React.JSX.Element | null {
  const shownPages = useShownPages()
  const id = useOutlinedSlot()
  const slot = id === undefined ? undefined : findWidget(configuration, id)?.widget
  const box = id === undefined ? undefined : placements.get(id)
  if (id === undefined || slot?.type !== 'slot' || !box) return null
  const label = `${id} ${visibleSlotPage(slot, shownPages) + 1}/${pagesOf(slot).length}`
  const width = (label.length * CHARACTER_PX + 2 * PLATE_PADDING_PX) / scale
  const height = PLATE_HEIGHT_PX / scale
  const x = Math.min(box.x, right - width)
  const y = box.y - top >= height ? box.y - height : box.y
  return (
    <g pointerEvents="none">
      <rect {...box} fill="none" stroke={OUTLINE_COLOR} strokeWidth={2 / scale} />
      <rect x={x} y={y} width={width} height={height} rx={3 / scale} fill={PLATE_COLOR} />
      <text
        x={x + PLATE_PADDING_PX / scale}
        y={y + LABEL_BASELINE_PX / scale}
        fontSize={LABEL_SIZE_PX / scale}
        fontWeight={600}
        fill="#FFFFFF"
      >
        {label}
      </text>
    </g>
  )
}
