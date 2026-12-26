import { useEffect, useRef } from 'react'
import { Zap } from 'lucide-react'
import { pagesOf, widgetsOf } from '@shared/configuration-access'
import type {
  OwnField,
  SlotPageConfiguration,
  SlotWidgetConfiguration
} from '@shared/configuration-schema'
import { fieldTitle } from '@shared/own-fields'
import { useOwnFields } from '@/features/own-fields/own-entries'
import { useDashboardEditorStore } from '../../dashboard-editor'
import type { PageDrop } from '../../layers/page-drop'
import { visibleSlotPage } from '../canvas-geometry'
import { useSlotPeekStore } from '../slot-peek-store'
import { t } from '@shared/ui-text'

const PEEK_DELAY_MS = 120

const SIZES = {
  md: 'h-6 min-w-6 text-xs',
  sm: 'h-5 min-w-5 text-[11px]'
} as const

export function SlotChips({
  slot,
  size,
  wrap = false,
  flow = false,
  dropOf
}: {
  slot: SlotWidgetConfiguration
  size: keyof typeof SIZES
  wrap?: boolean
  flow?: boolean
  dropOf?: (page: number) => PageDrop
}): React.JSX.Element | null {
  const slotPage = useDashboardEditorStore((state) => state.slotPage)
  if (slot.id === undefined) return null
  const current = visibleSlotPage(slot, slotPage)
  return (
    <div
      className={
        flow ? 'contents' : `flex items-center gap-0.5 ${wrap ? 'min-w-0 flex-wrap' : 'flex-none'}`
      }
    >
      {pagesOf(slot).map((page, index) => (
        <PageChip
          key={index}
          slotId={slot.id as string}
          index={index}
          page={page}
          size={size}
          current={index === current}
          drop={dropOf?.(index)}
        />
      ))}
    </div>
  )
}

function PageChip({
  slotId,
  index,
  page,
  size,
  current,
  drop
}: {
  slotId: string
  index: number
  page: SlotPageConfiguration
  size: keyof typeof SIZES
  current: boolean
  drop?: PageDrop
}): React.JSX.Element {
  const setSlotPage = useDashboardEditorStore((state) => state.setSlotPage)
  const timer = useRef<number>(undefined)
  const peeking = useRef(false)
  const cancel = (): void => {
    window.clearTimeout(timer.current)
    timer.current = undefined
  }
  const begin = (): void => {
    cancel()
    peeking.current = true
    useSlotPeekStore.getState().show(slotId, index)
  }
  const end = (): void => {
    cancel()
    if (!peeking.current) return
    peeking.current = false
    useSlotPeekStore.getState().end(slotId)
  }
  useEffect(
    () => () => {
      window.clearTimeout(timer.current)
      if (peeking.current) useSlotPeekStore.getState().end(slotId)
    },
    [slotId]
  )

  const triggered = page.trigger !== undefined && page.trigger !== 'none'
  const outOfLoop = !triggered && page.in_loop === false
  const held = widgetsOf(page).length
  const label = describe(slotId, index, page, held, useOwnFields())
  const border = current
    ? 'border-sky-500/50!'
    : outOfLoop
      ? 'border-dashed border-muted-foreground/50!'
      : 'border-transparent!'
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={current}
      className={`flex flex-none items-center justify-center gap-0.5 rounded-md border px-1 font-medium tabular-nums hover:bg-muted ${
        SIZES[size]
      } ${border} ${current ? 'bg-muted text-foreground' : 'text-muted-foreground'} ${
        drop?.over ? 'ring-2 ring-inset ring-sky-400' : ''
      }`}
      onDragOver={drop?.onDragOver}
      onDrop={drop?.onDrop}
      onPointerEnter={(event) => {
        if (event.buttons !== 0) return
        cancel()
        timer.current = window.setTimeout(begin, PEEK_DELAY_MS)
      }}
      onPointerLeave={end}
      onFocus={(event) => {
        if (event.currentTarget.matches(':focus-visible')) begin()
      }}
      onBlur={end}
      onClick={() => {
        setSlotPage(slotId, index)
        end()
      }}
    >
      <span className={held === 0 ? 'opacity-50' : undefined}>{index + 1}</span>
      {triggered ? <Zap aria-hidden className="size-2.5 fill-amber-400 text-amber-400" /> : null}
    </button>
  )
}

function describe(
  slotId: string,
  index: number,
  page: SlotPageConfiguration,
  held: number,
  own: readonly OwnField[] | undefined
): string {
  const number = index + 1
  const how =
    page.trigger !== undefined && page.trigger !== 'none'
      ? t('canvas.slotTabs.pageNumberShownBy', { number, binding: bindingName(page.source?.binding, own) })
      : page.in_loop === false
        ? t('canvas.slots.pageNotShown', { number })
        : t('canvas.slots.pageByTap', { number })
  const content = held > 0 ? t('layers.layerList.widgetsHeld', { count: held }) : t('canvas.slots.empty')
  return `${slotId} · ${how} · ${content}`
}

function bindingName(binding: string | undefined, own: readonly OwnField[] | undefined): string {
  if (!binding) return t('canvas.slotTabs.telemetry')
  return fieldTitle(binding, own) ?? binding
}
