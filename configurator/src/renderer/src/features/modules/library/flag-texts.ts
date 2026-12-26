import { t } from '@shared/ui-text'
import type { LampKind, SetLook } from './flag-looks'
import type { FlagId } from './flag-signs'

type OwnNotes = Readonly<Partial<Record<`${FlagId}-${SetLook}`, string>>>

const HALVES_IN_TURN = t('modules.library.flagNotes.halvesInTurn')
const HALVES_FADE = t('modules.library.flagNotes.halvesFade')
const TWO_HALVES = t('modules.library.flagNotes.twoHalves')
const COLORS_SWAP = t('modules.library.flagNotes.colorsSwap')

const OWN_NOTES: Readonly<Record<LampKind, OwnNotes>> = {
  panel: {
    'dyellow-classic': HALVES_IN_TURN,
    'dyellow-steady': TWO_HALVES,
    'dyellow-double': t('modules.library.flagNotes.halvesFlashTwice'),
    'dyellow-pulse': HALVES_FADE,
    'chequer-halves': t('modules.library.flagNotes.cellsSwap'),
    'blackwhite-halves': COLORS_SWAP,
    'debris-halves': t('modules.library.flagNotes.stripesSwap'),
    'safetycar-classic': t('modules.library.flagNotes.lettersBarBlinks'),
    'safetycar-steady': t('modules.library.flagNotes.lettersAndBar'),
    'safetycar-double': t('modules.library.flagNotes.lettersBarFlashesTwice'),
    'safetycar-pulse': t('modules.library.flagNotes.lettersBarBreathes'),
    'safetycar-halves': t('modules.library.flagNotes.lettersLampsInTurn'),
    'safetycar-curtain': t('modules.library.flagNotes.lettersBarCloses'),
    'safetycar-stripes': t('modules.library.flagNotes.lettersBarRuns')
  },
  strip: {
    'dyellow-classic': HALVES_IN_TURN,
    'dyellow-steady': TWO_HALVES,
    'dyellow-pulse': HALVES_FADE,
    'blackwhite-halves': COLORS_SWAP,
    'safetycar-classic': t('modules.library.flagNotes.roofLights'),
    'safetycar-pulse': t('modules.library.flagNotes.roofLightsSoft'),
    'lastlap-wave': t('modules.library.flagNotes.lightPasses')
  }
}

export function flagName(flag: FlagId): string {
  return t(`modules.library.flags.${flag}.name`)
}

export function lookName(kind: LampKind, look: SetLook): string {
  return kind === 'panel' || look === 'pole' || look === 'sign'
    ? t(`modules.library.panelLooks.${look}.name`)
    : t(`modules.library.stripLooks.${look}.name`)
}

export function lookNote(kind: LampKind, look: SetLook): string {
  return kind === 'panel' || look === 'pole' || look === 'sign'
    ? t(`modules.library.panelLooks.${look}.note`)
    : t(`modules.library.stripLooks.${look}.note`)
}

export function flagNote(kind: LampKind, flag: FlagId, look: SetLook): string {
  const motion = OWN_NOTES[kind][`${flag}-${look}`] ?? lookNote(kind, look)
  return `${motion} ${t(`modules.library.flags.${flag}.meaning`)}`
}
