import { useMemo, useState } from 'react'

import { Button } from '@/components/ui/button'
import {
  MAXIMUM_LED_EFFECTS,
  MAXIMUM_LED_SPRITES,
  type HardwareDeviceConfiguration
} from '@shared/configuration-schema'
import { t } from '@shared/ui-text'
import { namedGroup } from '../../../layers/group-commands'
import type { GroupChoice } from '../../../layers/group-names'
import { SCHEMES, type SchemeId } from '../../color-schemes'
import { refusedChange, type LayerRefusal } from '../../device-layers'
import { seenFromGroup } from '../../group-view'
import { useLibraryStore } from '../../library-store'
import type { PanelSize } from '../../library-types'
import { isSmall } from '../../place/panel-place'
import type { LampSize } from '../../play/lamp-player'
import { useLampStage } from '../../play/lamp-stage'
import { barChange, losesGear } from '../../rev-bar/bar-change'
import { barsOn, holdsSeveralBars } from '../../rev-bar/bar-groups'
import { barWithGear } from '../../rev-bar/bar-items'
import { stepsOf } from '../../rev-bar/bar-steps'
import type { SavedBar } from '../../rev-bar/saved-bar'
import { changeDevice, refusalText } from '../library-actions'
import { useBar } from '../use-bar'
import { BarPlayback } from './bar-playback'
import { BarCanvas } from './BarCanvas'
import { BarKnobs } from './BarKnobs'
import { BarLevel } from './BarLevel'
import type { BarPicture } from './BarTile'
import { OwnOrderTools } from './OwnOrderTools'
import { isUnderGear, useOwnOrder } from './use-own-order'

function warningOf(
  device: HardwareDeviceConfiguration,
  saved: SavedBar | undefined
): string | undefined {
  if (holdsSeveralBars(device)) return t('modules.library.revBar.several')
  if (saved && !saved.exact) return t('modules.library.revBar.changedByHand')
  const others = barsOn(device).flat().length > (saved?.layers.length ?? 0)
  return others ? t('modules.library.window.replacesSame') : undefined
}

export function BarPage({
  output,
  device,
  size,
  group,
  scheme,
  onRefused,
  onDone
}: {
  output: number
  device: HardwareDeviceConfiguration
  size: PanelSize
  group: GroupChoice
  scheme: SchemeId
  onRefused: (refusal: LayerRefusal) => void
  onDone: (title: string) => void
}): React.JSX.Element {
  const stage = useLampStage()
  const [playback] = useState(() => new BarPlayback(stage))
  const [numbers, setNumbers] = useState(true)
  const draftBar = useLibraryStore((state) => state.draftBar)
  const held = useMemo(() => seenFromGroup(device, group), [device, group])
  const deviceBar = useBar(output, held, size, scheme)
  const { bar, saved, keep } = deviceBar
  const own = useOwnOrder(deviceBar, size)
  const { forget } = own
  const colors = SCHEMES[scheme]
  const lampSize = useMemo((): LampSize => ({ ...size, strip: false }), [size])
  const picture = useMemo(
    (): BarPicture => ({ scheme, size: lampSize, story: playback.story }),
    [lampSize, playback, scheme]
  )
  const steps = useMemo(() => stepsOf(bar, size), [bar, size])
  const parts = useMemo(() => barWithGear(bar, colors, size), [bar, colors, size])
  const change = useMemo(
    () => barChange(held, bar, colors, size, saved),
    [bar, colors, held, saved, size]
  )
  const refusal = refusedChange(device, change)
  const drawing = bar.order === 'own'
  const warning = warningOf(held, saved)

  const save = (): void => {
    const named = namedGroup(group, t('modules.library.window.bar'))
    const refused = changeDevice(output, { ...change, group: named })
    if (refused) {
      onRefused(refused)
      return
    }
    draftBar(null)
    onDone(t('modules.library.revBar.saved'))
  }

  return (
    <div className="flex min-h-0 flex-1 gap-4 p-3">
      <div className="flex w-[21rem] flex-none flex-col gap-2 overflow-y-auto pr-1">
        <BarCanvas
          parts={parts}
          size={lampSize}
          story={playback.story}
          steps={steps}
          own={own}
          drawing={drawing}
          numbers={numbers}
          covered={(lamp) => isUnderGear(bar, size, lamp)}
        />
        <BarLevel playback={playback} />
        <div className="flex flex-wrap gap-x-4 gap-y-1">
          {isSmall(size) ? null : (
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={bar.gear}
                onChange={(event) => keep({ ...bar, gear: event.target.checked })}
              />
              {t('modules.library.revBar.gear')}
            </label>
          )}
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={numbers}
              onChange={(event) => setNumbers(event.target.checked)}
            />
            {t('modules.library.revBar.numbers')}
          </label>
        </div>
        {drawing ? (
          <OwnOrderTools own={own} steps={steps} />
        ) : (
          <p className="text-[11px] text-muted-foreground">
            {t('modules.library.ownOrder.takeOver')}
          </p>
        )}
        <p className="border-t pt-2 text-[11px] text-muted-foreground">
          {steps.length === 0
            ? t('modules.library.revBar.empty')
            : t('modules.library.revBar.cost', {
                count: steps.length,
                layers: parts.effects.length,
                mostLayers: MAXIMUM_LED_EFFECTS,
                pictures: (parts.sprites ?? []).length,
                mostPictures: MAXIMUM_LED_SPRITES
              })}
        </p>
        {warning ? <p className="text-[11px] text-amber-300">{warning}</p> : null}
        {losesGear(held, change) ? (
          <p className="text-[11px] text-amber-300">{t('modules.library.revBar.losesGear')}</p>
        ) : null}
        {refusal ? <p className="text-[11px] text-amber-300">{refusalText(refusal)}</p> : null}
        <div className="flex gap-2">
          <Button disabled={refusal !== undefined || steps.length === 0} onClick={save}>
            {saved ? t('modules.library.revBar.replace') : t('modules.library.revBar.add')}
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              forget()
              draftBar(null)
            }}
          >
            {t('modules.library.revBar.reset')}
          </Button>
        </div>
      </div>
      <div className="min-w-0 flex-1 overflow-y-auto pr-1">
        <BarKnobs bar={bar} picture={picture} onChange={keep} />
      </div>
    </div>
  )
}
