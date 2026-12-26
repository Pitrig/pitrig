import { t } from '@shared/ui-text'
import { BASIC_PANEL } from '../library-types'
import { rowsOf, type LampTarget } from '../place/lamp-target'
import { fewestLampsOf } from '../sets/set-fit'
import type { LampSet } from '../sets/set-types'

export function neededFor(set: LampSet, { strip }: LampTarget): string {
  if (set.kind === 'strip') {
    const count = fewestLampsOf(set)
    return rowsOf(strip).length > 1
      ? t('modules.library.setWindow.needsLampsEach', { count })
      : t('modules.library.setWindow.needsLamps', { count })
  }
  const { width, height } = set.wholePanel ?? BASIC_PANEL
  return t('modules.library.setWindow.needsPanel', { width, height })
}
