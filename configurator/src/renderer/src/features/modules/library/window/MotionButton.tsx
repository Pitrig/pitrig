import { useState } from 'react'
import { Pause, Play } from 'lucide-react'

import { t } from '@shared/ui-text'
import { useLampStage } from '../play/lamp-stage'

export function MotionButton(): React.JSX.Element {
  const stage = useLampStage()
  const [moving, setMoving] = useState(stage.moving)
  const label = moving
    ? t('modules.library.window.stopMotion')
    : t('modules.library.window.startMotion')
  const Icon = moving ? Pause : Play
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className="flex size-8 flex-none items-center justify-center rounded-md border text-muted-foreground hover:bg-white/5"
      onClick={() => {
        stage.setMoving(!moving)
        setMoving(!moving)
      }}
    >
      <Icon aria-hidden="true" className="size-3.5" />
    </button>
  )
}
