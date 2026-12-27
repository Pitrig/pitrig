import { isSetColor } from '@shared/color-alpha'
import type {
  HardwareDeviceConfiguration,
  LedEffect,
  RgbColor
} from '@shared/configuration-schema'
import { t } from '@shared/ui-text'
import { CheckboxField, ColorField, SelectField } from '@/components/form/fields'
import { labelOf, shared } from './mixed-values'

const BLACK: RgbColor = '#000000'
const REACHES = ['device', 'layer'] as const

type Reach = (typeof REACHES)[number]

function isOpaque({ background_color }: LedEffect): boolean {
  return isSetColor(background_color)
}

function reachOf({ background_everywhere }: LedEffect): Reach {
  return background_everywhere ? 'device' : 'layer'
}

function reachLabel(reach: Reach, matrix: boolean): string {
  if (reach === 'layer') return t('modules.effectGround.onlyThisLayersLamps')
  return matrix ? t('modules.effectGround.wholeMatrix') : t('modules.effectGround.wholeStrip')
}

function applyReach(effect: LedEffect, reach: Reach): void {
  if (reach === 'device') effect.background_everywhere = true
  else delete effect.background_everywhere
}

function applyTransparency(effect: LedEffect, transparent: boolean, reach: Reach): void {
  if (transparent) {
    delete effect.background_color
    delete effect.background_everywhere
  } else if (!isOpaque(effect)) {
    effect.background_color = BLACK
    applyReach(effect, reach)
  }
}

export function GroundFields({
  device,
  effects,
  update
}: {
  device: HardwareDeviceConfiguration
  effects: readonly LedEffect[]
  update: (mutation: (next: LedEffect) => void) => void
}): React.JSX.Element {
  const first = effects[0] ?? {}
  const matrix = device.type === 'rgb_matrix'
  const opaque = effects.every(isOpaque)
  const color = shared(effects, (effect) => effect.background_color)
  const reach = shared(effects, reachOf)
  const startingReach = matrix && effects.length === 1 ? 'device' : 'layer'

  return (
    <>
      <CheckboxField
        label={labelOf(
          t('modules.effectGround.transparentLayer'),
          shared(effects, isOpaque) === undefined
        )}
        hint={t('modules.hints.effect.transparent')}
        checked={!opaque}
        modified={opaque}
        onChange={(transparent) =>
          update((next) => applyTransparency(next, transparent, startingReach))
        }
      />
      {opaque ? (
        <>
          <ColorField
            label={labelOf(t('modules.effectColors.background'), color === undefined)}
            value={color ?? first.background_color ?? BLACK}
            onChange={(next) => update((effect) => { effect.background_color = next })}
          />
          <SelectField
            label={labelOf(t('modules.effectGround.backgroundFills'), reach === undefined)}
            hint={t('modules.hints.effect.reach')}
            value={reach ?? reachOf(first)}
            options={REACHES}
            labelOf={(option) => reachLabel(option, matrix)}
            onChange={(next) => update((effect) => applyReach(effect, next))}
          />
        </>
      ) : null}
    </>
  )
}
