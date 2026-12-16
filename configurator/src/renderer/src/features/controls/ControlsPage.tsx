import { useCallback, useEffect, useMemo, useState } from 'react'
import { Gamepad2 } from 'lucide-react'

import { t } from '@shared/ui-text'
import { cn } from '@/lib/utils'
import { EmptyState, PageSection, PageShell } from '@/app/workspace/PageShell'
import { useDraftStore } from '@/features/device/draft/draft-store'
import { SaveToBoardButton } from '@/features/device/save/save-to-board-ui'
import { BoardPicker } from '@/features/configuration/preview/BoardPicker'
import { useBridgeStore } from '@/features/telemetry/bridge-store'
import { groupsOf } from './action-rows'
import { ActionGroups } from './ActionGroups'
import { AssignNotice } from './AssignNotice'
import { cancel, notePress, resetAssign } from './assign-store'
import { ExpertButtons } from './ExpertButtons'
import { boardHasDisplay } from './inputs-document'
import { useInputTesterFeed } from './input-tester'
import { LinkStrip } from './LinkStrip'
import { MiniScreen } from './MiniScreen'
import { SwitchSection } from './SwitchSection'

export function ControlsPage(): React.JSX.Element {
  useInputTesterFeed(notePress)
  const draft = useDraftStore((state) => state.draft)
  const listening = useBridgeStore((state) => state.status.plugin !== undefined)
  const [hoveredKey, setHoveredKey] = useState<string | undefined>(undefined)
  const groups = useMemo(() => groupsOf(draft), [draft])
  const rows = useMemo(() => groups.flatMap((group) => group.rows), [groups])
  const onFocus = useCallback(
    (row: { key: string } | undefined) => setHoveredKey(row?.key),
    []
  )
  const display = boardHasDisplay(draft)

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') cancel()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      resetAssign()
    }
  }, [])

  return (
    <PageShell
      title={t('controls.controlsPage.controls')}
      description={t('controls.controlsPage.chooseAnAction')}
      actions={
        <>
          <BoardPicker />
          <SaveToBoardButton />
        </>
      }
    >
      {!draft ? (
        <EmptyState
          icon={<Gamepad2 aria-hidden="true" className="size-6" />}
          title={t('dashboard.configsPage.nothingOpen')}
        >
          <p>{t('controls.controlsPage.startANewSetupOn')}</p>
        </EmptyState>
      ) : (
        <>
          <LinkStrip />
          <AssignNotice />
          <div
            className={cn(
              'grid items-start gap-4',
              display ? 'lg:grid-cols-[minmax(0,1fr)_300px]' : undefined
            )}
          >
            {display ? (
              <div className="lg:sticky lg:top-0 lg:col-start-2 lg:row-start-1">
                <MiniScreen rows={rows} hovered={rows.find((row) => row.key === hoveredKey)} />
              </div>
            ) : null}
            <div className="min-w-0 lg:col-start-1 lg:row-start-1">
              <ActionGroups groups={groups} listening={listening} onFocus={onFocus} />
            </div>
          </div>
          {display ? (
            <PageSection
              collapsible
              title={t('controls.controlsPage.rotarySwitch')}
              description={t('controls.controlsPage.eachPositionShowsOne')}
            >
              <SwitchSection listening={listening} />
            </PageSection>
          ) : null}
          <PageSection
            collapsible
            title={t('controls.experts.title')}
            description={t('controls.experts.description')}
          >
            <ExpertButtons listening={listening} />
          </PageSection>
        </>
      )}
    </PageShell>
  )
}
