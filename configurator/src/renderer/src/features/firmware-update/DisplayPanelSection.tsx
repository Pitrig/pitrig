import type { SelectOption } from '@/components/ui/select'
import { useConnectionStore } from '@/features/device/connection-store'
import { setDisplayPanel } from '@/features/configuration/configuration-actions'
import { BOARD_PROFILES } from '@shared/device'
import type { DisplayPanel } from '@shared/display-panel'
import { t } from '@shared/ui-text'
import { BoardChoiceSection } from './BoardChoiceSection'

const CHECK = 'check'

function panelLabel(panel: DisplayPanel): string {
  return panel === 'original'
    ? t('firmware.displayPanel.original')
    : t('firmware.displayPanel.since2026')
}

export function DisplayPanelSection({ blocked }: { blocked: boolean }): React.JSX.Element | null {
  const session = useConnectionStore((state) => state.session)

  const panels = session ? BOARD_PROFILES[session.info.boardId].displayPanels : undefined
  const current = session?.displayPanel
  if (!session || !panels || current === undefined) return null
  const options: SelectOption<string>[] = [
    ...panels.map((panel, index) => ({ value: String(index), label: panelLabel(panel) })),
    { value: CHECK, label: t('firmware.displayPanel.check') }
  ]

  return (
    <BoardChoiceSection
      title={t('firmware.displayPanel.title')}
      description={
        current === 'unsupported'
          ? t('firmware.displayPanel.needsFirmware')
          : current === CHECK
            ? t('firmware.displayPanel.asking')
            : t('firmware.displayPanel.description')
      }
      value={current === 'unsupported' ? undefined : String(current)}
      options={options}
      blocked={blocked}
      onChoose={(value) => setDisplayPanel(value === CHECK ? CHECK : Number(value))}
    />
  )
}
