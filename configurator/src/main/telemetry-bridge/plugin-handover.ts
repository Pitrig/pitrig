import { performance } from 'node:perf_hooks'

import {
  INPUT_SOURCE_CAPACITY,
  MAXIMUM_INPUT_BUTTONS,
  MAXIMUM_INPUT_SOURCES,
  MAXIMUM_LED_PROFILE_CHOICES,
  MAXIMUM_SWITCH_POSITIONS,
  type InputSource,
  type InputsConfiguration
} from '@shared/configuration-schema'
import {
  BUTTON_TEXT_LIMIT,
  PLUGIN_SILENCE_MS,
  PROPERTY_QUERY_LIMIT,
  type ButtonAction,
  type PluginBoard,
  type PluginStatus,
  type ProfileTable,
  type TelemetryInterest
} from '@shared/telemetry-bridge'
import { samePort, type PortClaims, type PortHandback } from '../device/serial/port-leases'
import { ownFieldLines, withOwnFieldLines } from './plugin-own'

const ACQUIRE_TIMEOUT_MS = 3_000
const RELEASE_REPEAT_MS = 3_000

type Inputs = Pick<TelemetryInterest, 'inputs' | 'wiring' | 'does' | 'turns' | 'profiles'>

interface PendingRelease {
  line: string
  until: number
}

export class PluginHandover implements PortClaims {
  private readonly holds = new Set<string>()
  private readonly releases = new Map<string, PendingRelease>()
  private readonly waiters = new Set<() => void>()
  private sequence = 0
  private status: PluginStatus | undefined
  private statusAt = Number.NEGATIVE_INFINITY
  private fields = ''
  private schema: number | undefined
  private running: string | null = ''
  private inputs = false
  private wiring: string[] = []
  private own: string[] = []
  private find = ''
  private control = true

  constructor(private readonly requestNow: () => void) {}

  setControl(enabled: boolean): void {
    this.control = enabled
  }

  setInterest(fields: string, running: string | null, schema: number): boolean {
    const changed = fields !== this.fields || running !== this.running || schema !== this.schema
    this.fields = fields
    this.running = running
    this.schema = schema
    return changed
  }

  setInputs({ inputs, wiring, does, turns, profiles }: Inputs): boolean {
    const lines = wiring ? [...wiringLines(wiring, does, turns), ...profileLines(profiles)] : []
    const changed = inputs !== this.inputs || lines.join('\n') !== this.wiring.join('\n')
    this.inputs = inputs
    this.wiring = lines
    return changed
  }

  setOwn({ own, find }: Pick<TelemetryInterest, 'own' | 'find'>): boolean {
    const lines = ownFieldLines(own)
    const query = lineText(find, PROPERTY_QUERY_LIMIT).trim()
    const changed = query !== this.find || lines.join('\n') !== this.own.join('\n')
    this.own = lines
    this.find = query
    return changed
  }

  payload(): string {
    const now = performance.now()
    const lines = [`seq=${this.sequence}`, `fields=${this.fields}`]
    if (this.schema !== undefined) lines.push(`schema=${this.schema}`)
    if (this.control) {
      if (this.inputs) lines.push('inputs=1')
      for (const path of this.holds) lines.push(`hold=${path}`)
      if (this.holds.size > 0) lines.push(...this.wiring)
      for (const [key, release] of this.releases) {
        if (release.until < now) this.releases.delete(key)
        else lines.push(release.line)
      }
    }
    if (this.find) lines.push(`find=${this.find}`)
    return `${withOwnFieldLines(lines, this.own).join('\n')}\n`
  }

  receive(status: PluginStatus): void {
    this.status = status
    this.statusAt = performance.now()
    for (const waiter of [...this.waiters]) waiter()
  }

  runningFields(): string | null {
    return this.running
  }

  pluginStatus(): PluginStatus | undefined {
    return this.alive() ? this.status : undefined
  }

  pluginBoards(): PluginBoard[] {
    return this.pluginStatus()?.boards ?? []
  }

  async acquire(path: string): Promise<boolean> {
    const fromPlugin = this.pluginBoards().some((board) => samePort(board.path, path))
    this.holds.add(path)
    this.releases.delete(path.toLowerCase())
    if (!this.control || !this.alive()) return false
    const wanted = ++this.sequence
    this.requestNow()
    await this.waitFor(
      (status) =>
        status.acknowledged >= wanted && !status.boards.some((board) => samePort(board.path, path)),
      ACQUIRE_TIMEOUT_MS
    )
    return fromPlugin
  }

  release(path: string, handback?: PortHandback): void {
    if (!this.holds.delete(path) && !handback) return
    this.sequence += 1
    if (handback && this.control) {
      const handed = handback.fields ? `:${handback.fields}` : ''
      this.releases.set(path.toLowerCase(), {
        line: `release=${path}@${handback.baudRate}${handed}`,
        until: performance.now() + RELEASE_REPEAT_MS
      })
    }
    this.requestNow()
  }

  private alive(): boolean {
    return performance.now() - this.statusAt < PLUGIN_SILENCE_MS
  }

  private waitFor(done: (status: PluginStatus) => boolean, timeoutMs: number): Promise<void> {
    return new Promise((resolve) => {
      const finish = (): void => {
        clearTimeout(timer)
        this.waiters.delete(check)
        resolve()
      }
      const check = (): void => {
        if (this.status && done(this.status)) finish()
      }
      const timer = setTimeout(finish, timeoutMs)
      this.waiters.add(check)
      check()
    })
  }
}

function wiringLines(
  wiring: InputsConfiguration,
  does: ButtonAction[],
  turns: string | null
): string[] {
  const lines = ['wiring=1']
  const buttons = Array.isArray(wiring.buttons) ? wiring.buttons : []
  for (const [index, button] of buttons.slice(0, MAXIMUM_INPUT_BUTTONS).entries()) {
    for (const id of sourceIds(button?.sources, MAXIMUM_INPUT_SOURCES)) {
      if (id) lines.push(`button=${index + 1}:${id}`)
    }
  }
  for (const [index, id] of sourceIds(wiring.switch?.positions, MAXIMUM_SWITCH_POSITIONS).entries()) {
    if (id) lines.push(`position=${index + 1}:${id}`)
  }
  return [...lines, ...describedLines(buttons, does, turns)]
}

function describedLines(
  buttons: InputsConfiguration['buttons'],
  does: ButtonAction[],
  turns: string | null
): string[] {
  const lines = ['described=1']
  for (const [index, button] of (buttons ?? []).slice(0, MAXIMUM_INPUT_BUTTONS).entries()) {
    const name = lineText(button?.name)
    if (name) lines.push(`name=${index + 1}:${name}`)
  }
  for (const action of does) {
    const text = lineText(action.text)
    if (text) lines.push(`does=${action.button}:${text}`)
  }
  if (turns !== null) lines.push(`turns=${lineText(turns)}`)
  return lines
}

function profileLines(profiles: ProfileTable | null): string[] {
  if (!profiles) return ['profiles=0']
  const choices = Array.isArray(profiles.choices) ? profiles.choices : []
  const rows = choices.slice(0, MAXIMUM_LED_PROFILE_CHOICES).map((choice) => {
    const names = [choice?.game, choice?.car].map((name) => String(name ?? '').replace(/[\t\r\n]/g, ' '))
    return `profile=${choice?.profile ?? 1}:${names.join('\t')}`
  })
  return [`profiles=${profiles.fallback ?? 1}`, ...rows]
}

function lineText(value: unknown, limit = BUTTON_TEXT_LIMIT): string {
  return typeof value === 'string' ? value.replace(/[\r\n]/g, '').slice(0, limit) : ''
}

function sourceIds(sources: InputSource[] | undefined, limit: number): string[] {
  if (!Array.isArray(sources)) return []
  return sources
    .slice(0, limit)
    .map((source) => (typeof source?.id === 'string' ? source.id.replace(/[\r\n]/g, '') : ''))
    .map((id) => (Buffer.byteLength(id) < INPUT_SOURCE_CAPACITY ? id : ''))
}
