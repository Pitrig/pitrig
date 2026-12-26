import type { LedEffect } from '@shared/configuration-schema'
import { t } from '@shared/ui-text'
import type { Scheme } from '../color-schemes'
import { drsAt, gearsAt, held, pulsed, turned } from '../demo-values'
import type { BasicLook } from '../flag-basics'
import type { FlagLook } from '../flag-looks'
import { FLAG_BINDINGS } from '../flag-signs'
import { flagName, flagNote } from '../flag-texts'
import { COVER, fade, layers, solid, when, whenOn } from '../layer-parts'
import { panelItem, type PanelItem } from '../library-item'
import type { LayerParts, PanelSize } from '../library-types'
import { LOW_FUEL_LAPS } from '../set-signs'
import { gearDigit, largestFace, limitColors, SMALL_DIGIT } from './panel-parts'
import { everySmallFlag, smallFlag, type SmallFlag, type SmallSign } from './small-flags'

const ABS = 'vehicle.aids.abs_active'
const TRACTION = 'vehicle.aids.traction_control_active'
const FUEL_LAPS = 'vehicle.fuel.laps_remaining'
const FLICKER: LedEffect = { blink_ms: 160, hold_ms: 160 }
const SHOWN_SECONDS = 1.6

const SIGNS: readonly SmallSign[] = [
  'dyellow', 'chequer', 'blackwhite', 'meatball', 'black', 'debris', 'safetycar', 'lastlap',
  'fullcourse', 'onetogreen', 'furled', 'disqualified'
]
const FLAGS: readonly SmallFlag[] = ['green', 'yellow', 'blue', 'white', 'red', ...SIGNS]

function smallGear(scheme: Scheme, panel: PanelSize): LayerParts {
  const cut = panel.width >= 4 && panel.height === 5 ? SMALL_DIGIT : undefined
  const face = largestFace(panel) ?? cut
  return face ? layers(gearDigit(scheme.ink, face, limitColors(scheme))) : layers()
}

function wholePanel(...item: Parameters<typeof panelItem>): PanelItem {
  const [id, group, build, demo] = item
  return {
    ...panelItem(id, group, build, demo, { anySize: true }),
    note: t('modules.library.smallPanel.note')
  }
}

function flagItem(flag: SmallSign, look: BasicLook, looks: readonly FlagLook[]): PanelItem {
  return {
    id: `small-${flag}-${look}`,
    group: 'flags',
    name: flagName(flag),
    note: flagNote('panel', flag, look),
    build: (_scheme, panel) => smallFlag(flag, look, panel),
    demo: held({ [FLAG_BINDINGS[flag]]: 1 }),
    flag,
    looks,
    anySize: true
  }
}

const EVERY_FLAG: PanelItem = {
  id: 'small-flags',
  group: 'flags',
  name: t('modules.library.smallPanel.everyFlag'),
  note: t('modules.library.smallPanel.note'),
  build: (_scheme, panel) => everySmallFlag(panel),
  demo: (seconds) => ({ [FLAG_BINDINGS[turned(FLAGS, SHOWN_SECONDS, seconds)]]: 1 }),
  flag: 'green',
  anySize: true
}

export const SMALL_ITEMS: readonly PanelItem[] = [
  panelItem('gear', 'gear', smallGear, gearsAt, { anySize: true }),
  EVERY_FLAG,
  ...SIGNS.flatMap((flag) =>
    flag === 'debris'
      ? [flagItem(flag, 'steady', ['classic', 'steady'])]
      : [flagItem(flag, 'classic', ['classic']), flagItem(flag, 'steady', ['steady'])]
  ),
  wholePanel(
    'abs',
    'aids',
    ({ hot }) => layers(solid('ABS', hot, FLICKER, COVER, whenOn(ABS))),
    pulsed(ABS, 2.4, 0.7)
  ),
  wholePanel(
    'tc',
    'aids',
    ({ grip }) => layers(solid('Traction', grip, FLICKER, COVER, whenOn(TRACTION))),
    pulsed(TRACTION, 2.4, 0.7)
  ),
  wholePanel(
    'drs',
    'aids',
    ({ go }) =>
      layers(
        solid('DRS available', fade(go, 0.3), whenOn('vehicle.drs.available')),
        solid('DRS open', go, whenOn('vehicle.drs.active'))
      ),
    (seconds) => drsAt(seconds, 0.45, 0.92)
  ),
  wholePanel(
    'limiter',
    'pit',
    ({ info }) => layers(solid('Pit limiter', info, whenOn('vehicle.pit_limiter'))),
    held({ 'vehicle.pit_limiter': 1 })
  ),
  wholePanel(
    'pitNow',
    'pit',
    ({ near }) =>
      layers(solid('Pit now', near, { blink_ms: 400 }, COVER, whenOn('vehicle.fuel.pit_now'))),
    held({ 'vehicle.fuel.pit_now': 1 })
  ),
  wholePanel(
    'lowFuel',
    'pit',
    ({ hot }) =>
      layers(solid('Low fuel', hot, { blink_ms: 1600 }, when(FUEL_LAPS, 'below', LOW_FUEL_LAPS))),
    held({ [FUEL_LAPS]: 1.4 })
  )
]
