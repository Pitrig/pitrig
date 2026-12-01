export type JsonObject = Record<string, unknown>

export type Conversion =
  | { kind: 'rename'; to: string; words?: true }
  | { kind: 'scale'; to: string; factor: number }
  | { kind: 'threshold'; to: string; at: number }
  | { kind: 'invert'; to: string }
  | { kind: 'retire' }

export const SOURCE_KEYS = ['source', 'condition_source', 'sprite_frame_source'] as const

export type SourceKey = (typeof SOURCE_KEYS)[number]

const COMPARING = new Set(['above', 'at_or_above', 'below', 'at_or_below', 'equal', 'not_equal'])
const ALWAYS = { op: 'not_equal', value: -1 }
const NEVER = { op: 'equal', value: -1 }

export function isObject(value: unknown): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function arrayOf(value: unknown): JsonObject[] {
  return Array.isArray(value) ? value.filter(isObject) : []
}

function holds(op: unknown, value: number, x: number): boolean {
  switch (op) {
    case 'above':
      return x > value
    case 'at_or_above':
      return x >= value
    case 'below':
      return x < value
    case 'at_or_below':
      return x <= value
    case 'equal':
      return x === value
    case 'not_equal':
      return x !== value
    case 'bit_set':
      return value >= 1 && value <= 32 && ((x >> (value - 1)) & 1) === 1
    default:
      return false
  }
}

function rewriteBoolean(rule: JsonObject, whenTrue: JsonObject, whenFalse: JsonObject): void {
  if (rule.op === 'unavailable') return
  const value = typeof rule.value === 'number' ? rule.value : 0
  const onTrue = holds(rule.op, value, 1)
  const onFalse = holds(rule.op, value, 0)
  Object.assign(rule, onTrue && onFalse ? ALWAYS : onTrue ? whenTrue : onFalse ? whenFalse : NEVER)
}

function mapNumbers(node: JsonObject, keys: readonly string[], map: (value: number) => number): void {
  for (const key of keys) {
    if (typeof node[key] === 'number') node[key] = map(node[key])
  }
}

function mapStops(stops: unknown, map: (value: number) => number): void {
  for (const stop of arrayOf(stops)) mapNumbers(stop, ['at'], map)
}

function rulesOf(node: JsonObject, key: SourceKey): JsonObject[] {
  if (key === 'condition_source') return [...arrayOf(node.conditions), ...arrayOf(node.color_rules)]
  if (key === 'source' && node.type === undefined) return arrayOf(node.conditions)
  return []
}

const RANGED_TYPES = new Set(['bar', 'arc', 'indicator', 'graph', 'steps', 'gauge', 'sprite'])
const DEFAULT_RANGE = { minimum: 0, maximum: 1 }

export function isRanged(node: JsonObject, key: SourceKey): boolean {
  return key === 'source' && (RANGED_TYPES.has(String(node.type)) || 'line_color' in node)
}

function withDefaultRange(node: JsonObject): void {
  for (const [key, value] of Object.entries(DEFAULT_RANGE)) {
    if (typeof node[key] !== 'number') node[key] = value
  }
}

export function convertOwned(node: JsonObject, key: SourceKey, conversion: Conversion): void {
  const rules = rulesOf(node, key)
  if (conversion.kind === 'scale') {
    const scale = (value: number): number => value * conversion.factor
    for (const rule of rules) if (COMPARING.has(String(rule.op))) mapNumbers(rule, ['value'], scale)
    if (key === 'condition_source') {
      mapStops(isObject(node.color_ramp) ? node.color_ramp.stops : undefined, scale)
      mapNumbers(node, ['hysteresis'], (value) => Math.abs(scale(value)))
      return
    }
    if (isRanged(node, key)) withDefaultRange(node)
    mapNumbers(node, ['minimum', 'maximum', 'origin'], scale)
    mapNumbers(node, ['change_step'], (value) => Math.abs(scale(value)))
    mapStops(node.stops, scale)
    return
  }
  if (conversion.kind === 'threshold') {
    const above = { op: 'at_or_above', value: conversion.at }
    const below = { op: 'below', value: conversion.at }
    const shift = (value: number): number => conversion.at - 1 + value
    for (const rule of rules) rewriteBoolean(rule, above, below)
    if (key === 'condition_source') {
      mapStops(isObject(node.color_ramp) ? node.color_ramp.stops : undefined, shift)
      return
    }
    if (isRanged(node, key)) withDefaultRange(node)
    mapNumbers(node, ['minimum', 'maximum'], shift)
    mapStops(node.stops, shift)
    return
  }
  if (conversion.kind === 'invert') {
    for (const rule of rules) rewriteBoolean(rule, { op: 'equal', value: 0 }, { op: 'equal', value: 1 })
  }
}

function alwaysHidden(node: JsonObject): boolean {
  return arrayOf(node.conditions).some((rule) => rule.op === 'unavailable' && rule.hidden === true)
}

export function retireSource(node: JsonObject, key: SourceKey, doomed: WeakSet<object>): void {
  if (key === 'sprite_frame_source') {
    delete node.sprite_frame_source
    return
  }
  if (key === 'condition_source') {
    if (node.gate === 'conditions' || alwaysHidden(node)) {
      doomed.add(node)
      return
    }
    for (const owned of ['condition_source', 'conditions', 'color_ramp', 'color_rules', 'hysteresis']) {
      delete node[owned]
    }
    return
  }
  doomed.add(node)
}
