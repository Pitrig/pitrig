import { memo, useMemo, useRef, useState } from 'react'

import { drawnSize, matrixLamp, shapeOf, stripLayout, OFF } from '@shared/led-render'
import { t } from '@shared/ui-text'
import { parseColor } from '@shared/color-alpha'
import { dim } from '@shared/led-motion'
import type { HardwareDeviceConfiguration, RgbColor } from '@shared/configuration-schema'
import { neighbourLamp } from './lamp-keys'
import { fitLamp, fitWrapped, useLampRoom, type LampRoom } from './lamp-room'

export type LampMark = 'none' | 'selected' | 'pending'

const MARK_OUTLINE: Record<LampMark, string> = {
  none: 'none',
  selected: '2px solid #38BDF8',
  pending: '2px dashed #FCD34D'
}

interface Geometry {
  lamp: number
  gap: number
  places: readonly { lamp: number; left: number; top: number }[]
  width: number
  height: number
}

function luminance(color: RgbColor): number {
  const parsed = parseColor(color) ?? { r: 0, g: 0, b: 0, a: 255 }
  const channel = (level: number): number => (level * parsed.a) / 255 / 255
  return 0.2126 * channel(parsed.r) + 0.7152 * channel(parsed.g) + 0.0722 * channel(parsed.b)
}

const Lamp = memo(function Lamp({
  color,
  index,
  mark,
  size,
  tabbable,
  onDown,
  onEnter
}: {
  color: RgbColor
  index: number
  mark: LampMark
  size: number
  tabbable: boolean
  onDown?: (lamp: number, event: React.PointerEvent) => void
  onEnter?: (lamp: number) => void
}): React.JSX.Element {
  const number = index + 1
  const lit = color !== OFF
  return (
    <span
      role="button"
      tabIndex={tabbable ? 0 : -1}
      data-lamp={index}
      aria-label={t('modules.devicePreview.lampNumber', { number })}
      aria-pressed={mark === 'selected'}
      data-mark={mark}
      className="flex select-none items-center justify-center rounded-full focus-visible:outline-2! focus-visible:outline-solid! focus-visible:outline-white!"
      style={{
        width: size,
        height: size,
        background: dim(color, 1),
        border: '1px solid rgba(255,255,255,0.15)',
        outline: MARK_OUTLINE[mark],
        outlineOffset: 2,
        boxShadow: lit ? `0 0 ${size / 2}px ${dim(color, 1)}` : 'none',
        color: !lit ? 'rgba(255,255,255,0.45)' : luminance(color) > 0.55 ? '#111' : '#fff',
        fontSize: size >= 22 ? (number >= 100 ? 9 : 10) : Math.max(6, Math.floor(size * 0.42))
      }}
      onPointerDown={(event) => onDown?.(index, event)}
      onPointerEnter={() => onEnter?.(index)}
    >
      {size >= 16 ? number : null}
    </span>
  )
})

function lampCount(geometry: Geometry, count: number | undefined): number {
  return geometry.places.length > 0 ? geometry.places.length : (count ?? 1)
}

function rememberFocus(event: React.FocusEvent, set: (lamp: number) => void): void {
  const target = (event.target as HTMLElement).dataset.lamp
  if (target !== undefined) set(Number(target))
}

const WRAP_PADDING = 7

function lampSize(device: HardwareDeviceConfiguration): number {
  const shape = shapeOf(device)
  if (!shape) return 26
  const columns = drawnSize(shape).width
  return columns <= 8 ? 30 : columns <= 12 ? 26 : 22
}

function geometryOf(device: HardwareDeviceConfiguration, room?: LampRoom): Geometry {
  const shape = shapeOf(device)
  if (shape) {
    const gap = 4
    const drawn = drawnSize(shape)
    const lamp = fitLamp(lampSize(device), drawn.width, drawn.height, gap, room)
    const places = Array.from({ length: drawn.height }, (_, y) =>
      Array.from({ length: drawn.width }, (_, x) => ({
        lamp: matrixLamp(shape, x, y),
        left: gap + x * (lamp + gap),
        top: gap + y * (lamp + gap)
      }))
    ).flat()
    return {
      lamp,
      gap,
      places,
      width: gap + drawn.width * (lamp + gap),
      height: gap + drawn.height * (lamp + gap)
    }
  }
  const gap = 6
  const layout = stripLayout(device)
  const base = lampSize(device)
  if (layout) {
    const lamp = fitLamp(base, layout.width, layout.height, gap, room)
    return {
      lamp,
      gap,
      places: layout.positions.map((position, index) => ({
        lamp: index,
        left: gap + position.x * (lamp + gap),
        top: gap + position.y * (lamp + gap)
      })),
      width: gap + layout.width * (lamp + gap),
      height: gap + layout.height * (lamp + gap)
    }
  }
  const lamp = fitWrapped(base, device.count ?? 1, gap, WRAP_PADDING, room)
  return { lamp, gap, places: [], width: 0, height: 0 }
}

export function LampMap({
  device,
  frame,
  mark,
  onLampDown,
  onLampEnter,
  onLampActivate,
  onLeave
}: {
  device: HardwareDeviceConfiguration
  frame: readonly RgbColor[]
  mark: (lamp: number) => LampMark
  onLampDown?: (lamp: number, event: React.PointerEvent) => void
  onLampEnter?: (lamp: number) => void
  onLampActivate?: (lamp: number) => void
  onLeave?: () => void
}): React.JSX.Element {
  const root = useRef<HTMLDivElement>(null)
  const slot = useRef<HTMLDivElement>(null)
  const room = useLampRoom(slot)
  const [focused, setFocused] = useState(0)
  const { type, count, segments, width, height, order, origin, rotation_deg } = device
  const geometry = useMemo(
    () => geometryOf(device, room),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [type, count, segments, width, height, order, origin, rotation_deg, room]
  )
  const total = Math.max(1, lampCount(geometry, count))
  const tabStop = Math.min(focused, total - 1)
  const onKeyDown = (event: React.KeyboardEvent): void => {
    const target = (event.target as HTMLElement).dataset.lamp
    if (target === undefined) return
    const current = Number(target)
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      onLampActivate?.(current)
      return
    }
    const next = neighbourLamp(geometry.places, total, current, event.key)
    if (next === undefined) return
    event.preventDefault()
    setFocused(next)
    root.current?.querySelector<HTMLElement>(`[data-lamp="${next}"]`)?.focus()
  }
  const lamp = (index: number): React.JSX.Element => (
    <Lamp
      tabbable={index === tabStop}
      color={frame[index] ?? OFF}
      index={index}
      mark={mark(index)}
      size={geometry.lamp}
      onDown={onLampDown}
      onEnter={onLampEnter}
    />
  )
  if (geometry.places.length === 0) {
    return (
      <div ref={slot} className="w-full min-w-0">
        <div
          ref={root}
          role="group"
          aria-label={t('modules.lampMap.lamps')}
          className="flex w-fit max-w-full flex-wrap rounded-md border border-white/10 bg-black/60 p-1.5"
          style={{ gap: geometry.gap }}
          onPointerLeave={onLeave}
          onKeyDown={onKeyDown}
          onFocus={(event) => rememberFocus(event, setFocused)}
        >
          {Array.from({ length: count ?? 1 }, (_, index) => (
            <span key={index}>{lamp(index)}</span>
          ))}
        </div>
      </div>
    )
  }
  return (
    <div ref={slot} className="w-full min-w-0 overflow-auto">
      <div
        ref={root}
        role="group"
        aria-label={t('modules.lampMap.lamps')}
        onKeyDown={onKeyDown}
        onFocus={(event) => rememberFocus(event, setFocused)}
        className="relative rounded-md border border-white/10 bg-black/60"
        style={{ width: geometry.width, height: geometry.height }}
        onPointerLeave={onLeave}
      >
        {geometry.places.map((place) => (
          <span key={place.lamp} className="absolute" style={{ left: place.left, top: place.top }}>
            {lamp(place.lamp)}
          </span>
        ))}
      </div>
    </div>
  )
}
