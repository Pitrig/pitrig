import { Button } from '@/components/ui/button'
import {
  MAXIMUM_LED_EFFECTS,
  MAXIMUM_LED_SPRITES,
  type HardwareDeviceConfiguration
} from '@shared/configuration-schema'
import { t } from '@shared/ui-text'

export interface Said {
  text: string
  warning?: boolean
  undo?: () => void
}

export function WindowFooter({
  device,
  said,
  onClose
}: {
  device: HardwareDeviceConfiguration
  said: Said | null
  onClose: () => void
}): React.JSX.Element {
  return (
    <footer className="flex flex-none items-center gap-3 border-t px-3 py-2">
      <div role="status" className="flex min-w-0 flex-1 items-center gap-2">
        {said ? (
          <>
            <span className={said.warning ? 'text-amber-300' : 'truncate text-emerald-300'}>
              {said.text}
            </span>
            {said.undo ? (
              <button
                type="button"
                className="flex-none rounded border px-1.5 py-0.5 hover:bg-white/5"
                onClick={said.undo}
              >
                {t('modules.lamps.undo')}
              </button>
            ) : null}
          </>
        ) : null}
      </div>
      <span className="flex-none text-muted-foreground">
        {t('modules.library.window.capacity', {
          layers: (device.effects ?? []).length,
          mostLayers: MAXIMUM_LED_EFFECTS,
          pictures: (device.sprites ?? []).length,
          mostPictures: MAXIMUM_LED_SPRITES
        })}
      </span>
      <Button className="flex-none" onClick={onClose}>
        {t('modules.library.window.done')}
      </Button>
    </footer>
  )
}
