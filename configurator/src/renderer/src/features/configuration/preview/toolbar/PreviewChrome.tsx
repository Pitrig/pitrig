import type { LucideIcon } from 'lucide-react'
import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignHorizontalDistributeCenter,
  AlignStartHorizontal,
  AlignStartVertical,
  AlignVerticalDistributeCenter,
  Group
} from 'lucide-react'
import {
  type AlignmentEdge,
  alignWidgets,
  distributeWidgets,
  wrapInShape,
  useDashboardEditorStore
} from '../../dashboard-editor'
import { SlotsToggle } from '../../layers/SlotsToggle'
import { CurrentSlot } from './CurrentSlot'
import { DrillInCrumbs } from './DrillInCrumbs'
import { LayerTabs } from './LayerTabs'
import { ScreenTabs } from './ScreenTabs'
import { ScrollRow } from './toolbar-parts'
import { t } from '@shared/ui-text'

export function ToolbarTabs(): React.JSX.Element {
  const drillIn = useDashboardEditorStore((state) => state.drillIn)
  return (
    <ScrollRow>
      {drillIn ? <DrillInCrumbs /> : <ScreenTabs />}
      {drillIn ? null : <LayerTabs />}
    </ScrollRow>
  )
}

export function ArrangeToolbar(): React.JSX.Element {
  const selectedIds = useDashboardEditorStore((state) => state.selectedIds)
  const some = selectedIds.length >= 1
  const several = selectedIds.length >= 2
  const distributable = selectedIds.length >= 3
  return (
    <div className="@container flex h-8 items-center gap-2 text-xs">
      <SlotsToggle labelClass="@max-[26rem]:sr-only" />
      <div className="flex h-8 min-w-0 flex-1 items-center overflow-hidden @max-[30rem]:hidden">
        <CurrentSlot />
      </div>
      <div className="ml-auto flex flex-none items-center gap-0.5">
        <ArrangeButton
          icon={Group}
          title={t('canvas.previewChrome.wrapTheSelectionInA')}
          disabled={!some}
          onClick={() => {
            const id = wrapInShape(selectedIds)
            if (id) useDashboardEditorStore.getState().select({ type: 'widget', id })
          }}
        />
        <Divider />
        {ALIGNMENTS.map(({ edge, icon, title }) => (
          <ArrangeButton
            key={edge}
            icon={icon}
            title={title}
            disabled={!several}
            onClick={() => alignWidgets(selectedIds, edge)}
          />
        ))}
        <Divider />
        <ArrangeButton
          icon={AlignHorizontalDistributeCenter}
          title={t('canvas.previewChrome.spaceEvenlyAcross')}
          disabled={!distributable}
          onClick={() => distributeWidgets(selectedIds, 'horizontal')}
        />
        <ArrangeButton
          icon={AlignVerticalDistributeCenter}
          title={t('canvas.previewChrome.spaceEvenlyDown')}
          disabled={!distributable}
          onClick={() => distributeWidgets(selectedIds, 'vertical')}
        />
      </div>
    </div>
  )
}

function ArrangeButton({
  icon: Icon,
  title,
  disabled,
  onClick
}: {
  icon: LucideIcon
  title: string
  disabled: boolean
  onClick: () => void
}): React.JSX.Element {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      disabled={disabled}
      className="flex size-7 flex-none items-center justify-center rounded-md border hover:bg-muted disabled:opacity-40 disabled:hover:bg-transparent"
      onClick={onClick}
    >
      <Icon aria-hidden className="size-3.5" />
    </button>
  )
}

function Divider(): React.JSX.Element {
  return <span aria-hidden className="mx-1 h-4 w-px flex-none bg-border" />
}

const ALIGNMENTS: { edge: AlignmentEdge; icon: LucideIcon; title: string }[] = [
  { edge: 'left', icon: AlignStartVertical, title: t('canvas.previewChrome.alignLeftEdges') },
  { edge: 'center', icon: AlignCenterVertical, title: t('canvas.previewChrome.alignHorizontalCentres') },
  { edge: 'right', icon: AlignEndVertical, title: t('canvas.previewChrome.alignRightEdges') },
  { edge: 'top', icon: AlignStartHorizontal, title: t('canvas.previewChrome.alignTopEdges') },
  { edge: 'middle', icon: AlignCenterHorizontal, title: t('canvas.previewChrome.alignVerticalCentres') },
  { edge: 'bottom', icon: AlignEndHorizontal, title: t('canvas.previewChrome.alignBottomEdges') }
]
