import { useState } from 'react'
import { ShieldAlert, ShieldCheck } from 'lucide-react'

import { Button } from '@/components/ui/button'
import type { DeviceHealth } from '@shared/device'
import { describeBootFailures, describeFailedPhase } from '../device-health'
import { useDraftState } from '../draft/draft-state'
import { saveDraftToBoard, useSaveToBoardStore } from '../save/save-to-board-store'
import { useHeldSession } from '../use-held-session'
import { t } from '@shared/ui-text'

const SAFE = 'border-amber-500/40 bg-amber-500/10 text-amber-200'
const ENDED = 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
const SAME_PLACE = 'col-start-1 row-start-1'

function useSafeMode(): { health?: DeviceHealth; ended: boolean; close: () => void } {
  const session = useHeldSession()
  const [shown, setShown] = useState<DeviceHealth>()
  const health = session?.info.health
  if (!session) {
    if (shown) setShown(undefined)
  } else if (health?.safeMode && health !== shown) {
    setShown(health)
  }
  return {
    health: health?.safeMode ? health : shown,
    ended: !health?.safeMode,
    close: () => setShown(undefined)
  }
}

export function SafeModeBanner(): React.JSX.Element | null {
  const { health, ended, close } = useSafeMode()
  const running = useSaveToBoardStore((state) => state.running)
  const { saveBlockedReason } = useDraftState()
  if (!health) return null

  const phase = describeFailedPhase(health)
  const Icon = ended ? ShieldCheck : ShieldAlert

  return (
    <div
      role="status"
      className={`flex items-start gap-3 border-b px-5 py-2.5 text-xs ${ended ? ENDED : SAFE}`}
    >
      <Icon aria-hidden="true" className="mt-0.5 size-4 flex-none" />
      <div className="grid min-w-0 flex-1">
        <div className={`${SAME_PLACE} ${ended ? 'invisible' : ''}`}>
          <p className="font-semibold text-amber-100">{t('device.safeModeBanner.boardIsInSafeMode')}</p>
          <p className="mt-0.5 text-amber-200/90">
            {t('device.safeModeBanner.explanation', {
              failures: describeBootFailures(health),
              phase: phase ? t('device.safeModeBanner.theLastOnePhase', { phase }) : ''
            })}
          </p>
        </div>
        {ended ? (
          <div className={SAME_PLACE}>
            <p className="font-semibold text-emerald-100">{t('device.safeModeBanner.endedTitle')}</p>
            <p className="mt-0.5 text-emerald-200/90">{t('device.safeModeBanner.endedText')}</p>
          </div>
        ) : null}
      </div>
      <div className="grid flex-none justify-items-end">
        <Button
          className={`h-7 ${SAME_PLACE} ${ended ? 'invisible' : ''}`}
          variant="outline"
          disabled={running || saveBlockedReason !== undefined}
          title={saveBlockedReason}
          onClick={() => void saveDraftToBoard()}
        >
          {t('device.safeModeBanner.saveAndRestart')}
        </Button>
        {ended ? (
          <Button className={`h-7 ${SAME_PLACE}`} variant="outline" onClick={close}>
            {t('common.close')}
          </Button>
        ) : null}
      </div>
    </div>
  )
}
