import { CONTROL_PREFIX } from '../../shared/control-protocol'
import type { DeviceResult, DeviceState } from '../../shared/device'
import type { ConnectionManager } from './device-connection'
import { success } from './device-errors'
import type { LinkOwner } from './link-owner'
import { requestResponse, type BoardWrite } from './protocol/pitrig-protocol'
import { closePort } from './serial/serial-port-lifecycle'
import { sentTraffic } from './serial/serial-traffic-reporter'

const REBOOT_TIMEOUT_MS = 2_000

export async function rebootBoard(
  connection: ConnectionManager,
  owner: LinkOwner
): Promise<DeviceResult<DeviceState>> {
  return owner.command(async ({ port, traffic }) => {
    await requestResponse(
      port,
      `${CONTROL_PREFIX}REBOOT\n`,
      `${CONTROL_PREFIX}OK:REBOOTING`,
      REBOOT_TIMEOUT_MS,
      sentTraffic(traffic),
      'board_refused'
    )
    const released = connection.releaseActivePort()
    await closePort(released?.port ?? port)
    released?.traffic.flush()
    connection.setState({ status: 'disconnected' })
    return success(connection.getState())
  })
}

export async function restartAfter(
  connection: ConnectionManager,
  owner: LinkOwner,
  write?: BoardWrite
): Promise<DeviceResult<DeviceState>> {
  if (write) {
    const written = await owner.command(async ({ port, traffic }) => {
      await write(port, sentTraffic(traffic))
      return success(connection.getState())
    })
    if (!written.ok) return written
  }
  const before = connection.getState()
  const rebooted = await rebootBoard(connection, owner)
  if (!rebooted.ok || !before.connection) return rebooted
  return connection.reconnect({ connection: before.connection, session: before.session })
}
