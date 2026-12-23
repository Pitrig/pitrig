import { boardBehind, releaseDropsLink } from '../../shared/app-updates'
import { CONTROL_PREFIX } from '../../shared/control-protocol'
import type { DeviceService } from '../device/device-service'
import { RELEASED_FIRMWARE_VERSION } from './release-firmware'

const CHECK_INTERVAL_MS = 2_000

export class FirmwareOffer {
  private timer: ReturnType<typeof setInterval> | undefined
  private offeredPath: string | undefined

  constructor(
    private readonly deviceService: DeviceService,
    private readonly gameRuns: () => boolean
  ) {}

  start(): void {
    this.timer ??= setInterval(() => this.check(), CHECK_INTERVAL_MS)
    this.timer.unref()
  }

  stop(): void {
    clearInterval(this.timer)
    this.timer = undefined
  }

  private check(): void {
    const { session, connection, activity } = this.deviceService.getState()
    if (activity !== undefined) return
    if (connection?.path !== this.offeredPath) this.offeredPath = undefined
    if (!connection || this.offeredPath !== undefined || this.gameRuns()) return
    if (!boardBehind(session, RELEASED_FIRMWARE_VERSION)) return
    if (releaseDropsLink(session, connection) || !this.deviceService.relayAvailable()) return
    this.offeredPath = connection.path
    const line = `${CONTROL_PREFIX}OFFER:${RELEASED_FIRMWARE_VERSION}`
    void this.deviceService.sendCommandLine(line, { poll: true })
  }
}
