import { useCallback, useEffect, useMemo, useState } from 'react'

import { t } from '@shared/ui-text'
import type { LayerParts } from '../library-types'
import type { LampSize } from '../play/lamp-player'
import { useLampStage } from '../play/lamp-stage'
import { sceneAt, sceneStory } from '../play/lamp-story'
import { LampView } from '../play/LampView'
import { SCENES, type SceneId } from '../sets/scenes'

export function SetPreview({
  parts,
  size,
  scenes,
  from,
  label,
  className
}: {
  parts: LayerParts
  size: LampSize
  scenes: readonly SceneId[]
  from: number
  label: string
  className?: string
}): React.JSX.Element {
  const stage = useLampStage()
  const [now, setNow] = useState<string | undefined>()
  const shown = useMemo(() => scenes.map((id) => SCENES[id]), [scenes])
  const story = useMemo(() => sceneStory(shown, from), [from, shown])
  const tell = useCallback(
    (seconds: number): void => setNow(sceneAt(shown, seconds - from)?.scene.name),
    [from, shown]
  )
  useEffect(() => {
    const follow = (clockMs: number): void => {
      if (stage.moving) tell(clockMs / 1000)
    }
    follow(stage.clockMs)
    return stage.onTick(follow)
  }, [stage, tell])
  return (
    <div className="flex flex-col gap-1">
      <LampView
        parts={parts}
        size={size}
        story={story}
        label={label}
        className={className}
        onStill={tell}
      />
      <p className="truncate text-[11px] text-muted-foreground">
        {now
          ? t('modules.library.setWindow.now', { scene: now })
          : t('modules.library.setWindow.empty')}
      </p>
    </div>
  )
}
