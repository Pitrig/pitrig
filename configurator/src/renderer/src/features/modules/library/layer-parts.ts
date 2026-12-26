import type {
  ColorStop,
  ConditionOperator,
  IndicatorSegment,
  LedAnimationKind,
  LedColorRule,
  LedEffect,
  LedEvent,
  LedPart,
  RgbColor
} from '@shared/configuration-schema'
import { blendColor } from '@shared/color-ramp'
import type { LampFlow, LayerParts } from './library-types'

export const BLACK: RgbColor = '#000000'
export const COVER: LedEffect = { background_color: BLACK }
export const IDLE: LedEffect = { gate: 'telemetry_idle' }
const LONGEST_ID = 15

export type LayerRule = [op: ConditionOperator, value: number, color: RgbColor, blinkMs?: number]

export function mix(from: RgbColor, to: RgbColor, level: number): RgbColor {
  return blendColor(from, to, level) ?? from
}

export function fade(color: RgbColor, level: number): RgbColor {
  return mix(BLACK, color, level)
}

export function when(binding: string, op: ConditionOperator, value: number): LedEffect {
  return { gate: 'conditions', condition_source: { binding }, conditions: [{ op, value }] }
}

export function whenOn(binding: string): LedEffect {
  return when(binding, 'equal', 1)
}

export function whenever(binding: string, event: LedEvent, holdMs: number): LedEffect {
  return {
    gate: 'conditions',
    condition_source: { binding },
    conditions: [{ event }],
    hold_ms: holdMs
  }
}

export function reads(binding: string, minimum: number, maximum: number): LedEffect {
  return { source: { binding }, minimum, maximum }
}

export function repaints(binding: string, ...rules: readonly LayerRule[]): LedEffect {
  return {
    condition_source: { binding },
    color_rules: rules.map(
      ([op, value, color, blinkMs]): LedColorRule => ({
        op,
        value,
        color,
        ...(blinkMs ? { blink_ms: blinkMs } : {})
      })
    )
  }
}

export function ramp(...stops: readonly [at: number, color: RgbColor][]): LedEffect {
  return { stops: stops.map(([at, color]): ColorStop => ({ at, color })) }
}

export function stepsOfColors(colors: readonly RgbColor[]): IndicatorSegment[] {
  return colors.map((color, index) => ({
    threshold: Number(((index + 1) / colors.length).toFixed(4)),
    color
  }))
}

export function run(from: number, count: number, reversed = false): LedPart {
  return { from, count, ...(reversed ? { reversed: true } : {}) }
}

export function line(...parts: LedPart[]): LedEffect {
  return { parts }
}

export function each(...parts: LedPart[]): LedEffect {
  return { parts, ...(parts.length > 1 ? { layout: 'each' } : {}) }
}

export const FLOWS: Readonly<Record<LampFlow, LedEffect>> = {
  in: { mirrored: true, inverted: true },
  out: { mirrored: true },
  one: {}
}

export function layerId(text: string): string {
  return text.slice(0, LONGEST_ID)
}

export function solid(id: string, color: RgbColor, ...more: LedEffect[]): LedEffect {
  return Object.assign({ type: 'solid', id: layerId(id), color } satisfies LedEffect, ...more)
}

export function gauge(id: string, color: RgbColor, ...more: LedEffect[]): LedEffect {
  return Object.assign({ type: 'gauge', id: layerId(id), color } satisfies LedEffect, ...more)
}

export function motion(
  id: string,
  animation: LedAnimationKind,
  color: RgbColor,
  speedMs: number,
  ...more: LedEffect[]
): LedEffect {
  const layer: LedEffect = { type: 'animation', id, animation, color, speed_ms: speedMs }
  return Object.assign(layer, ...more)
}

export function looped(sprite: string, speedMs: number, more: LedEffect = {}): LedEffect {
  return { type: 'sprite', sprite, sprite_loop: true, speed_ms: speedMs, ...more }
}

export function still(sprite: string, more: LedEffect = {}): LedEffect {
  return { type: 'sprite', sprite, ...more }
}

export function without(effect: LedEffect, ...keys: readonly (keyof LedEffect)[]): LedEffect {
  const kept = { ...effect }
  for (const key of keys) delete kept[key]
  return kept
}

export function layers(...effects: LedEffect[]): LayerParts {
  return { effects }
}

export function joined(...list: readonly LayerParts[]): LayerParts {
  return {
    effects: list.flatMap(({ effects }) => effects),
    sprites: list.flatMap(({ sprites = [] }) => sprites)
  }
}
