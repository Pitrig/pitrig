import { t } from '@shared/ui-text'
import { MAXIMUM_CONTROL_BINDINGS, MAXIMUM_INPUT_BUTTONS } from '@shared/configuration-schema'
import { Button } from '@/components/ui/button'
import { shortLabel } from './assign-model'
import { cancel, hideFree, skip, useAssignStore } from './assign-store'
import { actionTitle } from './action-rows'
import { ClashQuestion } from './ClashQuestion'

function Box({ children }: { children: React.ReactNode }): React.JSX.Element {
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-lg border border-sky-400/40 bg-sky-400/5 px-3 py-2 text-xs">
      {children}
    </div>
  )
}

export function AssignNotice(): React.JSX.Element | null {
  const guide = useAssignStore((state) => state.guide)
  const clash = useAssignStore((state) => state.clash)
  const free = useAssignStore((state) => state.free)
  const problem = useAssignStore((state) => state.problem)
  const current = guide?.targets[guide.at]
  if (guide && current) {
    return (
      <Box>
        {clash ? (
          <ClashQuestion clash={clash} className="flex-1" />
        ) : (
          <span className="flex-1">
            {t('controls.assign.guidePress', { action: actionTitle(current.action) })}
          </span>
        )}
        <span className="text-muted-foreground">
          {t('controls.assign.guideStep', { step: guide.at + 1, total: guide.targets.length })}
        </span>
        <Button variant="outline" onClick={skip}>
          {t('controls.assign.skip')}
        </Button>
        <Button variant="outline" onClick={cancel}>
          {t('controls.assign.finish')}
        </Button>
      </Box>
    )
  }
  if (free !== undefined) {
    return (
      <Box>
        <span className="flex-1">{t('controls.assign.freeButton', { button: shortLabel(free) })}</span>
        <Button variant="outline" onClick={hideFree}>
          {t('controls.assign.notNow')}
        </Button>
      </Box>
    )
  }
  if (problem) {
    return (
      <div className="rounded-lg border border-amber-400/40 px-3 py-2 text-xs text-amber-300">
        {problem === 'buttons'
          ? t('controls.assign.buttonsFull', { count: MAXIMUM_INPUT_BUTTONS })
          : t('controls.assign.actionsFull', { count: MAXIMUM_CONTROL_BINDINGS })}
      </div>
    )
  }
  return null
}
