import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Images, Copy, Pause, Play, Plus } from 'lucide-react'

import {
  MAXIMUM_LED_SPRITES,
  type HardwareDeviceConfiguration,
  type LedSpriteConfiguration
} from '@shared/configuration-schema'
import { paletteOf, spriteDigits, spriteGeometry } from '@shared/led-sprite'
import { Group } from '@/components/form/Group'
import { Hint } from '@/components/form/fields'
import { RemoveButton } from '@/components/form/edit-buttons'
import { t } from '@shared/ui-text'
import { chequerSprite, diagonalSprite, discSprite } from './matrix-art'
import { isSmall } from '../library/place/panel-place'
import { useScheme } from '../library/use-scheme'
import { IconWindow } from '../library/window/IconWindow'
import { drawnOf } from '../modules-document'
import { playingSprite, useModulesStore } from '../modules-store'
import {
  addBlankSprite,
  addSprite,
  canAddSprite,
  duplicateSprite,
  NEW_SPRITE_PALETTE,
  removeSprite,
  spriteNameFor,
  spritesOf
} from './sprite-document'

const PRESETS: ReadonlyArray<{
  id: string
  label: string
  title: string
  build: (id: string, width: number, height: number) => LedSpriteConfiguration
}> = [
  {
    id: 'sweep',
    label: t('modules.spriteList.sweep'),
    title: t('modules.spriteList.aDiagonalBandTravellingAcross'),
    build: (id, width, height) => diagonalSprite(id, width, height, '#ffffff')
  },
  {
    id: 'disc',
    label: t('modules.spriteList.disc'),
    title: t('modules.spriteList.aFilledCircleOnOne'),
    build: (id, width, height) => discSprite(id, width, height, '#ff6d00')
  },
  {
    id: 'chequer',
    label: t('modules.spriteList.chequer'),
    title: t('modules.spriteList.aRipplingChequerboardTheArtwork'),
    build: (id, width, height) => chequerSprite(id, width, height)
  }
]

export function SpriteList({
  output,
  device
}: {
  output: number
  device: HardwareDeviceConfiguration
}): React.JSX.Element {
  const sprites = spritesOf(device)
  const used = new Set((device.effects ?? []).map((effect) => effect.sprite))
  const selected = useModulesStore((state) => state.sprite)
  const selectSprite = useModulesStore((state) => state.selectSprite)
  const preview = useModulesStore((state) => state.preview)
  const toggleSpritePreview = useModulesStore((state) => state.toggleSpritePreview)
  const clearPreview = useModulesStore((state) => state.clearPreview)
  const panel = drawnOf(device)
  const room = canAddSprite(device)
  const scheme = useScheme(device)
  const [choosing, setChoosing] = useState(false)
  const [refused, setRefused] = useState(false)
  const selectedRow = useRef<HTMLDivElement>(null)

  useEffect(() => {
    selectedRow.current?.scrollIntoView({ block: 'nearest' })
  }, [selected])

  const create = (built: number, inks: number): void => {
    if (built >= 0) selectSprite(built, inks)
  }
  const choose = (open: boolean): void => {
    setChoosing(open)
    setRefused(false)
  }

  return (
    <Group
      id="LedMatrixPictures"
      title={t('modules.modulesPage.pictures')}
      icon={Images}
      hint={t('modules.hints.sprite.pictures')}
      summary={t('modules.spriteList.lengthOfMaximumLedSprites', { length: sprites.length, mAXIMUM_LED_SPRITES: MAXIMUM_LED_SPRITES })}
      defaultOpen
    >
      <div className="flex flex-wrap items-center gap-1 pb-1">
        <button
          type="button"
          disabled={!room}
          title={room ? t('modules.spriteList.drawsANewPictureAt') : t('modules.spriteList.aPanelCarriesMaximumLed', { mAXIMUM_LED_SPRITES: MAXIMUM_LED_SPRITES })}
          className="flex items-center gap-1 rounded border px-2 py-1 text-xs hover:bg-white/5 disabled:opacity-30"
          onClick={() =>
            create(
              addBlankSprite(output, device, panel.width, panel.height),
              NEW_SPRITE_PALETTE.length
            )
          }
        >
          <Plus className="size-3.5" /> {t('modules.spriteList.newPicture')}
        </button>
        <span className="text-[10px] text-muted-foreground">{t('modules.spriteList.orStartFrom')}</span>
        {PRESETS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            disabled={!room}
            title={preset.title}
            className="rounded border px-1.5 py-1 text-[10px] hover:bg-white/5 disabled:opacity-30"
            onClick={() => {
              const art = preset.build(
                spriteNameFor(device, preset.id),
                panel.width,
                panel.height
              )
              create(addSprite(output, device, art), paletteOf(art).length)
            }}
          >
            {preset.label}
          </button>
        ))}
        {isSmall(panel) ? null : (
          <button
            type="button"
            disabled={!room}
            className="rounded border px-1.5 py-1 text-[10px] hover:bg-white/5 disabled:opacity-30"
            onClick={() => choose(true)}
          >
            {t('modules.library.icons.open')}
          </button>
        )}
      </div>
      {choosing
        ? createPortal(
            <IconWindow
              scheme={scheme}
              panel={panel}
              warning={refused ? t('modules.library.window.tooLarge') : undefined}
              onClose={() => choose(false)}
              onChoose={(art) => {
                const id = spriteNameFor(device, art.id)
                const built = addSprite(output, device, { ...art, id })
                create(built, paletteOf(art).length)
                if (built >= 0) choose(false)
                else setRefused(true)
              }}
            />,
            document.body
          )
        : null}
      {sprites.length === 0 ? (
        <Hint>
          {t('modules.spriteList.noneYetDrawOneOr')}</Hint>
      ) : (
        <div className="max-h-80 space-y-1 overflow-y-auto">
          {sprites.map((sprite, at) => {
            const { width, height, frames } = spriteGeometry(sprite)
            const playing = preview.some(playingSprite(output, sprite.id ?? ''))
            return (
              <div
                key={at}
                ref={at === selected ? selectedRow : undefined}
                className={`flex items-center gap-1 rounded px-1 py-0.5 text-xs ${
                  at === selected ? 'bg-sky-500/15' : 'hover:bg-white/5'
                }`}
              >
                <button
                  type="button"
                  className="min-w-0 flex-1 truncate text-left"
                  onClick={() => selectSprite(at, paletteOf(sprite).length)}
                >
                  {sprite.id}
                  <span className="ml-2 text-[10px] text-muted-foreground">
                    {t('modules.spriteList.sizeFramesDigits', { width, height, count: frames, digits: spriteDigits(sprite) })}
                  </span>
                </button>
                {used.has(sprite.id) ? (
                  <span className="flex-none text-[10px] text-sky-300/80">{t('modules.spriteList.inUse')}</span>
                ) : null}
                <button
                  type="button"
                  aria-pressed={playing}
                  aria-label={playing ? t('modules.spriteList.stopShowingId', { id: sprite.id }) : t('modules.spriteList.showIdOnItsOwn', { id: sprite.id })}
                  title={t('modules.spriteList.playsThisPictureInThe')}
                  className={`flex size-7 items-center justify-center rounded ${playing ? 'bg-sky-500/25 text-sky-300' : 'text-muted-foreground hover:bg-white/5'}`}
                  onClick={() => toggleSpritePreview(output, sprite.id, 120)}
                >
                  {playing ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
                </button>
                <button
                  type="button"
                  aria-label={t('modules.spriteList.duplicateId', { id: sprite.id })}
                  disabled={!room}
                  className="flex size-7 items-center justify-center rounded text-muted-foreground hover:bg-white/5 disabled:opacity-30"
                  onClick={() =>
                    create(duplicateSprite(output, device, at), paletteOf(sprite).length)
                  }
                >
                  <Copy className="size-3.5" />
                </button>
                <RemoveButton
                  label={t('modules.spriteList.removePictureId', { id: sprite.id })}
                  disabled={used.has(sprite.id)}
                  onClick={() => {
                    removeSprite(output, at)
                    clearPreview(output)
                    selectSprite(at === selected ? -1 : selected > at ? selected - 1 : selected)
                  }}
                />
              </div>
            )
          })}
        </div>
      )}
    </Group>
  )
}
