import { useState } from 'react'
import { createPortal } from 'react-dom'

import { AddButton } from '@/components/form/edit-buttons'
import { Button } from '@/components/ui/button'
import type { HardwareDeviceConfiguration } from '@shared/configuration-schema'
import { t } from '@shared/ui-text'
import type { GroupChoice } from '../../layers/group-names'
import { drawnOf } from '../../modules-document'
import { useModulesStore } from '../../modules-store'
import { seenFromGroup } from '../group-view'
import { useLibraryStore, type LibraryTab } from '../library-store'
import { groupOfBar, hasBar } from '../rev-bar/saved-bar'
import { LibraryWindow } from './LibraryWindow'
import { leaveReadyBar } from './use-bar'

export function LibraryButton({
  output,
  device
}: {
  output: number
  device: HardwareDeviceConfiguration
}): React.JSX.Element {
  const [open, setOpen] = useState(false)
  const [group, setGroup] = useState<GroupChoice>()
  const chosen = useModulesStore(
    ({ group: selected, effect }) => selected ?? device.effects?.[effect]?.group
  )
  const showTab = useLibraryStore((state) => state.showTab)
  const { width, height } = drawnOf(device)
  const show = (tab: LibraryTab, into: GroupChoice): void => {
    showTab(tab)
    setGroup(into)
    setOpen(true)
  }
  const editBar = (): void => {
    const into = hasBar(seenFromGroup(device, chosen)) ? chosen : groupOfBar(device)
    leaveReadyBar(output, seenFromGroup(device, into), { width, height })
    show('bar', into)
  }
  return (
    <>
      <div className="flex items-center gap-1">
        <div className="min-w-0 flex-1">
          <AddButton label={t('modules.library.window.open')} onClick={() => show('items', chosen)} />
        </div>
        {hasBar(device) ? (
          <Button variant="outline" className="h-7 flex-none px-2" onClick={editBar}>
            {t('modules.library.window.editBar')}
          </Button>
        ) : null}
      </div>
      {open
        ? createPortal(
            <LibraryWindow
              key={`${width}×${height}`}
              output={output}
              device={device}
              group={group}
              onClose={() => setOpen(false)}
            />,
            document.body
          )
        : null}
    </>
  )
}
