import { useState } from 'react'

import { Badge } from '@/components/ui/badge'
import { Select, type SelectOption } from '@/components/ui/select'
import { useConnectionStore } from '@/features/device/connection-store'
import { useDraftStore } from '@/features/device/draft/draft-store'
import { useHeldSession } from '@/features/device/use-held-session'
import { useEditorPanelStore } from '@/features/configuration/editor/panel-store'
import { boardLabel, boardName, displaySize } from '@/features/configuration/board-labels'
import { convertDraftToBoard } from '@/features/configuration/configuration-actions'
import { transferReportLines } from '@/features/configuration/transfer-report'
import { BOARD_PROFILES, PITRIG_BOARD_IDS, type PitrigBoardId } from '@shared/device'
import type { LayoutTransferResult } from '@shared/layout-transfer'
import { t } from '@shared/ui-text'

function boardOptions(): SelectOption<PitrigBoardId | ''>[] {
  return [
    { value: '', label: t('canvas.boardPicker.selectABoard') },
    ...PITRIG_BOARD_IDS.map((id) => ({ value: id, label: boardLabel(id) }))
  ]
}

export function BoardPicker(): React.JSX.Element {
  const session = useHeldSession()
  const selected = useConnectionStore((state) => state.board !== undefined)
  const draft = useDraftStore((state) => state.draft)
  const offlineBoard = useConnectionStore((state) => state.offlineBoard)
  const setOfflineBoard = useConnectionStore((state) => state.setOfflineBoard)
  const fit = useEditorPanelStore((state) => state.transferFit)
  const setFit = useEditorPanelStore((state) => state.setTransferFit)
  const [report, setReport] = useState<LayoutTransferResult>()
  const [error, setError] = useState<string>()

  const board = session?.info.boardId ?? draft?.board ?? offlineBoard ?? ''
  const unplugged = selected && (draft?.board ?? offlineBoard) === offlineBoard ? offlineBoard : undefined
  const fixed = session?.info ?? (unplugged && { boardId: unplugged, display: BOARD_PROFILES[unplugged].display })

  if (fixed) return <FixedBoard {...fixed} connected={session !== undefined} />

  const choose = async (next: PitrigBoardId | ''): Promise<void> => {
    setError(undefined)
    setReport(undefined)
    if (!next) {
      setOfflineBoard(undefined)
      return
    }
    if (!draft) {
      setOfflineBoard(next)
      return
    }
    if (draft.board === next) return
    const result = await convertDraftToBoard(next, fit)
    if (result.report) setReport(result.report)
    if (result.feedback?.kind === 'error') setError(result.feedback.message)
    if (result.feedback?.kind === 'success') setOfflineBoard(next)
  }

  return (
    <div className="flex min-w-0 flex-wrap items-center justify-end gap-x-1.5 gap-y-1">
      <Select<PitrigBoardId | ''>
        aria-label={t('device.infoPage.board')}
        className="h-6 max-w-full bg-transparent px-1.5"
        title={t('canvas.boardPicker.whichBoardThisDashboardIs')}
        value={board}
        options={boardOptions()}
        onChange={(next) => void choose(next)}
      />

      {draft ? (
        <div className="flex items-center rounded-md border" role="group" aria-label={t('canvas.boardPicker.fit')}>
          {(['contain', 'stretch'] as const).map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={fit === option}
              title={
                option === 'contain'
                  ? t('canvas.boardPicker.movingToAnotherBoardKeeps')
                  : t('canvas.boardPicker.movingToAnotherBoardScales')
              }
              className={`h-6 rounded-md px-1.5 text-[11px] transition-colors ${
                fit === option
                  ? 'bg-muted text-foreground'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
              onClick={() => setFit(option)}
            >
              {option === 'contain' ? t('canvas.boardPicker.fit') : t('canvas.boardPicker.stretch')}
            </button>
          ))}
        </div>
      ) : null}

      {error ? (
        <span className="max-w-40 truncate text-[11px] text-red-400" title={error}>
          {error}
        </span>
      ) : null}
      {report && transferReportLines(report).length > 0 ? (
        <span
          className="cursor-default text-[11px] text-sky-300"
          title={transferReportLines(report).join('\n')}
        >
          {t('canvas.boardPicker.lengthNotes', { length: transferReportLines(report).length })}
        </span>
      ) : null}
    </div>
  )
}

function FixedBoard({
  boardId,
  display,
  connected
}: {
  boardId: string
  display?: { width: number; height: number }
  connected: boolean
}): React.JSX.Element {
  return (
    <Badge
      className={
        connected
          ? 'gap-1.5 border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
          : 'gap-1.5 text-muted-foreground'
      }
      variant="outline"
      title={t('canvas.boardPicker.theConnectedBoardDecidesThe')}
    >
      {boardName(boardId)}
      <span className="opacity-70">
        {display
          ? t('canvas.menuEntries.widthHeight', { width: display.width, height: display.height })
          : t('boards.noDisplay')}
      </span>
    </Badge>
  )
}

export function BoardChoice({
  value,
  onChange
}: {
  value: PitrigBoardId | ''
  onChange: (board: PitrigBoardId | '') => void
}): React.JSX.Element {
  return (
    <label className="flex w-64 flex-col gap-1 text-left text-[11px] text-muted-foreground">
      <span>{t('device.infoPage.board')}</span>
      <Select<PitrigBoardId | ''>
        className="w-full"
        value={value}
        options={boardOptions()}
        onChange={onChange}
      />
      {value ? (
        <span>{t('canvas.boardPicker.theCanvasDrawsAtValue', { value: displaySize(value) ?? '' })}</span>
      ) : (
        <span>{t('canvas.boardPicker.everyWidgetIsPlacedIn')}</span>
      )}
    </label>
  )
}
