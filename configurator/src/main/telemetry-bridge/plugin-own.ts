import type { OwnField } from '@shared/configuration-schema'
import {
  PLUGIN_FOUND_MARKER,
  PLUGIN_OWN_MARKER,
  type FoundProperty,
  type PluginOwnAnswer
} from '@shared/telemetry-bridge'

const REQUEST_BYTES = process.platform === 'darwin' ? 9_000 : 60_000
const OWN_LINE = 'own='

export function ownFieldLines(fields: readonly OwnField[]): string[] {
  return fields.map(({ id, source, expression, rate }) =>
    `${OWN_LINE}${JSON.stringify({ id, source, expression, rate })}`
  )
}

export function withOwnFieldLines(lines: readonly string[], own: readonly string[]): string[] {
  const request = [...lines, OWN_LINE]
  let bytes = Buffer.byteLength(request.join('\n'))
  for (const line of own) {
    bytes += Buffer.byteLength(line) + 1
    if (bytes >= REQUEST_BYTES) break
    request.push(line)
  }
  return request
}

export function pluginOwnAnswer(payload: Buffer): PluginOwnAnswer | undefined {
  if (!startsWith(payload, PLUGIN_OWN_MARKER) && !startsWith(payload, PLUGIN_FOUND_MARKER)) {
    return undefined
  }
  const [marker, ...lines] = payload.toString('utf8').split('\n')
  const pairs = lines.flatMap(pairOf)
  if (marker === PLUGIN_OWN_MARKER) return { problems: Object.fromEntries(pairs) }
  const values = new Map(pairs)
  return {
    found: {
      query: values.get('query') ?? '',
      total: numberOf(values.get('total')),
      rows: pairs.flatMap(([key, value]) => (key === 'row' ? foundRow(value) : []))
    }
  }
}

function startsWith(payload: Buffer, marker: string): boolean {
  return payload.toString('latin1', 0, marker.length) === marker
}

function pairOf(line: string): [string, string][] {
  const separator = line.indexOf('=')
  return separator > 0 ? [[line.slice(0, separator), line.slice(separator + 1)]] : []
}

function foundRow(text: string): FoundProperty[] {
  const [place, name, letter = '', ...value] = text.split('\t')
  return name ? [{ place: numberOf(place), name, letter, value: value.join(' ') }] : []
}

function numberOf(text: string | undefined): number {
  const number = Number.parseInt(text ?? '', 10)
  return Number.isInteger(number) && number >= 0 ? number : 0
}
