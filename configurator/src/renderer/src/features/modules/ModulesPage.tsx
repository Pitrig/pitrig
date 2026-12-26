import { useEffect } from 'react'
import { Grid3x3, Lightbulb, Plus, Puzzle } from 'lucide-react'

import { EmptyState, PageSection, PageShell } from '@/app/workspace/PageShell'
import { SubTabs } from '@/app/workspace/SubTabs'
import { useWorkspaceStore, type ModulesView } from '@/app/workspace/workspace-store'
import { ModulesStatusChip } from './preview/preview-status'
import { SaveToBoardButton } from '@/features/device/save/save-to-board-ui'
import { useDraftStore } from '@/features/device/draft/draft-store'
import { BoardPicker } from '@/features/configuration/preview/BoardPicker'
import { boardName } from '@/features/configuration/board-labels'
import type {
  HardwareDeviceConfiguration,
  HardwareDeviceType
} from '@shared/configuration-schema'
import { deviceName } from './device-name'
import { DevicePages } from './DevicePages'
import { LedPreview } from './preview/LedPreview'
import { NoConfiguration } from './NoConfiguration'
import { RemoveButton } from '@/components/form/edit-buttons'
import { UndoButtons } from './UndoButtons'
import {
  addDevice,
  devicesOf,
  freePins,
  ledPinsOf,
  maximumOutputsOf,
  removeDevice
} from './modules-document'
import type { DeviceConfiguration } from '@shared/device'
import { useModulesStore } from './modules-store'
import { useFollowedProfile } from './profiles/profile-view'
import { useModulesShortcuts } from './use-modules-shortcuts'
import { useSelectionGuard } from './use-selection-guard'
import { useSelectionHistory } from './use-selection-history'
import { t } from '@shared/ui-text'

const TABS: ReadonlyArray<{ id: ModulesView; label: string; icon: typeof Lightbulb }> = [
  { id: 'leds', label: t('modules.modulesPage.lEDs'), icon: Lightbulb },
  { id: 'matrix', label: t('modules.modulesPage.matrix'), icon: Grid3x3 }
]

const TYPE: Record<ModulesView, HardwareDeviceType> = {
  leds: 'rgb_strip',
  matrix: 'rgb_matrix'
}

const KIND_TEXT: Record<ModulesView, { add: string; ownsOnePin: string; nothingWired: string }> = {
  leds: {
    add: t('modules.modulesPage.addStrip'),
    ownsOnePin: t('modules.modulesPage.eachStripOwnsOneData'),
    nothingWired: t('modules.modulesPage.nothingIsWiredYetAddStrip')
  },
  matrix: {
    add: t('modules.modulesPage.addMatrix'),
    ownsOnePin: t('modules.modulesPage.eachMatrixOwnsOneData'),
    nothingWired: t('modules.modulesPage.nothingIsWiredYetAddMatrix')
  }
}

function addBlocked(
  draft: DeviceConfiguration,
  devices: readonly HardwareDeviceConfiguration[],
  view: ModulesView
): string | undefined {
  const outputs = maximumOutputsOf(draft)
  if (devices.length >= outputs) {
    return t('validation.hardware.theConfigurationDeclaresLengthDevices', {
      length: devices.length,
      outputs
    })
  }
  if (freePins(draft, -1).length > 0) return undefined
  return ledPinsOf(draft).length === 0
    ? t('modules.modulesPage.boardPublishesNoFreePins', { board: boardName(draft.board) })
    : KIND_TEXT[view].ownsOnePin
}

export function ModulesPage(): React.JSX.Element {
  const draft = useDraftStore((state) => state.draft)
  const selected = useModulesStore((state) => state.output)
  const select = useModulesStore((state) => state.select)
  const view = useWorkspaceStore((state) => state.modulesView)
  const setView = useWorkspaceStore((state) => state.setModulesView)
  const clearPreview = useModulesStore((state) => state.clearPreview)
  const deviceView = useModulesStore((state) => state.deviceView)

  useEffect(() => () => clearPreview(), [clearPreview])

  const all = devicesOf(draft)
  const type = TYPE[view]
  const mine = all
    .map((device, index) => ({ device, index }))
    .filter(({ device }) => device.type === type)
  const active = mine.find(({ index }) => index === selected) ?? mine[0]
  const blocked = draft ? addBlocked(draft, all, view) : undefined
  useSelectionGuard(active?.device)
  useSelectionHistory()
  useFollowedProfile()
  useModulesShortcuts(active?.index ?? -1, {
    history: draft !== undefined,
    layers: deviceView === 'layers' && active !== undefined
  })

  return (
    <PageShell
      title={t('documents.label.modules')}
      description={<OneLine text={t('modules.modulesPage.peripheralsBeyondTheDisplayEach')} />}
      fill
      actions={
        <>
          <UndoButtons />
          <BoardPicker />
          <ModulesStatusChip />
          <SaveToBoardButton />
        </>
      }
    >
      <div data-lamp-page className="[container-type:size] min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain">
        <div className="mx-auto flex max-w-[1400px] flex-col gap-4 p-5">
          {!draft ? (
            <NoConfiguration />
          ) : (
            <>
              <SubTabs
                label={t('modules.modulesPage.modulesView')}
                tabs={TABS.map((tab) => ({
                  ...tab,
                  badge: (
                    <span className="text-[10px] text-muted-foreground">
                      {all.filter((device) => device.type === TYPE[tab.id]).length}
                    </span>
                  )
                }))}
                value={view}
                onChange={(next) => {
                  setView(next)
                  select(-1)
                }}
              />
              <DeviceList
                view={view}
                mine={mine}
                activeIndex={active?.index}
                blocked={blocked}
                draft={draft}
              />
              {active ? (
                <div data-lamp-columns className="flex min-w-0 flex-col gap-4 @[760px]:grid @[760px]:grid-cols-[clamp(300px,38%,440px)_minmax(0,1fr)] @[760px]:items-start">
                  <div className="contents @[760px]:sticky @[760px]:top-0 @[760px]:flex @[760px]:max-h-[100cqh] @[760px]:min-w-0 @[760px]:flex-col @[760px]:gap-4 @[760px]:overflow-y-auto @[760px]:p-1">
                    <LedPreview index={active.index} device={active.device} />
                  </div>
                  <DevicePages draft={draft} index={active.index} device={active.device} />
                </div>
              ) : null}
            </>
          )}
        </div>
      </div>
    </PageShell>
  )
}

function OneLine({ text }: { text: string }): React.JSX.Element {
  return (
    <span className="block truncate" title={text}>
      {text}
    </span>
  )
}

function DeviceList({
  view,
  mine,
  activeIndex,
  blocked,
  draft
}: {
  view: ModulesView
  mine: ReadonlyArray<{ device: HardwareDeviceConfiguration; index: number }>
  activeIndex: number | undefined
  blocked: string | undefined
  draft: DeviceConfiguration
}): React.JSX.Element {
  const select = useModulesStore((state) => state.select)
  const clearPreview = useModulesStore((state) => state.clearPreview)
  const type = TYPE[view]
  return (
    <PageSection
      title={view === 'matrix' ? t('modules.modulesPage.matrices') : t('modules.modulesPage.strips')}
      description={KIND_TEXT[view].ownsOnePin}
      actions={
        <button
          type="button"
          disabled={blocked !== undefined}
          title={blocked ?? KIND_TEXT[view].ownsOnePin}
          className="flex h-7 items-center gap-1 rounded border px-2 text-xs hover:bg-white/5 disabled:opacity-40"
          onClick={() => select(addDevice(draft, type))}
        >
          <Plus className="size-3.5" /> {KIND_TEXT[view].add}
        </button>
      }
    >
      {blocked ? <p className="pb-2 text-[11px] text-amber-400/80">{blocked}</p> : null}
      {mine.length === 0 ? (
        <EmptyState
          icon={<Puzzle aria-hidden="true" className="size-6" />}
          title={view === 'matrix' ? t('modules.modulesPage.noMatrices') : t('modules.modulesPage.noStrips')}
        >
          <p>{KIND_TEXT[view].nothingWired}</p>
        </EmptyState>
      ) : (
        <div className="flex flex-wrap gap-1">
          {mine.map(({ device, index }, position) => (
            <div
              key={index}
              className={`flex items-center gap-1 rounded border px-2 py-1 text-xs ${index === activeIndex ? 'border-sky-500/50! bg-sky-500/10' : 'hover:bg-white/5'}`}
            >
              <button type="button" className="h-7" onClick={() => select(index)}>
                {deviceName(devicesOf(draft), index)}
                <span className="ml-1 text-muted-foreground">{t('modules.modulesPage.pinNumber', { pin: device.pin ?? '—' })}</span>
              </button>
              <RemoveButton
                label={t('modules.modulesPage.removeDeviceNumber', { number: position + 1 })}
                onClick={() => {
                  removeDevice(index)
                  clearPreview()
                  select(-1)
                }}
              />
            </div>
          ))}
        </div>
      )}
    </PageSection>
  )
}
