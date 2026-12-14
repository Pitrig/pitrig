import { useEffect, useRef } from 'react'

import { openFirstInstall } from '@/features/firmware-update/first-install/first-install-store'
import { clearNotice, showNotice, type Notice } from '@/features/notices/notice-store'
import { connectChosen } from './connect-choice'
import { useSaveToBoardStore } from './save/save-to-board-store'
import { t } from '@shared/ui-text'
import type { DeviceError, DeviceStatus } from '@shared/device'

const SOURCE = 'connection'

function permissionDetail(): string {
  return navigator.userAgent.includes('Linux')
    ? t('device.connection.notice.permissionLinux')
    : t('device.connection.notice.permissionOther')
}

type ShownError = Pick<DeviceError, 'code' | 'message' | 'port'>

function describe({ code, message, port }: ShownError): Notice['title'][] {
  switch (code) {
    case 'no_device':
      return [t('device.connection.notice.noBoard'), t('device.connection.notice.noBoardDetail')]
    case 'no_port':
      return [t('device.connection.notice.noPort'), t('device.connection.notice.noPortDetail')]
    case 'port_busy':
      if (port === undefined) return [message]
      return [
        t('device.connection.notice.portBusy', { port }),
        t('device.connection.notice.portBusyDetail')
      ]
    case 'permission_denied':
      return [t('device.connection.notice.permission'), permissionDetail()]
    default:
      return [message]
  }
}

async function tryAgain(): Promise<void> {
  await window.pitrig.disconnectDevice()
  await connectChosen()
}

export function useConnectionNotices(status: DeviceStatus, error: DeviceError | undefined): void {
  const code = error?.code
  const message = error?.message ?? ''
  const port = error?.port
  const saving = useSaveToBoardStore((state) => state.running)
  const ownedBySave = useRef<string>(undefined)
  useEffect(() => {
    const silent = code === undefined || code === 'cancelled' || code === 'multiple_devices'
    if (status !== 'error' || silent) {
      ownedBySave.current = undefined
      clearNotice(SOURCE)
      return
    }
    const shown = `${code}|${message}|${port ?? ''}`
    if (saving) ownedBySave.current = shown
    if (ownedBySave.current === shown) {
      clearNotice(SOURCE)
      return
    }
    ownedBySave.current = undefined
    const [title = message, detail] = describe({ code, message, port })
    const again = {
      label: t('device.connection.notice.tryAgain'),
      run: () => void tryAgain(),
      primary: true
    }
    const install = {
      label: t('device.connection.notice.installPitrig'),
      run: () => openFirstInstall()
    }
    showNotice({
      source: SOURCE,
      kind: 'error',
      title,
      detail,
      actions: code === 'no_device' ? [again, install] : [again]
    })
  }, [status, code, message, port, saving])
}
