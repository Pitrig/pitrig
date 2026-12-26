import { useState } from 'react'

import { cn } from '@/lib/utils'
import { t } from '@shared/ui-text'
import type { LayerParts, PanelSize } from '../../library-types'
import type { LampSize } from '../../play/lamp-player'
import type { LampStory } from '../../play/lamp-story'
import { LampView } from '../../play/LampView'
import { stepWith, type LampSteps } from '../../rev-bar/own-order'
import { useLampDrawing } from './use-lamp-drawing'
import type { OwnOrder } from './use-own-order'

const EDGE = 0.5
const DENSE = 10
const STEPS_BY_KEY: Readonly<Record<string, readonly [x: number, y: number]>> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1]
}

function percent(share: number): string {
  return `${share * 100}%`
}

function lampLabel(lamp: number, { width }: PanelSize, step: number, covered: boolean): string {
  const place = { row: Math.floor(lamp / width) + 1, column: (lamp % width) + 1 }
  if (step >= 0) return t('modules.library.ownOrder.lampStep', { ...place, step: step + 1 })
  return covered
    ? t('modules.library.ownOrder.lampGear', place)
    : t('modules.library.ownOrder.lampFree', place)
}

export function BarCanvas({
  parts,
  size,
  story,
  steps,
  own,
  drawing,
  numbers,
  covered
}: {
  parts: LayerParts
  size: LampSize
  story: LampStory
  steps: LampSteps
  own: OwnOrder
  drawing: boolean
  numbers: boolean
  covered: (lamp: number) => boolean
}): React.JSX.Element {
  const [focus, setFocus] = useState(0)
  const { width, height } = size
  const holds = (lamp: number): boolean => stepWith(steps, lamp) >= 0
  const handlers = useLampDrawing(size, own, holds)
  const press = (lamp: number, byKey: boolean): void => {
    if (!drawing) {
      if (holds(lamp)) own.takeOver(lamp)
      return
    }
    if (!byKey) return
    if (holds(lamp)) own.pick(lamp)
    else own.paint([lamp], true)
  }
  const move = (event: React.KeyboardEvent<HTMLElement>): void => {
    const [across, down] = STEPS_BY_KEY[event.key] ?? [0, 0]
    const column = (focus % width) + across
    const row = Math.floor(focus / width) + down
    const inside = column >= 0 && row >= 0 && column < width && row < height
    if ((across === 0 && down === 0) || !inside) return
    event.preventDefault()
    const next = row * width + column
    setFocus(next)
    const lamp = event.currentTarget.children[next]
    if (lamp instanceof HTMLElement) lamp.focus()
  }
  return (
    <div className="relative">
      <LampView parts={parts} size={size} story={story} />
      <div
        role="group"
        aria-label={t('modules.library.revBar.order')}
        className={cn(
          'absolute grid select-none',
          width > DENSE ? 'text-[8px]' : 'text-[11px]',
          drawing && 'touch-none cursor-crosshair'
        )}
        style={{
          left: percent(EDGE / (width + 2 * EDGE)),
          top: percent(EDGE / (height + 2 * EDGE)),
          width: percent(width / (width + 2 * EDGE)),
          height: percent(height / (height + 2 * EDGE)),
          gridTemplateColumns: `repeat(${width}, 1fr)`,
          gridTemplateRows: `repeat(${height}, 1fr)`
        }}
        onKeyDown={move}
        {...(drawing ? handlers : {})}
      >
        {Array.from({ length: width * height }, (_, lamp) => {
          const step = stepWith(steps, lamp)
          return (
            <button
              key={lamp}
              type="button"
              tabIndex={lamp === focus ? 0 : -1}
              aria-label={lampLabel(lamp, size, step, covered(lamp))}
              aria-pressed={own.picked === lamp}
              className={cn(
                'flex min-w-0 items-center justify-center overflow-hidden rounded-[20%] font-medium text-white',
                '[text-shadow:0_0_2px_#000,0_0_2px_#000,0_0_3px_#000]',
                'focus-visible:outline-2 focus-visible:outline-sky-400',
                !drawing && 'cursor-pointer',
                own.picked === lamp && 'outline-2 outline-white'
              )}
              onFocus={() => setFocus(lamp)}
              onClick={(event) => press(lamp, event.detail === 0)}
            >
              {numbers && step >= 0 ? step + 1 : null}
            </button>
          )
        })}
      </div>
    </div>
  )
}
