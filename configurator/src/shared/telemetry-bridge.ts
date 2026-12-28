import type { InputsConfiguration, LedProfilesConfiguration, OwnField } from './configuration-schema'
import { SIMHUB_LINK } from './simhub-data'
import type { TelemetryValueType } from './telemetry-catalog'
import { sourceNameOf } from './telemetry-derived'
import { TELEMETRY_FIELDS, fieldOfName } from './telemetry-fields'
import type { TelemetryValue } from './telemetry-value'
import { PLUGIN_PREFIX } from './control-protocol'

export const TELEMETRY_BRIDGE_START_CHANNEL = 'telemetry-bridge:start' as const
export const TELEMETRY_BRIDGE_STATUS_CHANNEL = 'telemetry-bridge:status' as const
export const TELEMETRY_BRIDGE_STATUS_CHANGED_CHANNEL = 'telemetry-bridge:status-changed' as const
export const TELEMETRY_BRIDGE_SNAPSHOT_CHANNEL = 'telemetry-bridge:snapshot' as const
export const TELEMETRY_BRIDGE_INTEREST_CHANNEL = 'telemetry-bridge:interest' as const
export const TELEMETRY_BRIDGE_SIMULATE_CHANNEL = 'telemetry-bridge:simulate' as const
export const TELEMETRY_BRIDGE_INPUT_CHANNEL = 'telemetry-bridge:input' as const
export const TELEMETRY_BRIDGE_OWN_CHANNEL = 'telemetry-bridge:own' as const

export const SIMULATION_LAPSE_MS = 1_500
export const SIMULATION_PAYLOAD_LIMIT = 16_384

export interface TelemetrySimulation {
  payload: string
  active: boolean
}

export const SNAPSHOT_INTERVAL_MS = 16

export const PLUGIN_STATUS_MARKER = `${PLUGIN_PREFIX}STATUS`
export const PLUGIN_INPUT_MARKER = `${PLUGIN_PREFIX}INPUT`
export const PLUGIN_OWN_MARKER = `${PLUGIN_PREFIX}OWN`
export const PLUGIN_FOUND_MARKER = `${PLUGIN_PREFIX}FOUND`
export const PLUGIN_SILENCE_MS = SIMHUB_LINK.silenceMs

export const LINK_MAGIC = SIMHUB_LINK.magic
export const LINK_VERSION = SIMHUB_LINK.version
export const LINK_DEFAULT_PORT = SIMHUB_LINK.port
export const LINK_SOURCE_PORT = SIMHUB_LINK.sourcePort
export const LINK_MAXIMUM_PAYLOAD = SIMHUB_LINK.maximumPayload
export const LINK_HEADER_BYTES = SIMHUB_LINK.headerBytes
export const LINK_SEQUENCE_OFFSET = SIMHUB_LINK.sequenceOffset
export const LINK_LOOPBACK_ADDRESS = '127.0.0.1'
export const LINK_ANY_ADDRESS = '0.0.0.0'
export const LINK_DEFAULT_SIMHUB_HOST = '127.0.0.1'
const LINK_KEYFRAME_INTERVAL_MS = SIMHUB_LINK.keyframeIntervalMs
export const SOURCE_IDLE_MS = Math.round(LINK_KEYFRAME_INTERVAL_MS * 1.5)
export const SUBSCRIBE_INTERVAL_MS = SIMHUB_LINK.requestIntervalMs

export interface TelemetryBridgeStartRequest {
  port: number
  simhubPort: number
  simhubHost: string
}

export const BUTTON_TEXT_LIMIT = 80
export const PROPERTY_QUERY_LIMIT = 120

export interface ButtonAction {
  button: number
  text: string
}

export type ProfileTable = Pick<LedProfilesConfiguration, 'fallback' | 'choices'>

export interface TelemetryInterest {
  running: string[] | null
  draft: string[]
  all: boolean
  inputs: boolean
  wiring: InputsConfiguration | null
  does: ButtonAction[]
  turns: string | null
  profiles: ProfileTable | null
  own: OwnField[]
  find: string
}

export interface FoundProperty {
  place: number
  name: string
  letter: string
  value: string
}

export interface FoundProperties {
  query: string
  total: number
  rows: FoundProperty[]
}

export interface PluginOwnAnswer {
  problems?: Record<string, string>
  found?: FoundProperties
}

export interface PluginInput {
  input?: string
  action?: number
  down?: boolean
  actions: number
  buttons: number
  position: number
  pressed: string[]
}

export interface PluginBoard {
  path: string
  baudRate: number
  board: string
  firmware?: string
  chipId?: string
  safeMode?: boolean
}

export interface PluginStatus {
  version: string
  acknowledged: number
  boards: PluginBoard[]
  released: string[]
  busy: string[]
  playing: boolean
  game: string
  car: string
  carName: string
  ownFields: boolean
}

export interface TelemetryBridgeStatus {
  running: boolean
  receiving: boolean
  relaying: boolean
  suspended: boolean
  port?: number
  simhubAddress?: string
  plugin?: PluginStatus
  error?: string
}

export interface TelemetrySnapshot {
  live: boolean
  available: Uint8Array
  numbers: Float64Array
  texts: (string | null)[]
}

export const TELEMETRY_SLOT_COUNT = TELEMETRY_FIELDS.length

const SLOT_OF_NAME = new Map(TELEMETRY_FIELDS.map((entry, slot) => [entry.name, slot]))
const SLOT_OF_WIRE_ID = new Map(TELEMETRY_FIELDS.map((entry, slot) => [entry.wireId, slot]))

export function slotOfName(name: string): number | undefined {
  return SLOT_OF_NAME.get(name)
}

export function slotOfWireId(wireId: string): number | undefined {
  return SLOT_OF_WIRE_ID.get(wireId)
}

export function wireIdsOf(names: Iterable<string>): string[] {
  const ids = new Set<string>()
  for (const name of names) {
    const entry = fieldOfName(sourceNameOf(name))
    if (entry) ids.add(entry.wireId)
  }
  return [...ids].sort()
}

export function slotType(slot: number): TelemetryValueType {
  return TELEMETRY_FIELDS[slot]?.type ?? 'float32'
}

export function idleBridgeStatus(): TelemetryBridgeStatus {
  return {
    running: false,
    receiving: false,
    relaying: false,
    suspended: false
  }
}

export function emptySnapshot(): TelemetrySnapshot {
  return {
    live: false,
    available: new Uint8Array(TELEMETRY_SLOT_COUNT),
    numbers: new Float64Array(TELEMETRY_SLOT_COUNT),
    texts: new Array<string | null>(TELEMETRY_SLOT_COUNT).fill(null)
  }
}

export function valueOfSlot(snapshot: TelemetrySnapshot, slot: number): TelemetryValue {
  const type = slotType(slot)
  if (!snapshot.available[slot]) return { available: false, type }
  const text = snapshot.texts[slot]
  if (type === 'text') {
    return { available: true, type, text: text ?? '' }
  }
  return {
    available: true,
    type,
    number: snapshot.numbers[slot],
    ...(text === null ? {} : { text })
  }
}
