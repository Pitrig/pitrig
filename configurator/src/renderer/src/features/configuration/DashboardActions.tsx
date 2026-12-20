import { Badge } from '@/components/ui/badge'
import { restartBoard } from '@/features/configuration/configuration-actions'
import { MoreMenu, type MoreEntry } from '@/features/configuration/MoreMenu'
import { ShareDashboardDialog } from '@/features/dashboard-files/ShareDashboardDialog'
import { useBoardActivityReason } from '@/features/device/board-activity'
import { useDraftStore } from '@/features/device/draft/draft-store'
import { useDraftState } from '@/features/device/draft/draft-state'
import { LiveApplyIndicator } from '@/features/device/save/LiveApplyIndicator'
import { SaveToBoardButton } from '@/features/device/save/save-to-board-ui'
import { useSaveToBoardStore } from '@/features/device/save/save-to-board-store'
import { saveFileWithNotice } from '@/features/notices/file-save'
import { SaveToTemplatesDialog } from '@/features/templates/SaveToTemplates'
import { t } from '@shared/ui-text'
import { useState } from 'react'

const SHORTCUT = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘S' : 'Ctrl+S'

export function DashboardActions({ canvas }: { canvas: boolean }): React.JSX.Element {
  const [dialog, setDialog] = useState<'template' | 'share'>()
  const hasLocalDraft = useDraftStore((state) => state.hasLocalDraft)
  const { stored } = useDraftState()
  const restart = useRestartEntry()

  const entries: MoreEntry[] = [
    {
      label: t('notices.moreMenu.saveToFile'),
      hint: SHORTCUT,
      disabled: !stored.ok,
      run: () => void saveFileWithNotice()
    },
    ...(canvas
      ? [
          {
            label: t('templates.dashboardSection.saveToTemplates'),
            disabled: !hasLocalDraft,
            run: () => setDialog('template')
          },
          {
            label: t('share.button.label'),
            disabled: !stored.ok,
            run: () => setDialog('share')
          }
        ]
      : []),
    restart
  ]

  return (
    <>
      <div className="flex min-w-0 grow basis-[20.5rem] items-center justify-end gap-2">
        <LiveApplyIndicator />
        <StateBadge />
      </div>
      <MoreMenu entries={entries} />
      <SaveToBoardButton />
      {dialog === 'template' ? <SaveToTemplatesDialog onClose={() => setDialog(undefined)} /> : null}
      {dialog === 'share' ? <ShareDashboardDialog onClose={() => setDialog(undefined)} /> : null}
    </>
  )
}

function StateBadge(): React.JSX.Element {
  const rebootRequired = useDraftStore((state) => state.rebootRequired)
  const { dirtyDocuments } = useDraftState()
  const dirty = dirtyDocuments.includes('dashboard')
  return (
    <span className="flex min-w-0 justify-end">
      {rebootRequired ? (
        <Badge
          className="max-w-full truncate border-amber-500/40 bg-amber-500/15 text-amber-300"
          variant="outline"
          title={t('dashboard.configsPage.restartRequired')}
        >
          <span className="truncate">{t('dashboard.configsPage.restartRequired')}</span>
        </Badge>
      ) : dirty ? (
        <Badge
          className="max-w-full truncate border-sky-500/40 bg-sky-500/15 text-sky-300"
          variant="outline"
          title={t('dashboard.configsPage.modified')}
        >
          <span className="truncate">{t('dashboard.configsPage.modified')}</span>
        </Badge>
      ) : null}
    </span>
  )
}

function useRestartEntry(): MoreEntry {
  const { connected } = useDraftState()
  const saving = useSaveToBoardStore((state) => state.running)
  const busyReason = useBoardActivityReason()
  const reason =
    busyReason ??
    (connected ? undefined : t('dashboard.dashboardWorkspace.connectABoardToRestart'))
  return {
    label: t('dashboard.dashboardWorkspace.restartBoard'),
    separatorBefore: true,
    disabled: !connected || saving || busyReason !== undefined,
    reason: reason ?? t('dashboard.dashboardWorkspace.restartTheConnectedBoard'),
    run: () => void restartBoard()
  }
}
