import { Plus } from 'lucide-react'
import { MAXIMUM_SLOT_PAGES } from '@shared/configuration-schema'
import { pagesOf } from '@shared/configuration-access'
import type { SlotWidgetConfiguration } from '@shared/configuration-schema'
import { addSlotPage, ancestorsOf, findWidget, useDashboardEditorStore } from '../../dashboard-editor'
import { openedChain } from '../opened-chain'
import { slotsOf, useActiveSurface } from '../../layers/slots-of-surface'
import { useDraftStore } from '@/features/device/draft/draft-store'
import { SlotChips } from './SlotChips'
import { TOOLBAR_GHOST } from './toolbar-parts'
import { t } from '@shared/ui-text'

export function CurrentSlot(): React.JSX.Element | null {
  const configuration = useDraftStore((state) => state.draft)
  const surface = useActiveSurface(configuration)
  const drillIn = useDashboardEditorStore((state) => state.drillIn)
  const selection = useDashboardEditorStore((state) => state.selection)
  const lastSlot = useDashboardEditorStore((state) => state.lastSlot)
  const select = useDashboardEditorStore((state) => state.select)
  const slots = slotsOf(surface)
  if (slots.length === 0) return null

  const byId = (id: string | undefined): SlotWidgetConfiguration | undefined =>
    slots.find((slot) => slot.id !== undefined && slot.id === id)
  const selected = selection?.type === 'widget' ? findWidget(configuration, selection.id) : undefined
  const selectedSlot = selected
    ? [...ancestorsOf(configuration, selected), selected.widget]
        .reverse()
        .map((widget) => (widget.type === 'slot' ? byId(widget.id) : undefined))
        .find((slot) => slot !== undefined)
    : undefined
  const openedSlot = (drillIn ? openedChain(configuration, drillIn) : [])
    .reverse()
    .map(byId)
    .find((slot) => slot !== undefined)
  const slot =
    openedSlot ?? selectedSlot ?? (slots.length === 1 ? slots[0] : undefined) ?? byId(lastSlot)

  if (!slot || slot.id === undefined) {
    return (
      <span
        title={t('canvas.slots.selectOne')}
        className="min-w-0 flex-1 truncate text-muted-foreground"
      >
        {t('canvas.slots.selectASlot')}
      </span>
    )
  }
  const id = slot.id
  return (
    <div className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto [scrollbar-width:none]">
      <button
        type="button"
        title={id}
        className="h-6 max-w-28 flex-none truncate rounded-md px-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
        onClick={() => select({ type: 'widget', id })}
      >
        {id}
      </button>
      <SlotChips slot={slot} size="md" />
      {slot === openedSlot && pagesOf(slot).length < MAXIMUM_SLOT_PAGES ? (
        <button
          type="button"
          aria-label={t('canvas.slotTabs.addAPageToThis')}
          title={t('canvas.slotTabs.addAPageToThis')}
          className={`${TOOLBAR_GHOST} flex-none`}
          onClick={() => addSlotPage(id)}
        >
          <Plus aria-hidden className="size-3.5" />
        </button>
      ) : null}
    </div>
  )
}
