import { useEffect, useRef, useState } from 'react'

import {
  DEFAULT_BAUD_RATE,
  SUPPORTED_BAUD_RATES,
  type DeviceResult,
  type DeviceState,
  type SerialPortSummary
} from '@shared/device'
import { t } from '@shared/ui-text'
import { usbPortKind } from '@shared/usb-ports'
import { Button } from '@/components/ui/button'
import { ModalDialog } from '@/components/ui/modal-dialog'
import { Select } from '@/components/ui/select'
import { operationErrorMessage } from '@/features/device/bridge-errors'
import { clearConnectionProblem } from '@/features/device/connection-notice'
import { useConnectionStore } from '@/features/device/connection-store'
import { endBoardPreview } from '@/features/modules/preview/end-board-preview'
import { writeEventLog } from '@/lib/event-log'
import { returnToBoard } from './select-board'

const LOOK_MS = 2_000

async function connectTo(portId: string, baudRate: number): Promise<DeviceResult<DeviceState>> {
  writeEventLog('Manual connection requested', { portId, baudRate })
  const answer = await window.pitrig.connectDevice({ portId, baudRate, waitForStart: true })
  writeEventLog('Manual connection completed', answer)
  return answer
}

function usePorts(): readonly SerialPortSummary[] {
  const [ports, setPorts] = useState<readonly SerialPortSummary[]>([])
  useEffect(() => {
    let closed = false
    const look = async (): Promise<void> => {
      const listed = await window.pitrig.listSerialPorts().catch(() => undefined)
      if (!closed && listed?.ok) setPorts(listed.value)
    }
    void look()
    const timer = window.setInterval(() => void look(), LOOK_MS)
    return () => {
      closed = true
      window.clearInterval(timer)
    }
  }, [])
  return ports
}

export function ManualPortDialog({ onClose }: { onClose: () => void }): React.JSX.Element {
  const ports = usePorts()
  const [chosen, setChosen] = useState('')
  const [baudRate, setBaudRate] = useState<number>(DEFAULT_BAUD_RATE)
  const [connecting, setConnecting] = useState(false)
  const [message, setMessage] = useState<string>()
  const before = useRef(useConnectionStore.getState().board)
  const cancelled = useRef(false)
  const leaving = useRef<Promise<unknown>>(undefined)
  const port = ports.find(({ id }) => id === chosen)
  const portId = port?.id ?? ''

  const connect = async (): Promise<void> => {
    setConnecting(true)
    setMessage(undefined)
    clearConnectionProblem()
    try {
      void endBoardPreview()
      leaving.current = window.pitrig.disconnectDevice()
      await leaving.current
      if (cancelled.current) return
      const answer = await connectTo(portId, baudRate)
      if (answer.ok) onClose()
      else if (answer.error.code !== 'cancelled') setMessage(answer.error.message)
    } catch (error) {
      setMessage(operationErrorMessage(error))
    } finally {
      setConnecting(false)
    }
  }

  const close = async (): Promise<void> => {
    if (cancelled.current) return
    cancelled.current = true
    await leaving.current?.catch(() => undefined)
    if (connecting) await window.pitrig.cancelAutoConnect().catch(() => undefined)
    onClose()
    returnToBoard(before.current)
  }

  return (
    <ModalDialog
      label={t('boards.port.title')}
      className="w-[26rem] space-y-3 p-4"
      onClose={() => void close()}
    >
      <h2 className="text-sm font-semibold text-foreground">{t('boards.port.title')}</h2>
      <div className="flex gap-2">
        <Select
          aria-label={t('device.connection.portLabel')}
          className="min-w-0 flex-1"
          value={portId}
          disabled={connecting}
          placeholder={ports.length === 0 ? t('boards.port.none') : t('boards.port.choose')}
          options={ports.map(({ id, displayName }) => ({ value: id, label: displayName }))}
          onChange={setChosen}
        />
        <Select
          aria-label={t('device.connection.baudRateLabel')}
          className="w-28 flex-none"
          value={String(baudRate)}
          disabled={connecting}
          options={SUPPORTED_BAUD_RATES.map((rate) => ({ value: String(rate), label: String(rate) }))}
          onChange={(rate) => setBaudRate(Number(rate))}
        />
      </div>
      {port && usbPortKind(port) === 'other' ? (
        <p className="text-amber-200">{t('updates.all.portKind.other')}</p>
      ) : null}
      {message ? (
        <p role="alert" className="break-words text-red-300">
          {message}
        </p>
      ) : null}
      <div className="flex justify-end gap-2">
        <Button variant="outline" onClick={() => void close()}>
          {t('common.cancel')}
        </Button>
        <Button disabled={connecting || portId === ''} onClick={() => void connect()}>
          {connecting ? t('boards.port.connecting') : t('device.connection.connect')}
        </Button>
      </div>
    </ModalDialog>
  )
}
