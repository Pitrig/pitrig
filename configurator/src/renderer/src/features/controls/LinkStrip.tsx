import { BOARD_PROFILES } from '@shared/device'
import { t } from '@shared/ui-text'
import { cn } from '@/lib/utils'
import { useConnectionStore } from '@/features/device/connection-store'
import { useDraftState } from '@/features/device/draft/draft-state'
import { useBridgeStore } from '@/features/telemetry/bridge-store'
import { shortLabel } from './assign-model'
import { useInputTester } from './input-tester'

type Tone = 'idle' | 'good' | 'warn'

const IDLE: Tone = 'idle'
const GOOD: Tone = 'good'
const WARN: Tone = 'warn'

function Tile({
  name,
  state,
  tone
}: {
  name: string
  state: string
  tone: Tone
}): React.JSX.Element {
  return (
    <div
      className={cn(
        'flex min-w-0 items-center gap-2 rounded-lg border px-3 py-2 text-xs',
        tone === 'warn' ? 'border-amber-400/40' : tone === 'good' ? 'border-emerald-400/30' : undefined
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          'size-2 flex-none rounded-full',
          tone === 'warn' ? 'bg-amber-400' : tone === 'good' ? 'bg-emerald-400' : 'bg-white/20'
        )}
      />
      <span className="flex-none font-medium">{name}</span>
      <span className="min-w-0 truncate text-muted-foreground">{state}</span>
    </div>
  )
}

export function LinkStrip(): React.JSX.Element {
  const last = useInputTester((state) => state.lastInput)
  const answering = useBridgeStore((state) => state.status.plugin !== undefined)
  const { connected, dirty } = useDraftState()
  const info = useConnectionStore((state) => state.session?.info)
  const keysUnread =
    info !== undefined && (BOARD_PROFILES[info.boardId]?.keys ?? 0) > 0 && info.keyCount === undefined
  return (
    <div className="space-y-1.5">
      <div className="grid gap-2 sm:grid-cols-3">
        <Tile
          name={t('controls.link.wheel')}
          tone={last ? GOOD : IDLE}
          state={
            last
              ? t('controls.link.lastButton', { button: shortLabel(last.name) })
              : t('controls.link.pressAnyButton')
          }
        />
        <Tile
          name="SimHub"
          tone={answering ? GOOD : WARN}
          state={answering ? t('controls.link.running') : t('controls.link.notAnswering')}
        />
        <Tile
          name={t('controls.link.board')}
          tone={connected ? (dirty ? WARN : GOOD) : IDLE}
          state={
            connected
              ? dirty
                ? t('controls.link.connectedUnsaved')
                : t('controls.link.connectedSaved')
              : t('controls.link.notConnected')
          }
        />
      </div>
      {answering ? null : (
        <p className="px-1 text-[11px] text-amber-400">
          {t('controls.controlsPage.startSimhubWithThePlugin')}
        </p>
      )}
      {keysUnread ? (
        <p className="px-1 text-[11px] text-amber-400">{t('controls.boardKeys.oldFirmware')}</p>
      ) : null}
    </div>
  )
}
