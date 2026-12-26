import { panelFlag, stripFlag } from './flag-basics'
import { GEAR, pulse, sectorYellowsAt } from './demo-values'
import {
  looksFor,
  looksOf,
  SET_FLAGS,
  type FlagLook,
  type LampKind,
  type SetLook
} from './flag-looks'
import {
  blinkingBlackFrame,
  breathingDebris,
  breathingLastLap,
  breathingMeatball,
  breathingWarning,
  safetyCarBanner,
  stopSign,
  wavingChequer,
  wavingCloth
} from './flag-panel-art'
import { panelFlagLook } from './flag-panel-looks'
import { FLAG_BINDINGS, isPlain, type FlagId } from './flag-signs'
import { stripFlagLook } from './flag-strip-looks'
import { flagName, flagNote } from './flag-texts'
import type { LibraryItem, PanelItem, StripItem } from './library-item'
import type { Demo, LayerParts, PanelBuild, StripBuild } from './library-types'
import { withDrawnIcons } from './set-icons'

const SHOWN_SECONDS = 5
const GREEN_SHARE = 0.1
const STILL_LOOKS: readonly FlagLook[] = ['classic', 'steady']
export const CARD_FLAGS: readonly FlagId[] = SET_FLAGS.flatMap((flag): FlagId[] =>
  flag === 'blue' ? [flag, 'bluestripe'] : [flag]
)

function isFlagLook(look: SetLook): look is FlagLook {
  return look !== 'stripe' && look !== 'sign'
}

function cardLooks(kind: LampKind, flag: FlagId): readonly SetLook[] {
  if (flag === 'bluestripe') return STILL_LOOKS
  const looks = looksOf(kind, flag).filter((look) => look !== 'stripe')
  return kind === 'panel' && flag === 'debris' ? [...looks, 'pulse'] : looks
}

function flagDemo(flag: FlagId): Demo {
  if (flag === 'sectors') return sectorYellowsAt
  const binding = FLAG_BINDINGS[flag]
  return (seconds) => ({
    [binding]: flag === 'green' ? pulse(seconds, SHOWN_SECONDS, GREEN_SHARE) : 1,
    [GEAR]: 4
  })
}

function drawnPanelFlag(flag: FlagId, look: SetLook): LayerParts | undefined {
  if (look === 'sign') return stopSign()
  if (look === 'wave') {
    if (flag === 'chequer') return wavingChequer()
    return flag !== 'sectors' && isPlain(flag) ? wavingCloth(flag) : undefined
  }
  if (look === 'pulse') {
    if (flag === 'blackwhite') return breathingWarning()
    if (flag === 'meatball') return breathingMeatball()
    if (flag === 'debris') return breathingDebris()
    return flag === 'lastlap' ? breathingLastLap() : undefined
  }
  if (look === 'halves' && flag === 'safetycar') return safetyCarBanner()
  if (look === 'classic' && flag === 'black') return blinkingBlackFrame()
  const basic = look === 'classic' || look === 'steady'
  return basic && flag !== 'sectors' ? panelFlag(flag, look) : undefined
}

function panelFlagBuild(flag: FlagId, look: SetLook): PanelBuild {
  return (scheme, panel) =>
    drawnPanelFlag(flag, look) ??
    withDrawnIcons(
      panelFlagLook(flag === 'bluestripe' ? 'blue' : flag, look, false, panel),
      scheme
    )
}

function stripFlagBuild(flag: FlagId, look: SetLook): StripBuild {
  return (_scheme, lamps) =>
    flag === 'bluestripe'
      ? stripFlag(flag, look === 'classic' ? look : 'steady', lamps)
      : stripFlagLook(flag, look, lamps, 0)
}

function flagItems<Build>(
  kind: LampKind,
  buildOf: (flag: FlagId, look: SetLook) => Build
): LibraryItem<Build>[] {
  const order: readonly SetLook[] = [...looksFor(kind), 'sign']
  return order.flatMap((look) =>
    CARD_FLAGS.filter((flag) => cardLooks(kind, flag).includes(look)).map((flag) => ({
      id: `${flag}-${look}`,
      group: 'flags',
      name: flagName(flag),
      note: flagNote(kind, flag, look),
      build: buildOf(flag, look),
      demo: flagDemo(flag),
      flag,
      looks: flag === 'debris' && look === 'steady' ? STILL_LOOKS : isFlagLook(look) ? [look] : [],
      anySize: kind === 'panel' && flag === 'sectors'
    }))
  )
}

export const PANEL_FLAG_ITEMS: readonly PanelItem[] = flagItems('panel', panelFlagBuild)
export const STRIP_FLAG_ITEMS: readonly StripItem[] = flagItems('strip', stripFlagBuild)
