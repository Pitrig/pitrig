import { t } from '@shared/ui-text'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { shortLabel } from './assign-model'
import { resolveClash, type Clash } from './assign-store'

const ANSWER = 'h-6 px-2 text-[11px]'

export function ClashQuestion({
  clash,
  className
}: {
  clash: Clash
  className?: string
}): React.JSX.Element {
  const button = shortLabel(clash.input)
  return (
    <div className={cn('flex flex-wrap items-center gap-2 text-[11px] text-amber-300', className)}>
      <span>
        {clash.position !== undefined
          ? t('controls.assign.alreadySwitch', { button, number: clash.position })
          : t('controls.assign.alreadyDoes', { button, actions: clash.others.join(', ') })}
      </span>
      <Button variant="outline" className={ANSWER} onClick={() => resolveClash('replace')}>
        {t('controls.assign.replace')}
      </Button>
      {clash.position === undefined ? (
        <Button variant="outline" className={ANSWER} onClick={() => resolveClash('both')}>
          {t('controls.assign.both')}
        </Button>
      ) : null}
      <Button variant="outline" className={ANSWER} onClick={() => resolveClash('cancel')}>
        {t('common.cancel')}
      </Button>
    </div>
  )
}
