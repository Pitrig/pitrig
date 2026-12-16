import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { CopyPlus } from 'lucide-react'

import { useDraftStore } from '@/features/device/draft/draft-store'
import { clearNotice, showNotice } from '@/features/notices/notice-store'
import { usePopoverAnchor } from '@/components/ui/popover-anchor'
import type { HardwareDeviceConfiguration } from '@shared/configuration-schema'
import { t } from '@shared/ui-text'
import { copyLayers } from './layer-copy'
import { LAMP_NOTICE } from '../preview/lamp-notice'
import { deviceName } from '../device-name'
import { devicesOf } from '../modules-document'

const WIDTH = 240

function report(count: number, name: string, cut: boolean, lamps: number): void {
  showNotice({
    source: LAMP_NOTICE,
    kind: 'info',
    title: t('modules.copyLayers.copied', { count, name }),
    detail: cut ? t('modules.copyLayers.cut', { lamps }) : undefined,
    actions: [
      {
        label: t('modules.lamps.undo'),
        run: () => {
          useDraftStore.getState().undo()
          clearNotice(LAMP_NOTICE)
        }
      }
    ]
  })
}

export function CopyLayersMenu({
  output,
  device,
  indices
}: {
  output: number
  device: HardwareDeviceConfiguration
  indices: readonly number[]
}): React.JSX.Element {
  const draft = useDraftStore((state) => state.draft)
  const [open, setOpen] = useState(false)
  const dismiss = useCallback(() => setOpen(false), [])
  const { trigger, popover, anchor } = usePopoverAnchor(open, WIDTH, dismiss)
  const wasOpen = useRef(false)
  useEffect(() => {
    if (wasOpen.current && !open) trigger.current?.focus()
    wasOpen.current = open
  }, [open, trigger])
  const targets = devicesOf(draft).flatMap((entry, index) =>
    index !== output && entry.type === device.type ? [{ entry, index }] : []
  )
  const count = indices.length
  const none = (device.effects ?? []).length === 0 || targets.length === 0

  const copy = (to: number, name: string): void => {
    setOpen(false)
    const all = (device.effects ?? []).map((_, index) => index)
    const result = copyLayers(output, count > 0 ? indices : all, to)
    if (!result) {
      showNotice({ source: LAMP_NOTICE, kind: 'error', title: t('modules.copyLayers.failed', { name }) })
      return
    }
    report(result.copied, name, result.cut, result.lamps)
  }

  return (
    <>
      <button
        ref={trigger}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        disabled={none}
        title={targets.length === 0 ? t('modules.copyLayers.noOtherDevice') : undefined}
        className="flex h-7 items-center gap-1.5 rounded-md border px-2 text-xs hover:bg-white/5 disabled:opacity-40"
        onClick={() => setOpen((shown) => !shown)}
      >
        <CopyPlus aria-hidden="true" className="size-3.5" />
        {count > 0 ? t('modules.copyLayers.copySelected', { count }) : t('modules.copyLayers.copyAll')}
      </button>
      {open && anchor
        ? createPortal(
            <div
              ref={popover}
              role="menu"
              className="fixed z-50 overflow-auto rounded-md border bg-background p-1 text-xs shadow-lg"
              style={{ left: anchor.left, top: anchor.top, bottom: anchor.bottom, width: WIDTH, maxHeight: anchor.maxHeight }}
            >
              {targets.map(({ index }) => (
                <button
                  key={index}
                  type="button"
                  role="menuitem"
                  className="flex h-7 w-full items-center rounded px-2 text-left hover:bg-muted"
                  onClick={() => copy(index, deviceName(devicesOf(draft), index))}
                >
                  <span className="truncate">{deviceName(devicesOf(draft), index)}</span>
                </button>
              ))}
            </div>,
            document.body
          )
        : null}
    </>
  )
}
