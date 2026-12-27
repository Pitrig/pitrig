import type { HardwareDeviceConfiguration, LedEffect } from '@shared/configuration-schema'
import type { DeviceConfiguration } from '@shared/device'
import { fieldOfName } from '@shared/telemetry-fields'
import { applyEffectType } from '../effects/effect-type'
import { without } from '../library/layer-parts'
import type { PreviewTarget } from '../modules-store'
import { wiringTestLayers } from '../outputs/wiring-pattern'

type ShownTarget = Exclude<PreviewTarget, { kind: 'wiring' }>

const DECIDING_WHEN = ['conditions', 'condition_match', 'hold_ms', 'fade_ms', 'group'] as const

export interface PlayedLayer {
  target: ShownTarget
  layer: LedEffect
}

function fillsAtOnce({ type, source, stops = [] }: LedEffect): boolean {
  return (
    type === 'gauge' &&
    stops.length === 0 &&
    fieldOfName(source?.binding)?.type === 'boolean'
  )
}

function previewLayerOf(
  device: HardwareDeviceConfiguration,
  target: ShownTarget
): LedEffect | undefined {
  if (target.kind === 'sprite') {
    return (device.sprites ?? []).some((sprite) => sprite.id === target.sprite)
      ? { type: 'sprite', sprite: target.sprite, sprite_loop: true, speed_ms: target.speedMs }
      : undefined
  }
  const layer = (device.effects ?? [])[target.effect]
  if (!layer) return undefined
  const solo: LedEffect = { ...without(layer, ...DECIDING_WHEN), gate: 'always' }
  if ((solo.color_rules ?? []).length === 0) delete solo.condition_source
  if (fillsAtOnce(solo)) applyEffectType(solo, 'solid', [])
  return solo
}

export function playedLayersOf(
  device: HardwareDeviceConfiguration,
  targets: readonly PreviewTarget[]
): PlayedLayer[] {
  return targets.flatMap((target) => {
    if (target.kind === 'wiring') {
      return wiringTestLayers(device, target.test, target.step).map((layer, effect) => ({
        target: { kind: 'layer' as const, output: target.output, effect },
        layer
      }))
    }
    const layer = previewLayerOf(device, target)
    return layer ? [{ target, layer }] : []
  })
}

export function previewConfiguration(
  draft: DeviceConfiguration,
  targets: readonly PreviewTarget[]
): DeviceConfiguration | undefined {
  const output = targets[0]?.output
  if (output === undefined) return undefined
  const devices = draft.hardware ?? []
  const device = devices[output]
  const played = device
    ? playedLayersOf(device, targets.filter((target) => target.output === output))
    : []
  if (played.length === 0) return undefined
  return {
    ...draft,
    hardware: devices.map((entry, index) =>
      index === output ? { ...entry, effects: played.map(({ layer }) => layer) } : entry
    )
  }
}
