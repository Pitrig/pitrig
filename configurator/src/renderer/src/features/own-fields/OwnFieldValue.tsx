import type { OwnField } from '@shared/configuration-schema'
import { bindingOf } from '@shared/own-fields'
import { rawText } from '@shared/telemetry-value'
import { t } from '@shared/ui-text'
import { readLiveValue, useSlowRevision } from '@/features/telemetry/live-telemetry'
import { useOwnProblem, usePluginSide, type PluginSide } from './own-answers'
import { problemText } from './own-field-text'

export function OwnFieldValue({ field }: { field: OwnField }): React.JSX.Element {
  const problem = useOwnProblem(field)
  const side = usePluginSide()
  useSlowRevision()
  if (side === 'ready' && problem) {
    return <span className="text-amber-400">{problemText(problem)}</span>
  }
  const text = side === 'ready' ? rawText(readLiveValue(bindingOf(field))) : undefined
  return text === undefined ? (
    <span className="text-muted-foreground">
      {side === 'ready' ? t('ownFields.state.noValue') : '—'}
    </span>
  ) : (
    <span className="font-mono text-foreground tabular-nums break-all">{text}</span>
  )
}

export function PluginSideNote({ side }: { side: PluginSide }): React.JSX.Element | null {
  if (side === 'ready') return null
  return (
    <p role="status" className={side === 'older' ? 'text-amber-400' : 'text-muted-foreground'}>
      {side === 'older' ? t('ownFields.state.older') : t('ownFields.state.offline')}
    </p>
  )
}
