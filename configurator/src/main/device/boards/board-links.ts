import { DEFAULT_BAUD_RATE, type DeviceErrorCode, type DeviceResult, type DeviceState } from '../../../shared/device'
import type { SerialTrafficLog } from '../../../shared/serial-traffic'
import { t } from '@shared/ui-text'
import type { ConnectionManager } from '../device-connection'
import { failure, success, toPortError } from '../device-errors'
import type { LinkOwner } from '../link-owner'
import { STARTING_MS, boardSpeed, speedMatters, type SpeedList } from '../serial/probe-speeds'
import { BRIDGE_FIRST_RATES } from '../serial/scan-plan'
import { foundBoard } from './board-directory'
import type { BoardRoster, Plugged } from './board-roster'
import type { KnownBoard } from './known-boards'
import { PortVisits } from './port-visits'

const CHECK_MS = 20_000
const NOT_PITRIG: readonly DeviceErrorCode[] = ['no_answer', 'not_pitrig', 'damaged_reply']

type Answer = DeviceResult<DeviceState>

interface Stranger {
  port: Plugged
  expected?: KnownBoard
  only?: string
}

interface BoardLinksOptions {
  connection: ConnectionManager
  owner: LinkOwner
  roster: BoardRoster
  look: () => Promise<void>
  onChecking: () => void
  onSerialTraffic?: (log: SerialTrafficLog) => void
}

export class BoardLinks {
  readonly checking = new Map<string, string | undefined>()
  private readonly connection: ConnectionManager
  private readonly owner: LinkOwner
  private readonly roster: BoardRoster
  private readonly look: () => Promise<void>
  private readonly onChecking: () => void
  private readonly visits: PortVisits
  private turn = 0

  constructor(options: BoardLinksOptions) {
    this.connection = options.connection
    this.owner = options.owner
    this.roster = options.roster
    this.look = options.look
    this.onChecking = options.onChecking
    this.visits = new PortVisits(options.connection.leases, options.onSerialTraffic)
  }

  stop(): Promise<void> {
    this.turn += 1
    return this.visits.stopAll()
  }

  async interrupt(): Promise<number> {
    const turn = ++this.turn
    if (this.owner.activity === 'connect') {
      await this.connection.cancelAutoConnect()
      await this.owner.whenIdle()
    }
    return turn
  }

  async take(key: string | undefined, { itself = false, lastTry = true } = {}): Promise<Answer> {
    return this.connecting(async (outdated) => {
      const state = this.connection.getState()
      if (state.status === 'connected' && state.board === key) return success(state)
      await this.connection.closeDevicePorts({ board: key })
      await this.look()
      if (outdated()) return cancelled()
      const port = this.roster.portOf(key)
      const known = this.roster.board(key)
      if (!port || !known) return success(this.connection.getState())
      const answer = await this.open(port, knownSpeeds(port, known), itself ? key : undefined)
      if (answer.ok || answer.error.code === 'cancelled') return answer
      await this.look()
      if (this.roster.portOf(key) === undefined) return success(this.connection.getState())
      if (lastTry) this.connection.setState({ status: 'error', error: answer.error })
      return answer
    })
  }

  async meet(stranger: Stranger): Promise<Answer> {
    const { port, expected, only } = stranger
    return this.whileChecking(stranger, () =>
      this.connecting(() => this.open(port, strangerSpeeds(port, expected), only))
    )
  }

  async visit(stranger: Stranger): Promise<Answer> {
    const { port, expected } = stranger
    return this.whileChecking(stranger, async () => {
      try {
        const { info, baudRate } = await this.visits.identify({
          record: port.record,
          speeds: strangerSpeeds(port, expected),
          holdUntil: Date.now() + CHECK_MS,
          fromPlugin: port.kind === 'pitrig' || port.fed !== undefined
        })
        this.roster.recognise(foundBoard(port.record, info, baudRate), expected?.key, Date.now())
        return success(this.connection.getState())
      } catch (error) {
        return failure(toPortError(error, port.record.summary.displayName))
      }
    })
  }

  private async whileChecking(
    { port, expected }: Stranger,
    work: () => Promise<Answer>
  ): Promise<Answer> {
    this.checking.set(port.path, expected?.key)
    this.onChecking()
    try {
      const answer = await work()
      if (answer.ok || answer.error.code === 'cancelled') return answer
      await this.look()
      if (!this.roster.port(port.path)) return success(this.connection.getState())
      if (port.kind === 'pitrig' || !NOT_PITRIG.includes(answer.error.code)) return answer
      this.roster.refuse(port)
      return success(this.connection.getState())
    } finally {
      this.checking.delete(port.path)
      this.onChecking()
    }
  }

  private async connecting(work: (outdated: () => boolean) => Promise<Answer>): Promise<Answer> {
    const turn = await this.interrupt()
    const outdated = (): boolean => turn !== this.turn
    if (outdated()) return cancelled()
    return this.owner.operation<Answer>(
      'connect',
      async () => (outdated() ? cancelled() : work(outdated)),
      (error) => failure(error)
    )
  }

  private async open(port: Plugged, speeds: SpeedList, only: string | undefined): Promise<Answer> {
    const patience = speeds.length > 1 ? CHECK_MS : STARTING_MS
    const answer = await this.connection.openWithToken(port.record.summary.id, speeds, {
      token: this.connection.startOperation(),
      quiet: true,
      holdUntil: startsNow(port) ? Date.now() + patience : undefined,
      only
    })
    if (!answer.ok && answer.error.code !== 'cancelled') {
      this.connection.leases.dropAll()
      this.connection.setState({ status: 'disconnected' })
    }
    return answer
  }
}

function startsNow({ kind, cameAt }: Plugged): boolean {
  return kind === 'bridge' || Date.now() - cameAt < STARTING_MS
}

function knownSpeeds(port: Plugged, known: KnownBoard): SpeedList {
  if (!speedMatters(port.kind)) return [known.baudRate]
  return speedList([port.fed?.baudRate, known.baudRate, boardSpeed(known.board)])
}

function strangerSpeeds(port: Plugged, expected: KnownBoard | undefined): SpeedList {
  if (!speedMatters(port.kind)) return [DEFAULT_BAUD_RATE]
  return speedList([expected?.baudRate, ...BRIDGE_FIRST_RATES])
}

function speedList(rates: readonly (number | undefined)[]): SpeedList {
  const [first = DEFAULT_BAUD_RATE, ...others] = new Set(rates.filter((rate) => rate !== undefined))
  return [first, ...others]
}

function cancelled(): Answer {
  const message = t('device.deviceConnection.deviceScanWasCancelled')
  return failure({ code: 'cancelled', message })
}
