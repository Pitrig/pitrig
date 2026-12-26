import { Eraser, Layers, Monitor, PaintBucket } from 'lucide-react'

import {
  MAXIMUM_LED_EFFECTS,
  WIDGET_ID_CAPACITY,
  type HardwareDeviceConfiguration,
  type LedSpriteConfiguration
} from '@shared/configuration-schema'
import { TRANSPARENT_INK, spriteGeometry } from '@shared/led-sprite'
import { Select } from '@/components/ui/select'
import { t } from '@shared/ui-text'
import { trimToBytes } from '@shared/value-format'
import { mutateEffects } from '../modules-document'
import { playingSprite, useModulesStore } from '../modules-store'
import { fillFrame } from './sprite-document'

const SPEEDS: readonly number[] = [60, 90, 120, 180, 250, 400, 700, 1000]

export function SpriteTools({
  output,
  at,
  device,
  sprite,
  frame,
  speed,
  onion,
  onSpeed,
  onOnion
}: {
  output: number
  at: number
  device: HardwareDeviceConfiguration
  sprite: LedSpriteConfiguration
  frame: number
  speed: number
  onion: boolean
  onSpeed: (speed: number) => void
  onOnion: (onion: boolean) => void
}): React.JSX.Element {
  const ink = useModulesStore((state) => state.ink)
  const setPreviewSpeed = useModulesStore((state) => state.setPreviewSpeed)
  const preview = useModulesStore((state) => state.preview)
  const toggleSpritePreview = useModulesStore((state) => state.toggleSpritePreview)
  const selectEffect = useModulesStore((state) => state.selectEffect)
  const setDeviceView = useModulesStore((state) => state.setDeviceView)
  const strip = device.type === 'rgb_strip'
  const mirrored = preview.some(playingSprite(output, sprite.id ?? ''))
  const layers = device.effects ?? []
  const drawn = layers.some((effect) => effect.sprite === sprite.id)

  const addLayer = (): void => {
    if (layers.length >= MAXIMUM_LED_EFFECTS) return
    mutateEffects(output, (effects) => {
      effects.push({
        type: 'sprite',
        id: trimToBytes(sprite.id, WIDGET_ID_CAPACITY - 1),
        sprite: sprite.id,
        ...(spriteGeometry(sprite).frames > 1 ? { sprite_loop: true, speed_ms: speed } : {})
      })
    })
    selectEffect(layers.length)
    setDeviceView('layers')
  }

  return (
    <div className="flex flex-wrap items-center gap-1">
      <button
        type="button"
        className="flex items-center gap-1 rounded border px-1.5 py-1 text-[10px] hover:bg-white/5"
        title={t('modules.spriteEditor.paintsEveryPixelOfThis')}
        onClick={() => fillFrame(output, at, frame, ink)}
      >
        <PaintBucket className="size-3" /> {t('modules.spriteEditor.fillFrame')}
      </button>
      <button
        type="button"
        className="flex items-center gap-1 rounded border px-1.5 py-1 text-[10px] hover:bg-white/5"
        title={t('modules.spriteEditor.clearsThisFrameLeavingThe')}
        onClick={() => fillFrame(output, at, frame, TRANSPARENT_INK)}
      >
        <Eraser className="size-3" /> {t('modules.spriteEditor.clearFrame')}
      </button>
      {strip ? null : (
        <label className="flex items-center gap-1 rounded border px-1.5 py-1 text-[10px]">
          <input
            type="checkbox"
            className="size-3"
            checked={onion}
            onChange={(event) => onOnion(event.target.checked)}
          />
          {t('modules.spriteEditor.ghostPreviousFrame')}</label>
      )}
      <label className="flex items-center gap-1 rounded border px-1.5 py-1 text-[10px]">
        {t('modules.effectEditor.frameHolds')}<Select
          className="h-5 border-0 px-1 text-[10px]"
          value={speed}
          options={SPEEDS.map((value) => ({ value, label: t('modules.spriteEditor.valueMs', { value: value }) }))}
          onChange={(next) => {
            onSpeed(next)
            setPreviewSpeed(next)
          }}
        />
      </label>
      <button
        type="button"
        disabled={layers.length >= MAXIMUM_LED_EFFECTS}
        title={
          drawn
            ? t('modules.spriteEditor.addsAnotherLayerDrawingThis')
            : t('modules.spriteEditor.addsALayerThatDraws')
        }
        className="flex items-center gap-1 rounded border px-1.5 py-1 text-[10px] hover:bg-white/5 disabled:opacity-30"
        onClick={addLayer}
      >
        <Layers className="size-3" /> {drawn ? t('modules.spriteEditor.addAnotherLayer') : t('modules.spriteEditor.addALayer')}
      </button>
      <button
        type="button"
        aria-pressed={mirrored}
        title={t('modules.hints.sprite.mirror')}
        className={`flex items-center gap-1 rounded border px-1.5 py-1 text-[10px] hover:bg-white/5 ${
          mirrored ? 'border-sky-500/60! bg-sky-500/10 text-sky-300' : ''
        }`}
        onClick={() => toggleSpritePreview(output, sprite.id, speed)}
      >
        <Monitor className="size-3" /> {mirrored
          ? (strip ? t('modules.spriteEditor.showingOnStrip') : t('modules.spriteEditor.showingOnPanel'))
          : (strip ? t('modules.spriteEditor.showOnStrip') : t('modules.spriteEditor.showOnPanel'))}
      </button>
    </div>
  )
}
