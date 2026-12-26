import type { LedEffect } from '@shared/configuration-schema'
import { t } from '@shared/ui-text'
import { blinkingSides } from '../cars-alongside'
import type { Scheme } from '../color-schemes'
import { COMMON_FLAGS, FLAG_STACK, type SetFlag } from '../flag-looks'
import { panelFlagLook } from '../flag-panel-looks'
import { layers, solid, when } from '../layer-parts'
import type { NamedId } from '../library-item'
import { BASIC_PANEL, type LayerParts, type PanelBuild, type PanelSize } from '../library-types'
import { joinedApart } from '../merge-pictures'
import { PANEL_ITEMS } from '../panel/panel-items'
import { area, box, gearDigit, limitColors, SMALL_DIGIT } from '../panel/panel-parts'
import { isBasic, isDoubled, placedOnPanel, WHOLE_PANEL } from '../place/panel-place'
import { gearFace } from '../rev-bar/bar-items'
import { barLayers } from '../rev-bar/bar-layers'
import { boostSign, signLayer, type SetSign } from '../set-signs'
import type { SceneId } from './scenes'
import { FLAGS_PART, type LampSet, type SetContext, type SetPart } from './set-types'

type PanelItemId = NamedId<'modules.library.panel'>
type More = Pick<SetPart, 'off' | 'base' | 'ownBar'>

const TILES: PanelSize = { width: 16, height: 16 }
const RACE_FLAGS: readonly SetFlag[] = [
  'blue', 'yellow', 'dyellow', 'safetycar', 'chequer', 'red'
]

function ready(id: PanelItemId): PanelBuild {
  const item = PANEL_ITEMS.find((entry) => entry.id === id && entry.group !== 'flags')
  return item ? item.build : () => layers()
}

function grown(parts: LayerParts, panel: PanelSize): LayerParts {
  return isBasic(panel) || !isDoubled(panel)
    ? parts
    : placedOnPanel(parts, panel, { ...WHOLE_PANEL, scale: 2 })
}

function part(
  id: string,
  name: string,
  scenes: readonly SceneId[],
  build: (scheme: Scheme, context: SetContext) => LayerParts,
  more: More = {}
): SetPart {
  return {
    id,
    name,
    scenes,
    build: (scheme, context) => grown(build(scheme, context), context.panel),
    ...more
  }
}

function nativePart(
  id: string,
  name: string,
  build: (scheme: Scheme, context: SetContext) => LayerParts,
  more: More = {}
): SetPart {
  return { id, name, scenes: ['gear'], build, base: true, ...more }
}

function basic(id: PanelItemId): (scheme: Scheme) => LayerParts {
  return (scheme) => ready(id)(scheme, BASIC_PANEL)
}

function smallGearIn({ bar, panel }: SetContext): Partial<LedEffect> {
  const font = gearFace(bar, panel)
  return { font, ...(isBasic(panel) && font === SMALL_DIGIT ? box(2, 1, 5, 6) : {}) }
}

function setGear(scheme: Scheme, context: SetContext): LayerParts {
  const place = context.has('revs') ? smallGearIn(context) : {}
  return layers(gearDigit(scheme.ink, 'regular_6x8', { ...place, ...limitColors(scheme) }))
}

const GEAR_NAME = t('modules.library.panel.gear.name')
const BAR_NAME = t('modules.library.sets.parts.revBar')

const gear = nativePart('gear', GEAR_NAME, setGear)

function revBar(more: More = {}): SetPart {
  return nativePart(
    'revs',
    BAR_NAME,
    (scheme, { bar, has, panel }) => barLayers({ ...bar, gear: has('gear') }, scheme, panel),
    { ownBar: true, ...more }
  )
}

const corners = part(
  'aids',
  t('modules.library.panel.corners.name'),
  ['brake', 'traction'],
  (scheme) => ({ effects: basic('corners')(scheme).effects.slice(1) })
)

const spotter = part(
  'spotter',
  t('modules.library.panel.spotter.name'),
  ['carOnLeft'],
  blinkingSides
)

function sign(id: SetSign, name: string, scene: SceneId, more: More = {}): SetPart {
  return part(id, name, [scene], (_scheme, { shared }) => signLayer(id, shared), more)
}

const lowFuel = sign('lowfuel', t('modules.library.panel.lowFuel.name'), 'fuel')
const pitNow = sign('pitnow', t('modules.library.panel.pitNow.name'), 'pitnow')
const overheat = sign('heat', t('modules.library.panel.overheat.name'), 'heat')
const penalty = sign('penalty', t('modules.library.panel.penalty.name'), 'penalty')
const limiter = sign('limiter', t('modules.library.panel.limiter.name'), 'limiter')

function pitBox(more: More = {}): SetPart {
  return sign('pitbox', t('modules.library.panel.pitBox.name'), 'box', more)
}

function idle(id: PanelItemId): SetPart {
  return part('idle', t('modules.library.sets.parts.idle'), ['idle'], basic(id))
}

function flags(first: readonly SetFlag[]): SetPart {
  return {
    id: FLAGS_PART,
    name: t('modules.library.groups.flags'),
    scenes: [],
    flags: first,
    build: (_scheme, { flag, look, shared, panel }) =>
      joinedApart(
        ...FLAG_STACK.filter(flag).map((id) => {
          const parts = panelFlagLook(id, look(id), shared, panel)
          return id === 'sectors' ? parts : grown(parts, panel)
        })
      )
  }
}

function tile(id: string, item: PanelItemId, x: number, y: number): SetPart {
  return {
    id,
    name: t(`modules.library.panel.${item}.name`),
    scenes: ['tiles'],
    base: true,
    build: (scheme) =>
      placedOnPanel(basic(item)(scheme), TILES, { ...WHOLE_PANEL, x, y })
  }
}

const gearInBarTile: SetPart = {
  id: 'tach',
  name: t('modules.library.sets.parts.gearInBar'),
  scenes: ['tiles'],
  base: true,
  ownBar: true,
  build: (scheme, { bar }) => {
    const { effects, sprites = [] } = barLayers({ ...bar, gear: true }, scheme, BASIC_PANEL)
    const digit = gearDigit(scheme.ink, SMALL_DIGIT, { ...box(2, 1, 5, 6), ...limitColors(scheme) })
    return placedOnPanel({ effects: [...effects, digit], sprites }, TILES, WHOLE_PANEL)
  }
}

const bottomRow = area((_x, y) => y === 7)

export const PANEL_SETS: readonly LampSet[] = [
  {
    id: 'all',
    kind: 'panel',
    name: t('modules.library.sets.all.name'),
    note: t('modules.library.sets.all.note'),
    parts: [
      gear,
      revBar(),
      corners,
      lowFuel,
      pitNow,
      overheat,
      penalty,
      limiter,
      pitBox({ off: true }),
      flags(COMMON_FLAGS.filter((flag) => flag !== 'debris' && flag !== 'fullcourse')),
      idle('plasma')
    ],
    tour: ['gear', 'brake', 'yellow', 'blue', 'limiter', 'fuel', 'chequer', 'idle']
  },
  {
    id: 'flagbox',
    kind: 'panel',
    name: t('modules.library.sets.flagbox.name'),
    note: t('modules.library.sets.flagbox.note'),
    parts: [flags(COMMON_FLAGS), spotter, idle('plasma')],
    tour: [
      'yellow', 'dyellow', 'blue', 'carOnLeft', 'sectors', 'safetycar', 'red', 'chequer', 'idle'
    ]
  },
  {
    id: 'endurance',
    kind: 'panel',
    name: t('modules.library.sets.endurance.name'),
    note: t('modules.library.sets.endurance.note'),
    parts: [
      part('wheels', t('modules.library.panel.wheels.name'), ['tyres'], basic('wheels'), {
        base: true
      }),
      lowFuel,
      pitNow,
      overheat,
      penalty,
      limiter,
      pitBox(),
      flags(RACE_FLAGS),
      idle('ripple')
    ],
    tour: ['tyres', 'yellow', 'fuel', 'limiter', 'box', 'safetycar', 'idle']
  },
  {
    id: 'formula',
    kind: 'panel',
    name: t('modules.library.sets.formula.name'),
    note: t('modules.library.sets.formula.note'),
    parts: [
      nativePart('gear', GEAR_NAME, (scheme, context) =>
        context.has('revs') ? setGear(scheme, context) : ready('gearFlash')(scheme, context.panel)
      ),
      revBar({ off: true }),
      part('drs', t('modules.library.panel.drs.name'), ['drs'], basic('drs')),
      part('boost', t('modules.library.panel.boost.name'), ['boost'], boostSign),
      limiter,
      flags(RACE_FLAGS),
      idle('purpleChequer')
    ],
    tour: ['gear', 'drs', 'boost', 'yellow', 'limiter', 'chequer', 'idle']
  },
  {
    id: 'rally',
    kind: 'panel',
    name: t('modules.library.sets.rally.name'),
    note: t('modules.library.sets.rally.note'),
    parts: [
      part('pedals', t('modules.library.panel.gearPedals.name'), ['pedals'], basic('gearPedals'), {
        base: true
      }),
      corners,
      part('handbrake', t('modules.library.strip.handbrake.name'), ['handbrake'], ({ near }) =>
        layers(solid('Handbrake', near, bottomRow, when('vehicle.handbrake', 'at_or_above', 10)))
      ),
      overheat,
      idle('fire')
    ],
    tour: ['pedals', 'brake', 'handbrake', 'heat', 'idle']
  },
  {
    id: 'tiles',
    kind: 'panel',
    name: t('modules.library.sets.tiles.name'),
    note: t('modules.library.sets.tiles.note'),
    wholePanel: TILES,
    parts: [
      gearInBarTile,
      tile('tyretemp', 'tyreTemp', 8, 0),
      tile('sectortimes', 'sectorTimes', 0, 8),
      tile('battery', 'battery', 8, 8)
    ],
    tour: ['tiles']
  }
]
