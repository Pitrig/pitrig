import { useMemo } from 'react'

import { Button } from '@/components/ui/button'
import { t } from '@shared/ui-text'
import { SCHEMES, type SchemeId } from '../color-schemes'
import { BASIC_PANEL } from '../library-types'
import type { RevBar } from '../rev-bar/rev-bar'
import { fewestLampsOf } from '../sets/set-fit'
import { composedSet, tourOf } from '../sets/set-plan'
import type { LampSet, SetChoice } from '../sets/set-types'
import { SetPreview } from './SetPreview'

const CARD_LAMPS = 24
const START = 0

export function SetCard({
  set,
  choice,
  scheme,
  bar,
  lamps,
  needs,
  focused,
  onChoose
}: {
  set: LampSet
  choice: SetChoice
  scheme: SchemeId
  bar: RevBar
  lamps: number
  needs?: string
  focused: boolean
  onChoose: () => void
}): React.JSX.Element {
  const strip = set.kind === 'strip'
  const panel = set.wholePanel ?? BASIC_PANEL
  const shown = Math.max(fewestLampsOf(set), Math.min(lamps, CARD_LAMPS))
  const parts = useMemo(
    () => composedSet(set, SCHEMES[scheme], choice, { lamps: shown, panel, bar }),
    [bar, choice, panel, scheme, set, shown]
  )
  const scenes = useMemo(() => tourOf(set, choice), [choice, set])
  const size = useMemo(
    () => (strip ? { width: shown, height: 1, strip } : { ...panel, strip }),
    [panel, shown, strip]
  )
  return (
    <article className="flex min-w-0 flex-col gap-1.5 rounded-lg border bg-card p-2">
      <SetPreview parts={parts} size={size} scenes={scenes} from={START} label={set.name} />
      <div className="min-w-0 flex-1">
        <h4 className="text-xs font-medium leading-4">{set.name}</h4>
        <p className="pt-0.5 text-[11px] leading-4 text-muted-foreground">{set.note}</p>
        {needs ? <p className="pt-0.5 text-[11px] text-amber-300">{needs}</p> : null}
      </div>
      <Button
        variant="outline"
        className="h-7"
        autoFocus={focused}
        disabled={needs !== undefined}
        aria-label={t('modules.library.setWindow.chooseNamed', { name: set.name })}
        onClick={onChoose}
      >
        {t('modules.library.setWindow.choose')}
      </Button>
    </article>
  )
}
