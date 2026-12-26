import { Cable, Images, Layers } from 'lucide-react'

import { PageSection } from '@/app/workspace/PageShell'
import { SubTabs } from '@/app/workspace/SubTabs'
import type { HardwareDeviceConfiguration, LedGroup } from '@shared/configuration-schema'
import type { DeviceConfiguration } from '@shared/device'
import { t } from '@shared/ui-text'
import { EffectEditor } from './effects/EffectEditor'
import { GroupEditor } from './effects/GroupEditor'
import { EffectList } from './layers/EffectList'
import { MultiEffectEditor } from './effects/MultiEffectEditor'
import { OutputEditor } from './outputs/OutputEditor'
import { SegmentEditor } from './outputs/SegmentEditor'
import { SpriteEditor } from './sprites/SpriteEditor'
import { SpriteList } from './sprites/SpriteList'
import { schemeOf } from './library/device-scheme'
import { SchemeSelect } from './library/SchemeSelect'
import { announceChange, announceRefusal } from './library/window/library-actions'
import { LibraryButton } from './library/window/LibraryButton'
import { useModulesStore, type DeviceView } from './modules-store'

const DEVICE_TABS: ReadonlyArray<{ id: DeviceView; label: string; icon: typeof Cable }> = [
  { id: 'wiring', label: t('modules.modulesPage.wiring'), icon: Cable },
  { id: 'pictures', label: t('modules.modulesPage.pictures'), icon: Images },
  { id: 'layers', label: t('modules.effectList.layers'), icon: Layers }
]

function count(value: number): React.JSX.Element {
  return <span className="text-[10px] text-muted-foreground">{value}</span>
}

export function DevicePages({
  draft,
  index,
  device
}: {
  draft: DeviceConfiguration
  index: number
  device: HardwareDeviceConfiguration
}): React.JSX.Element {
  const page = useModulesStore((state) => state.deviceView)
  const setDeviceView = useModulesStore((state) => state.setDeviceView)
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <SubTabs
        label={t('modules.modulesPage.deviceView')}
        tabs={DEVICE_TABS.map((tab) => ({
          ...tab,
          badge:
            tab.id === 'layers'
              ? count((device.effects ?? []).length)
              : tab.id === 'pictures'
                ? count((device.sprites ?? []).length)
                : undefined
        }))}
        value={page}
        onChange={setDeviceView}
      />
      {page === 'wiring' ? (
        <PageSection
          title={t('modules.modulesPage.wiring')}
          description={t('modules.modulesPage.thePinTheShapeAnd')}
        >
          <OutputEditor draft={draft} index={index} device={device} />
          {device.type === 'rgb_strip' ? <SegmentEditor index={index} device={device} /> : null}
        </PageSection>
      ) : page === 'pictures' ? (
        <PicturesSection output={index} device={device} />
      ) : (
        <LayersSection output={index} device={device} groups={draft.led_groups} />
      )}
    </div>
  )
}

function LayersSection({
  output,
  device,
  groups
}: {
  output: number
  device: HardwareDeviceConfiguration
  groups: readonly LedGroup[] | undefined
}): React.JSX.Element {
  const effect = useModulesStore((state) => state.effect)
  const picked = useModulesStore((state) => state.picked)
  const chosen = useModulesStore((state) => state.group)
  const at = (groups ?? []).findIndex(({ id }) => id !== undefined && id === chosen)
  const group = groups?.[at]
  return (
    <PageSection
      title={t('modules.modulesPage.whatItShows')}
      description={t('modules.modulesPage.layersComposedOntoThisDevice')}
      actions={
        schemeOf(device) ? (
          <SchemeSelect
            output={output}
            device={device}
            onPaint={() => announceChange(t('modules.library.schemes.painted'))}
            onRefused={announceRefusal}
          />
        ) : undefined
      }
    >
      <EffectList output={output} device={device}>
        <LibraryButton key={output} output={output} device={device} />
      </EffectList>
      {group ? (
        <GroupEditor key={at} group={group} />
      ) : picked.length > 1 ? (
        <MultiEffectEditor output={output} device={device} indices={picked} />
      ) : effect >= 0 && (device.effects ?? [])[effect] ? (
        <EffectEditor key={effect} output={output} device={device} index={effect} />
      ) : (
        <p className="text-[11px] text-muted-foreground">{t('modules.modulesPage.pickALayerToEdit')}</p>
      )}
    </PageSection>
  )
}

function PicturesSection({
  output,
  device
}: {
  output: number
  device: HardwareDeviceConfiguration
}): React.JSX.Element {
  const selected = useModulesStore((state) => state.sprite)
  const sprite = (device.sprites ?? [])[selected]

  return (
    <PageSection
      title={device.type === 'rgb_strip' ? t('modules.modulesPage.animations') : t('modules.modulesPage.pictures')}
      description={device.type === 'rgb_strip'
        ? t('modules.modulesPage.animationsThisStripPlays')
        : t('modules.modulesPage.artworkThisPanelDrawsDrawn')}
    >
      <SpriteList output={output} device={device} />
      {sprite ? (
        <SpriteEditor output={output} device={device} at={selected} />
      ) : (
        <p className="text-[11px] text-muted-foreground">
          {t('modules.modulesPage.pickAPictureToDraw')}</p>
      )}
    </PageSection>
  )
}
