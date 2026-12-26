import { useRef } from 'react'

import type { PanelSize } from '../../library-types'
import type { OwnOrder } from './use-own-order'

const HOP_PIXELS = 8

interface Stroke {
  x: number
  y: number
  fresh: boolean
}

interface PadHandlers {
  onPointerDown: (event: React.PointerEvent<HTMLElement>) => void
  onPointerMove: (event: React.PointerEvent<HTMLElement>) => void
  onPointerUp: () => void
  onPointerCancel: () => void
}

function lampAt(pad: HTMLElement, x: number, y: number, size: PanelSize): number | undefined {
  const { left, top, width, height } = pad.getBoundingClientRect()
  const column = Math.floor(((x - left) / width) * size.width)
  const row = Math.floor(((y - top) / height) * size.height)
  const inside = column >= 0 && row >= 0 && column < size.width && row < size.height
  return inside ? row * size.width + column : undefined
}

export function useLampDrawing(
  size: PanelSize,
  own: OwnOrder,
  holds: (lamp: number) => boolean
): PadHandlers {
  const stroke = useRef<Stroke | null>(null)
  const finish = (): void => {
    stroke.current = null
  }
  return {
    onPointerDown: (event) => {
      if (event.button !== 0) return
      const { currentTarget: pad, clientX: x, clientY: y, pointerId } = event
      const lamp = lampAt(pad, x, y, size)
      if (lamp === undefined) return
      event.preventDefault()
      if (holds(lamp)) {
        own.pick(lamp)
        return
      }
      own.pick(undefined)
      pad.setPointerCapture(pointerId)
      stroke.current = { x, y, fresh: !own.paint([lamp], true) }
    },
    onPointerMove: (event) => {
      const now = stroke.current
      if (!now) return
      const { currentTarget: pad, clientX, clientY } = event
      const [across, down] = [clientX - now.x, clientY - now.y]
      const hops = Math.max(1, Math.ceil(Math.hypot(across, down) / HOP_PIXELS))
      const lamps = Array.from({ length: hops }, (_, hop) => {
        const share = (hop + 1) / hops
        return lampAt(pad, now.x + across * share, now.y + down * share, size) ?? []
      }).flat()
      const painted = own.paint(lamps, now.fresh)
      stroke.current = { x: clientX, y: clientY, fresh: now.fresh && !painted }
    },
    onPointerUp: finish,
    onPointerCancel: finish
  }
}
