import { ChevronDown, ChevronRight } from 'lucide-react'

import type { HardwareDeviceConfiguration } from '@shared/configuration-schema'
import { t } from '@shared/ui-text'
import type { LayerSection } from './layer-sections'
import { LayerThumb } from './LayerThumb'

export interface SectionProps {
  device: HardwareDeviceConfiguration
  section: LayerSection
  folded: boolean
  lamps: ReadonlySet<number>
  onFold: () => void
  onPickAll: () => void
}

export function SectionTail({
  device,
  section,
  folded,
  lamps,
  onPickAll
}: Omit<SectionProps, 'onFold'>): React.JSX.Element {
  return (
    <>
      {section.indices.length > 1 ? (
        <button
          type="button"
          className="flex-none rounded px-1 text-[10px] normal-case text-muted-foreground hover:bg-white/5"
          title={t('modules.effectList.picksEveryLayerInThis')}
          onClick={onPickAll}
        >
          {t('modules.effectList.pickAll')}
        </button>
      ) : null}
      {folded ? <LayerThumb device={device} lamps={lamps} color="rgba(255,255,255,0.45)" /> : null}
    </>
  )
}

export function SectionHeader({ onFold, ...tail }: SectionProps): React.JSX.Element {
  const { section, folded } = tail
  return (
    <div className="flex items-center gap-1 px-1 pt-1.5 text-[10px] uppercase tracking-wide text-muted-foreground">
      <button
        type="button"
        aria-expanded={!folded}
        className="flex min-w-0 flex-1 items-center gap-1 text-left"
        onClick={onFold}
      >
        {folded ? <ChevronRight className="size-3" /> : <ChevronDown className="size-3" />}
        <span className="truncate">{section.label}</span>
        <span className="flex-none normal-case">· {section.indices.length}</span>
      </button>
      <SectionTail {...tail} />
    </div>
  )
}
