import {
  MAXIMUM_MATRIX_SIDE,
  type HardwareDeviceConfiguration,
  type LedSpriteConfiguration
} from '@shared/configuration-schema'
import { SPRITE_DIGIT_BUDGET, clampRow, clampSide, spriteGeometry } from '@shared/led-sprite'
import { NumberInput } from '@/components/form/fields'
import { PropertyRow } from '@/components/form/PropertyRow'
import { t } from '@shared/ui-text'
import { drawnOf } from '../modules-document'
import { resizeSprite } from './sprite-document'

export function SpriteSize({
  output,
  at,
  device,
  sprite
}: {
  output: number
  at: number
  device: HardwareDeviceConfiguration
  sprite: LedSpriteConfiguration
}): React.JSX.Element {
  const { width, height } = spriteGeometry(sprite)
  const panel = drawnOf(device)
  const strip = device.type === 'rgb_strip'
  const fitted = width === panel.width && height === panel.height
  return (
    <PropertyRow
      label={strip ? t('modules.outputEditor.lamps') : t('modules.outputEditor.size')}
      hint={strip ? t('modules.hints.sprite.stripSize') : t('modules.hints.sprite.size')}
    >
      <div className="flex items-center gap-1">
        <NumberInput
          title={strip ? t('modules.outputEditor.lamps') : t('modules.outputEditor.columns')}
          value={width}
          min={1}
          max={strip ? SPRITE_DIGIT_BUDGET : MAXIMUM_MATRIX_SIDE}
          commitOnEnter
          onChange={(value) =>
            resizeSprite(output, at, strip ? clampRow(value) : clampSide(value), height)
          }
        />
        {strip ? null : (
          <NumberInput
            title={t('modules.outputEditor.rows')}
            value={height}
            min={1}
            max={MAXIMUM_MATRIX_SIDE}
            commitOnEnter
            onChange={(value) => resizeSprite(output, at, width, clampSide(value))}
          />
        )}
        <button
          type="button"
          disabled={fitted}
          title={strip
            ? t('modules.spriteEditor.matchesTheStripLamps', { lamps: panel.width })
            : t('modules.spriteEditor.matchesThePanelWidthBy', { width: panel.width, height: panel.height })}
          className="flex-none rounded border px-1.5 py-1 text-[10px] hover:bg-white/5 disabled:opacity-30"
          onClick={() => resizeSprite(output, at, panel.width, panel.height)}
        >
          {strip ? t('modules.spriteEditor.fitStrip') : t('modules.spriteEditor.fitPanel')}</button>
      </div>
    </PropertyRow>
  )
}
