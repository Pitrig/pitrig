import { useState } from 'react'
import { createPortal } from 'react-dom'

import { AddButton } from '@/components/form/edit-buttons'
import { Button } from '@/components/ui/button'
import type { HardwareDeviceConfiguration } from '@shared/configuration-schema'
import { t } from '@shared/ui-text'
import { drawnOf } from '../../modules-document'
import { useLibraryStore, type LibraryTab } from '../library-store'
import { hasBar } from '../rev-bar/saved-bar'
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
  const showTab = useLibraryStore((state) => state.showTab)
  const { width, height } = drawnOf(device)
  const show = (tab: LibraryTab): void => {
    showTab(tab)
    setOpen(true)
  }
  return (
    <>
      <div className="flex items-center gap-1">
        <div className="min-w-0 flex-1">
          <AddButton label={t('modules.library.window.open')} onClick={() => show('items')} />
        </div>
        {hasBar(device) ? (
          <Button
            variant="outline"
            className="h-7 flex-none px-2"
            onClick={() => {
              leaveReadyBar(output, device, { width, height })
              show('bar')
            }}
          >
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
              onClose={() => setOpen(false)}
            />,
            document.body
          )
        : null}
    </>
  )
}
