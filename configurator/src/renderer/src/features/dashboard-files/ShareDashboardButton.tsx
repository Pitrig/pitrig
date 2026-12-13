import { useState } from 'react'

import { Button } from '@/components/ui/button'
import { useDraftState } from '@/features/device/draft/draft-state'
import { t } from '@shared/ui-text'
import { ShareDashboardDialog } from './ShareDashboardDialog'

export function ShareDashboardButton({ className }: { className?: string }): React.JSX.Element {
  const [open, setOpen] = useState(false)
  const { stored } = useDraftState()
  return (
    <>
      <Button
        className={className}
        variant="outline"
        disabled={!stored.ok}
        title={t('share.button.title')}
        onClick={() => setOpen(true)}
      >
        {t('share.button.label')}
      </Button>
      {open ? <ShareDashboardDialog onClose={() => setOpen(false)} /> : null}
    </>
  )
}
