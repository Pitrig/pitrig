import { Fragment } from 'react'
import { screensOf } from '@shared/configuration-access'
import { useDashboardEditorStore } from '../../dashboard-editor'
import { openedChain } from '../opened-chain'
import { screenName } from '../screen-name'
import { useDraftStore } from '@/features/device/draft/draft-store'
import { TOOLBAR_ITEM, TOOLBAR_ITEM_ACTIVE, ToolbarGroup } from './toolbar-parts'
import { t } from '@shared/ui-text'

export function DrillInCrumbs(): React.JSX.Element | null {
  const configuration = useDraftStore((state) => state.draft)
  const drillIn = useDashboardEditorStore((state) => state.drillIn)
  const setDrillIn = useDashboardEditorStore((state) => state.setDrillIn)
  const activeScreenIndex = useDashboardEditorStore((state) => state.activeScreenIndex)
  if (!drillIn) return null
  const chain = openedChain(configuration, drillIn)
  return (
    <ToolbarGroup label={t('canvas.slotTabs.inside')}>
      <button
        type="button"
        title={t('canvas.slotTabs.leaveEveryContainerEscape')}
        className={`${TOOLBAR_ITEM} px-2`}
        onClick={() => setDrillIn(undefined)}
      >
        {t('canvas.slotTabs.activeScreenIndex', { activeScreenIndex: screenName(screensOf(configuration), activeScreenIndex) })}
      </button>
      {chain.map((id, index) => (
        <Fragment key={id}>
          <span className="text-muted-foreground">›</span>
          <button
            type="button"
            title={t('canvas.slotTabs.workInsideId', { id: id })}
            aria-pressed={index === chain.length - 1}
            className={`${TOOLBAR_ITEM} px-2 ${
              index === chain.length - 1 ? TOOLBAR_ITEM_ACTIVE : ''
            }`}
            onClick={() => setDrillIn(id)}
          >
            {id}
          </button>
        </Fragment>
      ))}
    </ToolbarGroup>
  )
}
