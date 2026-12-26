import {
  MAXIMUM_CONTROL_BINDINGS,
  MAXIMUM_INPUT_BUTTONS,
  MAXIMUM_OWN_FIELDS,
  OWN_FIELD_EXPRESSION_CAPACITY,
  type OwnField
} from '@shared/configuration-schema'
import {
  BUTTON_TEXT_LIMIT,
  PROPERTY_QUERY_LIMIT,
  SIMULATION_PAYLOAD_LIMIT,
  type ButtonAction,
  type TelemetryBridgeStartRequest,
  type TelemetryInterest,
  type TelemetrySimulation
} from '../../shared/telemetry-bridge'

const MAXIMUM_WIRING_TEXT = 16_384
const MAXIMUM_OWN_FIELDS_SENT = MAXIMUM_OWN_FIELDS * 2 + 1

export function isTelemetryBridgeStartRequest(
  value: unknown
): value is TelemetryBridgeStartRequest {
  if (!value || typeof value !== 'object') return false
  const request = value as Partial<TelemetryBridgeStartRequest>
  if (typeof request.simhubHost !== 'string' || request.simhubHost.length > 255) return false
  return isLinkPort(request.port) && isLinkPort(request.simhubPort)
}

export function isTelemetrySimulation(value: unknown): value is TelemetrySimulation {
  if (!value || typeof value !== 'object') return false
  const simulation = value as Partial<TelemetrySimulation>
  return (
    typeof simulation.active === 'boolean' &&
    typeof simulation.payload === 'string' &&
    simulation.payload.length <= SIMULATION_PAYLOAD_LIMIT
  )
}

export function isTelemetryInterest(value: unknown): value is TelemetryInterest {
  if (!value || typeof value !== 'object') return false
  const interest = value as Partial<TelemetryInterest>
  return (
    typeof interest.all === 'boolean' &&
    typeof interest.inputs === 'boolean' &&
    (interest.running === null || isBindingList(interest.running)) &&
    isBindingList(interest.draft) &&
    isJsonObject(interest.wiring) &&
    isJsonObject(interest.profiles) &&
    isButtonActions(interest.does) &&
    (interest.turns === null || isButtonText(interest.turns)) &&
    isOwnFields(interest.own) &&
    isShortText(interest.find, PROPERTY_QUERY_LIMIT)
  )
}

function isShortText(value: unknown, limit: number): value is string {
  return typeof value === 'string' && value.length <= limit
}

function isOwnFields(value: unknown): value is OwnField[] {
  return (
    Array.isArray(value) &&
    value.length <= MAXIMUM_OWN_FIELDS_SENT &&
    value.every((field: Partial<OwnField> | null) => isShortText(field?.expression, OWN_FIELD_EXPRESSION_CAPACITY))
  )
}

function isButtonText(value: unknown): value is string {
  return isShortText(value, BUTTON_TEXT_LIMIT)
}

function isButtonActions(value: unknown): boolean {
  return (
    Array.isArray(value) &&
    value.length <= MAXIMUM_CONTROL_BINDINGS &&
    value.every((entry: Partial<ButtonAction> | null) => {
      const button = entry?.button
      return (
        typeof button === 'number' &&
        Number.isInteger(button) &&
        button >= 1 &&
        button <= MAXIMUM_INPUT_BUTTONS &&
        isButtonText(entry?.text)
      )
    })
  )
}

function isJsonObject(value: unknown): boolean {
  if (value === null) return true
  if (typeof value !== 'object' || Array.isArray(value)) return false
  try {
    return JSON.stringify(value).length <= MAXIMUM_WIRING_TEXT
  } catch {
    return false
  }
}

function isBindingList(value: unknown): value is string[] {
  return (
    Array.isArray(value) &&
    value.length <= 1_024 &&
    value.every((entry) => typeof entry === 'string' && entry.length <= 64)
  )
}

function isLinkPort(value: unknown): boolean {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1_024 && value <= 65_535
}
