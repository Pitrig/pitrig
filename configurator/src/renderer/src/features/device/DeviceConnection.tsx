import { useCallback, useEffect, useState } from 'react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Select } from '@/components/ui/select'
import { writeEventLog } from '@/lib/event-log'
import { activityReason } from '@/features/device/board-activity'
import { applyDeviceState } from '@/features/device/apply-device-state'
import { useConnectionStore } from '@/features/device/connection-store'
import { useFirstInstallStore } from '@/features/firmware-update/first-install/first-install-store'
import { BoardChoiceDialog } from '@/features/device/BoardChoiceDialog'
import { AUTO_PORT_ID, connectChosen, useConnectChoice } from '@/features/device/connect-choice'
import { useConnectionNotices } from '@/features/device/use-connection-notices'
import { t } from '@shared/ui-text'
import {
  SUPPORTED_BAUD_RATES,
  type DeviceBoardChoice,
  type DeviceResult,
  type DeviceState,
  type DeviceStatus,
  type SerialPortSummary
} from '@shared/device'

const STATUS_BADGE_STYLES: Record<DeviceStatus, { badge: string; indicator: string }> = {
  disconnected: {
    badge: 'border-zinc-500/40 bg-zinc-500/10 text-zinc-300',
    indicator: 'bg-zinc-400'
  },
  scanning: {
    badge: 'border-sky-500/40 bg-sky-500/15 text-sky-300',
    indicator: 'animate-pulse bg-sky-400'
  },
  connecting: {
    badge: 'border-sky-500/40 bg-sky-500/15 text-sky-300',
    indicator: 'animate-pulse bg-sky-400'
  },
  connected: {
    badge: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300',
    indicator: 'bg-emerald-400'
  },
  disconnecting: {
    badge: 'border-amber-500/40 bg-amber-500/15 text-amber-300',
    indicator: 'animate-pulse bg-amber-400'
  },
  error: {
    badge: 'border-red-500/40 bg-red-500/15 text-red-300',
    indicator: 'bg-red-400'
  }
}

interface DeviceConnectionProps {
  onDetailedStatusChange: (status: string | undefined) => void
}

export function DeviceConnection({
  onDetailedStatusChange
}: DeviceConnectionProps): React.JSX.Element {
  const [ports, setPorts] = useState<SerialPortSummary[]>([])
  const { portId: selectedPortId, baudRate: selectedBaudRate } = useConnectChoice()
  const status = useConnectionStore((store) => store.status)
  const connection = useConnectionStore((store) => store.connection)
  const scan = useConnectionStore((store) => store.scan)
  const error = useConnectionStore((store) => store.error)

  const applyPortResult = useCallback((result: DeviceResult<SerialPortSummary[]>): void => {
    writeEventLog('Serial ports listed', result)
    if (!result.ok) {
      return
    }
    setPorts(result.value)
    useConnectChoice.setState(({ portId }) =>
      result.value.some(({ id }) => id === portId) ? {} : { portId: AUTO_PORT_ID }
    )
  }, [])

  const refreshPorts = useCallback(async (): Promise<void> => {
    applyPortResult(await window.pitrig.listSerialPorts())
  }, [applyPortResult])

  useEffect(() => {
    void window.pitrig.getDeviceState().then((initialState) => {
      writeEventLog('Initial device state', initialState)
      applyDeviceState(initialState)
    })
    void window.pitrig.listSerialPorts().then(applyPortResult)
    return window.pitrig.onDeviceStateChanged((nextState) => {
      writeEventLog('Device state changed', nextState)
      applyDeviceState(nextState)
    })
  }, [applyPortResult])

  const installing = useFirstInstallStore((state) => state.phase === 'running')
  const activity = useConnectionStore((state) => state.activity)
  const cancellable =
    activity === 'connect' ||
    (activity === 'restart' && (status === 'scanning' || status === 'connecting'))
  const blockedReason = cancellable ? undefined : activityReason(activity)
  const isWorking = installing || ['scanning', 'connecting', 'disconnecting'].includes(status)
  const manual = selectedPortId !== AUTO_PORT_ID
  const manualPortName = manual ? ports.find(({ id }) => id === selectedPortId)?.displayName : undefined
  const statusText = formatStatus({ connection, scan, status, manual, manualPortName })
  const boards = status === 'error' && error?.code === 'multiple_devices' ? error.boards : undefined
  const shownStatus = boards ? 'disconnected' : status
  const statusBadgeStyle = STATUS_BADGE_STYLES[shownStatus]

  useEffect(() => {
    onDetailedStatusChange(statusText)
  }, [onDetailedStatusChange, statusText])

  const primaryAction = async (): Promise<void> => {
    if (status === 'connected') {
      writeEventLog('Disconnect requested')
      const result = await window.pitrig.disconnectDevice()
      writeEventLog('Disconnect completed', result)
    } else if (status === 'error') {
      writeEventLog('Clearing failed device session before retry')
      await window.pitrig.disconnectDevice()
      await connectChosen()
    } else if (status === 'scanning' || status === 'connecting') {
      writeEventLog('Connection cancellation requested')
      const result = await window.pitrig.cancelAutoConnect()
      writeEventLog('Connection cancellation completed', result)
    } else {
      await connectChosen()
    }
  }

  const actionLabels: Record<string, string> = {
    connect: t('device.connection.connect'),
    cancel: t('device.connection.cancel'),
    disconnect: t('device.connection.disconnect'),
    disconnecting: t('device.connection.disconnecting')
  }
  const activeLabel =
    status === 'connected'
      ? 'disconnect'
      : status === 'scanning' || status === 'connecting'
        ? 'cancel'
        : status === 'disconnecting'
          ? 'disconnecting'
          : 'connect'

  useConnectionNotices(status, error)

  const chooseBoard = async (board: DeviceBoardChoice): Promise<void> => {
    await window.pitrig.disconnectDevice()
    await window.pitrig.connectDevice({ portId: board.portId, baudRate: board.baudRate })
  }

  return (
    <div className="flex items-center gap-2">
      <div className="w-28 flex-none">
        {selectedPortId !== AUTO_PORT_ID ? (
          <Select
            aria-label={t('device.connection.baudRateLabel')}
            className="w-full"
            value={String(selectedBaudRate)}
            disabled={isWorking || status === 'connected'}
            options={SUPPORTED_BAUD_RATES.map((rate) => ({ value: String(rate), label: String(rate) }))}
            onChange={(rate) => useConnectChoice.setState({ baudRate: Number(rate) })}
          />
        ) : null}
      </div>

      <Select
        aria-label={t('device.connection.portLabel')}
        className="w-64 flex-none"
        value={selectedPortId}
        disabled={isWorking || status === 'connected'}
        options={[
          { value: AUTO_PORT_ID, label: t('device.connection.autoPort') },
          ...ports.map((port) => ({ value: port.id, label: port.displayName }))
        ]}
        onChange={(portId) => useConnectChoice.setState({ portId })}
      />

      <Button
        className="w-24 flex-none"
        variant="outline"
        disabled={isWorking || status === 'connected'}
        onClick={() => void refreshPorts()}
      >
        {t('device.connection.refresh')}
      </Button>
      <Button
        className="w-28 flex-none"
        disabled={installing || status === 'disconnecting' || blockedReason !== undefined}
        title={blockedReason}
        onClick={() => void primaryAction()}
      >
        <span className="grid">
          {Object.entries(actionLabels).map(([key, label]) => (
            <span
              key={key}
              className={`col-start-1 row-start-1 ${key === activeLabel ? '' : 'invisible'}`}
              aria-hidden={key === activeLabel ? undefined : true}
            >
              {label}
            </span>
          ))}
        </span>
      </Button>
      <Badge
        className={`w-24 flex-none justify-center gap-1.5 ${statusBadgeStyle.badge}`}
        variant="outline"
      >
        <span
          aria-hidden="true"
          className={`size-1.5 rounded-full ${statusBadgeStyle.indicator}`}
        />
        {t(`device.status.${shownStatus}`)}
      </Badge>
      {boards ? (
        <BoardChoiceDialog
          boards={boards}
          onChoose={(board) => void chooseBoard(board)}
          onClose={() => void window.pitrig.disconnectDevice()}
        />
      ) : null}
    </div>
  )
}

function formatStatus(input: {
  connection: DeviceState['connection']
  scan: DeviceState['scan']
  status: DeviceStatus
  manual: boolean
  manualPortName: string | undefined
}): string | undefined {
  if (input.status === 'scanning' && input.scan) {
    return t('device.connection.lookingOn', {
      port: input.scan.displayName,
      attempt: input.scan.attempt,
      total: input.scan.totalAttempts
    })
  }
  if (input.status === 'connecting' && input.manual && input.manualPortName) {
    return t('device.connection.lookingOnPort', { port: input.manualPortName })
  }
  if (input.status === 'connected' && input.connection && !input.manual) {
    return t('device.connection.connectedAt', {
      displayName: input.connection.displayName,
      baudRate: input.connection.baudRate
    })
  }
  return undefined
}
