import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { X } from 'lucide-react'

import { SubTabs } from '@/app/workspace/SubTabs'
import { ModalDialog } from '@/components/ui/modal-dialog'
import { useDraftStore } from '@/features/device/draft/draft-store'
import type { HardwareDeviceConfiguration } from '@shared/configuration-schema'
import { t } from '@shared/ui-text'
import { namedGroup } from '../../layers/group-commands'
import { NEW_GROUP, type GroupChoice } from '../../layers/group-names'
import { GroupSelect } from '../../layers/GroupSelect'
import type { LayerRefusal } from '../device-layers'
import { seenFromGroup } from '../group-view'
import { useLibraryStore, type LibraryTab } from '../library-store'
import { placedAlone, type FittedItem } from '../place/item-fit'
import { FIRST_PLACE, targetOf, type LampPlace } from '../place/lamp-target'
import { isSmall } from '../place/panel-place'
import { LampStageProvider } from '../play/LampStageProvider'
import { BAR_PRESETS, type RevBar } from '../rev-bar/rev-bar'
import { SchemeSelect } from '../SchemeSelect'
import { useScheme } from '../use-scheme'
import { BarPage } from './bar/BarPage'
import { ItemsPage } from './ItemsPage'
import {
  addition,
  announceChange,
  changeDevice,
  refusalText,
  replacedBy,
  undoLayers
} from './library-actions'
import { MotionButton } from './MotionButton'
import { PlaceBar } from './PlaceBar'
import type { OpenedSet } from './SetEditor'
import { SetsPage } from './SetsPage'
import { carryBar, draftBarOn } from './use-bar'
import { WindowFooter, type Said } from './WindowFooter'

const TAB_NAMES: Readonly<Record<LibraryTab, string>> = {
  items: t('modules.library.window.items'),
  sets: t('modules.library.window.sets'),
  bar: t('modules.library.window.bar')
}
const CUSTOM_LAYER = { type: 'solid', color: '#38BDF8' } as const

function useKnownGroup(group: GroupChoice): GroupChoice {
  return useDraftStore(({ draft }) => {
    const isKnown = draft?.led_groups?.some(({ id }) => id === group)
    return group === undefined || isKnown ? group : NEW_GROUP
  })
}

export function LibraryWindow({
  output,
  device,
  group: wantedGroup,
  onClose
}: {
  output: number
  device: HardwareDeviceConfiguration
  group: GroupChoice
  onClose: () => void
}): React.JSX.Element {
  const [opened] = useState(device)
  const [wantedPlace, setPlace] = useState<LampPlace>({ ...FIRST_PLACE, group: wantedGroup })
  const group = useKnownGroup(wantedPlace.group)
  const place = useMemo(() => ({ ...wantedPlace, group }), [group, wantedPlace])
  const [said, setSaid] = useState<Said | null>(null)
  const [set, openSet] = useState<OpenedSet | null>(null)
  const { tab: wanted, showTab } = useLibraryStore()
  const scheme = useScheme(device)
  const target = useMemo(() => targetOf(opened, place), [opened, place])
  const tabs = useMemo((): readonly LibraryTab[] => {
    if (target.kind === 'strip') return target.inOnePiece ? ['items'] : ['items', 'sets']
    return isSmall(target.size) ? ['items', 'bar'] : ['items', 'sets', 'bar']
  }, [target])
  const tab = tabs.includes(wanted) ? wanted : 'items'
  const now = useRef(device)
  useEffect(() => {
    now.current = device
  })

  const undo = useCallback((): void => {
    undoLayers()
    setSaid(null)
  }, [])

  const refuse = useCallback(
    (refusal: LayerRefusal): void => setSaid({ text: refusalText(refusal), warning: true }),
    []
  )

  const add = useCallback(
    ({ parts }: FittedItem, name: string): void => {
      const named = namedGroup(target.group, name)
      const change = { ...addition(now.current, parts, target), group: named }
      const refusal = changeDevice(output, change)
      if (refusal) {
        refuse(refusal)
        return
      }
      setPlace((held) => ({ ...held, group: named }))
      const replaced = replacedBy(change)
      const text =
        replaced > 0
          ? t('modules.library.window.addedInstead', { name, count: replaced })
          : t('modules.library.window.added', { name })
      setSaid({ text, undo })
    },
    [output, refuse, target, undo]
  )

  const chooseGroup = (choice: GroupChoice): void => {
    carryBar(output, seenFromGroup(device, group), seenFromGroup(device, choice), target.size)
    setPlace((held) => ({ ...held, group: choice }))
  }

  const editBar = useCallback(
    (bar: RevBar): void => {
      draftBarOn(output, seenFromGroup(now.current, target.group), target.size, bar)
      showTab('bar')
    },
    [output, showTab, target]
  )

  const adjust = useCallback(
    (item: string): void => {
      const preset = BAR_PRESETS.find(({ id }) => item === `bar-${id}`)
      if (preset) editBar(preset.bar)
    },
    [editBar]
  )

  const addCustom = (): void => {
    const refusal = changeDevice(output, {
      added: placedAlone(CUSTOM_LAYER, target),
      group: namedGroup(target.group, t('modules.layerGroups.group'))
    })
    if (refusal) refuse(refusal)
    else onClose()
  }

  const finish = (title: string): void => {
    onClose()
    announceChange(title)
  }

  return (
    <ModalDialog
      label={t('modules.library.window.title')}
      className="flex h-[46rem] max-h-[92vh] w-[66rem] max-w-[95vw] flex-col overflow-hidden"
      onClose={onClose}
    >
      <LampStageProvider>
        <header className="flex flex-none items-center gap-3 px-3 pt-3 pb-1">
          <h2 className="min-w-0 flex-1 truncate text-sm font-semibold text-foreground">
            {t('modules.library.window.title')}
          </h2>
          <span aria-hidden="true" className="text-muted-foreground">
            {t('modules.layerGroups.group')}
          </span>
          <GroupSelect
            className="max-w-40"
            title={t('modules.hints.effect.group')}
            value={group}
            onChange={chooseGroup}
          />
          <SchemeSelect
            output={output}
            device={device}
            onPaint={() => setSaid({ text: t('modules.library.schemes.painted'), undo })}
            onRefused={refuse}
          />
          <MotionButton />
          <button
            type="button"
            aria-label={t('common.close')}
            title={t('common.close')}
            className="flex size-8 flex-none items-center justify-center rounded-md text-muted-foreground hover:bg-white/5"
            onClick={onClose}
          >
            <X aria-hidden="true" className="size-4" />
          </button>
        </header>
        <SubTabs
          label={t('modules.library.window.sections')}
          tabs={tabs.map((id) => ({ id, label: TAB_NAMES[id] }))}
          value={tab}
          onChange={showTab}
        />
        {tab === 'bar' || target.inOnePiece ? null : (
          <PlaceBar device={device} target={target} place={place} onChange={setPlace} />
        )}
        {tab === 'items' ? (
          <ItemsPage
            device={device}
            target={target}
            scheme={scheme}
            onAdd={add}
            onAdjust={adjust}
            onCustom={addCustom}
          />
        ) : tab === 'sets' ? (
          <SetsPage
            output={output}
            device={device}
            target={target}
            scheme={scheme}
            opened={set}
            onOpen={openSet}
            onEditBar={editBar}
            onRefused={refuse}
            onDone={finish}
          />
        ) : (
          <BarPage
            output={output}
            device={device}
            size={target.size}
            group={group}
            scheme={scheme}
            onRefused={refuse}
            onDone={finish}
          />
        )}
        <WindowFooter device={device} said={said} onClose={onClose} />
      </LampStageProvider>
    </ModalDialog>
  )
}
