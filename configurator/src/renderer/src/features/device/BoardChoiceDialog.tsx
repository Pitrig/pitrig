import { Button } from '@/components/ui/button'
import { ModalDialog } from '@/components/ui/modal-dialog'
import { boardName } from '@shared/board-names'
import { t } from '@shared/ui-text'
import type { DeviceBoardChoice } from '@shared/device'

interface BoardChoiceDialogProps {
  boards: readonly DeviceBoardChoice[]
  onChoose: (board: DeviceBoardChoice) => void
  onClose: () => void
}

export function BoardChoiceDialog({
  boards,
  onChoose,
  onClose
}: BoardChoiceDialogProps): React.JSX.Element {
  const title =
    boards.length === 2
      ? t('device.connection.choice.two')
      : t('device.connection.choice.many', { count: boards.length })
  return (
    <ModalDialog label={title} className="w-[28rem] space-y-3 p-4" onClose={onClose}>
      <h2 className="text-sm font-semibold text-foreground">{title}</h2>
      <ul className="space-y-2">
        {boards.map((board) => (
          <li key={board.portId} className="flex items-center justify-between gap-3">
            <span className="min-w-0">
              <span className="block truncate text-foreground">{boardName(board.boardId)}</span>
              <span className="block break-all text-xs text-muted-foreground">{board.displayName}</span>
            </span>
            <Button className="w-24 flex-none" onClick={() => onChoose(board)}>
              {t('device.connection.connect')}
            </Button>
          </li>
        ))}
      </ul>
      <div className="flex justify-end">
        <Button variant="outline" onClick={onClose}>
          {t('common.cancel')}
        </Button>
      </div>
    </ModalDialog>
  )
}
