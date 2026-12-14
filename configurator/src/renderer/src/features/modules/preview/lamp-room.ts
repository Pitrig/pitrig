import { useLayoutEffect, useState, type RefObject } from 'react'

export interface LampRoom {
  width: number
  height: number
}

const SMALLEST_LAMP = 12
const SMALLEST_FOR_HEIGHT = 18
const TWO_COLUMNS_PX = 760
const NARROW_SHARE = 0.4
const MARGIN_PX = 20

export function fitLamp(
  base: number,
  columns: number,
  rows: number,
  gap: number,
  room: LampRoom | undefined
): number {
  if (!room) return base
  const byWidth = Math.floor((room.width - gap * (columns + 1) - 2) / columns)
  const byHeight = Math.floor((room.height - gap * (rows + 1) - 2) / rows)
  return Math.max(SMALLEST_LAMP, Math.min(base, byWidth, Math.max(SMALLEST_FOR_HEIGHT, byHeight)))
}

export function fitWrapped(
  base: number,
  count: number,
  gap: number,
  padding: number,
  room: LampRoom | undefined
): number {
  if (!room) return base
  for (let lamp = base; lamp > SMALLEST_FOR_HEIGHT; lamp -= 1) {
    const perRow = Math.max(1, Math.floor((room.width - 2 * padding + gap) / (lamp + gap)))
    const rows = Math.ceil(count / perRow)
    if (rows * (lamp + gap) - gap + 2 * padding <= room.height) return lamp
  }
  return Math.min(base, SMALLEST_FOR_HEIGHT)
}

function roomOf(slot: HTMLElement): LampRoom | undefined {
  const page = slot.closest<HTMLElement>('[data-lamp-page]')
  const card = slot.closest<HTMLElement>('[data-lamp-card]')
  const columns = slot.closest<HTMLElement>('[data-lamp-columns]')
  if (!page || !card || !columns) return undefined
  const around = card.getBoundingClientRect().height - slot.getBoundingClientRect().height
  const above = columns.getBoundingClientRect().top - page.getBoundingClientRect().top + page.scrollTop
  const whole =
    page.clientWidth >= TWO_COLUMNS_PX
      ? page.clientHeight - above - MARGIN_PX
      : window.innerHeight * NARROW_SHARE
  return { width: Math.floor(slot.clientWidth), height: Math.floor(whole - around) }
}

export function useLampRoom(slot: RefObject<HTMLElement | null>): LampRoom | undefined {
  const [room, setRoom] = useState<LampRoom>()

  useLayoutEffect(() => {
    const node = slot.current
    const page = node?.closest<HTMLElement>('[data-lamp-page]')
    if (!node || !page) return undefined
    const measure = (): void => {
      const next = roomOf(node)
      setRoom((current) =>
        current?.width === next?.width && current?.height === next?.height ? current : next
      )
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(page)
    let above = node.closest('[data-lamp-columns]')?.previousElementSibling
    while (above) {
      observer.observe(above)
      above = above.previousElementSibling
    }
    return () => observer.disconnect()
  }, [slot])

  return room
}
