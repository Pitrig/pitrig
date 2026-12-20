import { GalleryHorizontal } from 'lucide-react'
import { useDraftStore } from '@/features/device/draft/draft-store'
import { useLayerOpenStore } from './layer-open-store'
import { slotsOf, useActiveSurface } from './slots-of-surface'
import { t } from '@shared/ui-text'

export function SlotsToggle({ labelClass }: { labelClass: string }): React.JSX.Element {
  const draft = useDraftStore((state) => state.draft)
  const count = slotsOf(useActiveSurface(draft)).length
  const slotsOnly = useLayerOpenStore((state) => state.slotsOnly)
  const setSlotsOnly = useLayerOpenStore((state) => state.setSlotsOnly)
  const pressed = slotsOnly && count > 0
  return (
    <button
      type="button"
      aria-pressed={pressed}
      disabled={count === 0}
      title={t('canvas.slots.onlyInLayers')}
      className={`flex h-7 flex-none items-center gap-1 whitespace-nowrap rounded-md border px-2 tabular-nums hover:bg-muted disabled:opacity-40 disabled:hover:bg-transparent ${
        pressed ? 'border-violet-400/60! bg-muted text-foreground' : 'text-muted-foreground'
      }`}
      onClick={() => setSlotsOnly(!slotsOnly)}
    >
      <GalleryHorizontal aria-hidden className="size-3.5 flex-none text-violet-400" />
      <span className={labelClass}>{t('canvas.slots.slots')}</span>
      <span>{count}</span>
    </button>
  )
}
