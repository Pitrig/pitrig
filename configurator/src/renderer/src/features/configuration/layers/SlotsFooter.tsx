import { layersOf, screensOf, surfacesOf } from '@shared/configuration-access'
import { useDraftStore } from '@/features/device/draft/draft-store'
import { useDashboardEditorStore } from '../dashboard-editor'
import { visibleSlotPage } from '../preview/canvas-geometry'
import { screenName } from '../preview/screen-name'
import { slotsOf, useActiveSurface } from './slots-of-surface'
import { t } from '@shared/ui-text'

export function SlotsFooter(): React.JSX.Element {
  const draft = useDraftStore((state) => state.draft)
  const slotPage = useDashboardEditorStore((state) => state.slotPage)
  const resetSlotPages = useDashboardEditorStore((state) => state.resetSlotPages)
  const setActiveScreen = useDashboardEditorStore((state) => state.setActiveScreen)
  const setActiveLayer = useDashboardEditorStore((state) => state.setActiveLayer)
  const active = useActiveSurface(draft)
  const slots = slotsOf(active)
  const ids = slots.flatMap((slot) => (slot.id === undefined ? [] : [slot.id]))
  const atDefault = slots.every((slot) => visibleSlotPage(slot, slotPage) === visibleSlotPage(slot, {}))
  const screens = screensOf(draft)
  const layers = layersOf(draft)
  const others = surfacesOf(draft)
    .map((surface, index) => ({
      surface,
      index,
      count: slotsOf(surface).length,
      name:
        index < screens.length
          ? screenName(screens, index)
          : (layers[index - screens.length]?.id ??
            t('common.sharedLayerNumber', { number: index - screens.length + 1 }))
    }))
    .filter(({ surface, count }) => surface !== active && count > 0)
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 py-1">
      <button
        type="button"
        disabled={atDefault}
        title={t('canvas.slots.firstPagesTitle')}
        className="h-6 flex-none whitespace-nowrap rounded-md border px-2 hover:bg-muted disabled:opacity-40 disabled:hover:bg-transparent"
        onClick={() => resetSlotPages(ids)}
      >
        {t('canvas.slots.firstPages')}
      </button>
      {others.length > 0 ? (
        <>
          <span className="flex-none text-muted-foreground">{t('canvas.slots.moreSlots')}</span>
          {others.map(({ index, name, count }) => (
            <button
              key={index}
              type="button"
              className="h-5 flex-none whitespace-nowrap rounded-md px-1 text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
              onClick={() =>
                index < screens.length
                  ? setActiveScreen(index)
                  : setActiveLayer(index - screens.length)
              }
            >
              {name} · {count}
            </button>
          ))}
        </>
      ) : null}
    </div>
  )
}
