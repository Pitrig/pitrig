import { clearNotice, showNotice, type Notice } from '@/features/notices/notice-store'
import type { DeviceError } from '@shared/device'
import { t } from '@shared/ui-text'

const SOURCE = 'connection'

export type ShownError = Pick<DeviceError, 'code' | 'message' | 'port'>

function permissionDetail(): string {
  return navigator.userAgent.includes('Linux')
    ? t('device.connection.notice.permissionLinux')
    : t('device.connection.notice.permissionOther')
}

function describe({ code, message, port }: ShownError): { title: string; detail?: string } {
  if (code === 'port_busy' && port !== undefined) {
    return {
      title: t('device.connection.notice.portBusy', { port }),
      detail: t('device.connection.notice.portBusyDetail')
    }
  }
  if (code === 'permission_denied') {
    return { title: t('device.connection.notice.permission'), detail: permissionDetail() }
  }
  return { title: message }
}

export function showConnectionProblem(error: ShownError, tryAgain: () => void): Notice {
  const notice: Notice = {
    source: SOURCE,
    kind: 'error',
    ...describe(error),
    actions: [{ label: t('device.connection.notice.tryAgain'), run: tryAgain, primary: true }]
  }
  showNotice(notice)
  return notice
}

export function clearConnectionProblem(): void {
  clearNotice(SOURCE)
}
