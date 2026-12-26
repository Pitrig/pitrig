import type { LedFont } from '@shared/configuration-schema'
import { t } from '@shared/ui-text'
import type { Scheme } from '../color-schemes'
import { gearsAt } from '../demo-values'
import type { PanelItem } from '../library-item'
import type { LayerParts, PanelSize } from '../library-types'
import { gearDigit, LARGE_DIGIT, SMALL_DIGIT } from '../panel/panel-parts'
import { barLayers } from './bar-layers'
import { settledBar } from './bar-steps'
import { BAR_PRESETS, type RevBar } from './rev-bar'

export function hasRoomForGear(
  { area, order }: RevBar,
  { width, height }: PanelSize
): boolean {
  return order !== 'own' && area !== 'all' && width >= 8 && height >= 10
}

export function gearFace(bar: RevBar, panel: PanelSize): LedFont {
  return hasRoomForGear(bar, panel) ? LARGE_DIGIT : SMALL_DIGIT
}

export function barWithGear(bar: RevBar, scheme: Scheme, panel: PanelSize): LayerParts {
  const { effects, sprites } = barLayers(bar, scheme, panel)
  if (!bar.gear) return { effects, sprites }
  return { effects: [...effects, gearDigit(scheme.ink, gearFace(bar, panel))], sprites }
}

export const BAR_ITEMS: readonly PanelItem[] = BAR_PRESETS.map(({ id, bar }) => ({
  id: `bar-${id}`,
  group: 'revs',
  name: t(`modules.library.bars.${id}.name`),
  note: t(`modules.library.bars.${id}.note`),
  build: (scheme, panel) => barWithGear(settledBar(bar, panel), scheme, panel),
  demo: gearsAt,
  anySize: true
}))
