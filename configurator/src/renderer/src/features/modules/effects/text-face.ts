import { LED_FONT_VALUES, LED_LETTERING_VALUES, type LedEffect } from '@shared/configuration-schema'
import { drawsCharacter, LED_FACES, type LedFontName } from '@shared/led-font'
import { fontOf } from '@shared/led-matrix-paint'
import { fieldOfName } from '@shared/telemetry-fields'
import { t } from '@shared/ui-text'

type DigitFace = NonNullable<LedEffect['font']>
type LetterFace = Exclude<NonNullable<LedEffect['lettering']>, 'digits'>

const LETTER_FACES = LED_LETTERING_VALUES.filter(
  (lettering): lettering is LetterFace => lettering !== 'digits'
)

export const TEXT_FACES: readonly LedFontName[] = [...LED_FONT_VALUES, ...LETTER_FACES]

function isDigitFace(face: LedFontName): face is DigitFace {
  return LED_FONT_VALUES.some((font) => font === face)
}

export function faceLabel(face: LedFontName): string {
  const { width, height } = LED_FACES[face]
  const size = `${width}×${height}`
  if (!isDigitFace(face)) return t('modules.textFace.letters', { size })
  return face.startsWith('bold')
    ? t('modules.textFace.boldDigits', { size })
    : t('modules.textFace.digits', { size })
}

export function applyFace(effect: LedEffect, face: LedFontName): void {
  if (isDigitFace(face)) {
    effect.font = face
    delete effect.lettering
  } else {
    effect.lettering = face
    delete effect.font
  }
}

export function faceNote(effect: LedEffect): string | undefined {
  const face = fontOf(effect)
  if (isDigitFace(face) && fieldOfName(effect.source?.binding)?.type === 'text') {
    return t('modules.textFace.needsLetters')
  }
  const missing = [...new Set(effect.text ?? '')].filter((letter) => !drawsCharacter(face, letter))
  return missing.length > 0
    ? t('modules.textFace.notDrawn', { characters: missing.join(' ') })
    : undefined
}
