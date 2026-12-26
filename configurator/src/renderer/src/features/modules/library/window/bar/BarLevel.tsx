import { useEffect, useState } from 'react'
import { Pause, Play } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { t } from '@shared/ui-text'
import { useLampStage } from '../../play/lamp-stage'
import { TOP_LEVEL, type BarPlayback } from './bar-playback'

export function BarLevel({ playback }: { playback: BarPlayback }): React.JSX.Element {
  const stage = useLampStage()
  const [level, setLevel] = useState(0)
  const [playing, setPlaying] = useState(playback.isPlaying)
  const [moving, setMoving] = useState(stage.moving)
  useEffect(() => {
    const tell = (clockMs: number): void => {
      setLevel(Math.round(playback.levelAt(clockMs / 1000)))
      setMoving(stage.moving)
    }
    tell(stage.clockMs)
    return stage.onTick(tell)
  }, [playback, stage])
  const Icon = playing ? Pause : Play
  return (
    <div className="flex items-center gap-2">
      <Button
        variant="outline"
        className="h-7 flex-none gap-1 px-2"
        disabled={!moving}
        onClick={() => {
          playback.toggle()
          setPlaying(playback.isPlaying)
        }}
      >
        <Icon aria-hidden="true" className="size-3" />
        {playing ? t('modules.library.revBar.pause') : t('modules.library.revBar.play')}
      </Button>
      <input
        type="range"
        aria-label={t('modules.library.revBar.level')}
        title={t('modules.library.revBar.level')}
        className="h-7 min-w-0 flex-1 accent-sky-400"
        min={0}
        max={TOP_LEVEL}
        value={level}
        onChange={(event) => {
          const next = Number(event.target.value)
          playback.hold(next)
          setLevel(next)
          setPlaying(false)
        }}
      />
    </div>
  )
}
