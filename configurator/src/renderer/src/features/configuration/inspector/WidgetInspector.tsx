import { useEffect, useRef, useState } from 'react'
import { WIDGET_ID_CAPACITY, type WidgetConfiguration } from '@shared/configuration-schema'
import { ActionEditor } from './ActionEditor'
import { nameProblem } from './widget-name-problem'
import { completePlacement, mutateSelectedWidget, renameWidget, selectedWidget, useDashboardEditorStore } from '../dashboard-editor'
import { Hint } from '@/components/form/fields'
import { t } from '@shared/ui-text'
import { WIDGET_ICONS } from './icons'
import { InfoHint } from '@/components/form/InfoHint'
import { DashboardSection, ScreenEditor } from './document-sections'
import { ScreenChangesSection } from './ScreenChangesSection'
import { TemplateSettingsSection } from '../settings/TemplateSettingsSection'
import { SharedLayerEditor } from './shared-layer-editor'
import { GeometryEditor } from './section-editors'
import { ArcEditor, BarEditor, GraphEditor } from './widgets/gauge-editors'
import { IndicatorEditor } from './widgets/indicator-editor'
import { ImageEditor, ShapeEditor, SlotEditor, TextEditor } from './widget-editors'
import { TableEditor } from './widgets/table-editor'
import { TrackMapEditor } from './widgets/track-map-editor'
import { Card } from '@/components/ui/card'
import { useDraftStore } from '@/features/device/draft/draft-store'

export function WidgetInspector(): React.JSX.Element {
  const configuration = useDraftStore((state) => state.draft)
  const selection = useDashboardEditorStore((state) => state.selection)
  const activeScreenIndex = useDashboardEditorStore((state) => state.activeScreenIndex)
  const editingLayer = useDashboardEditorStore((state) => state.activeLayerIndex !== undefined)
  const widget = selectedWidget(configuration, selection)
  const body = useRef<HTMLDivElement>(null)

  const selected = selection?.type === 'widget' ? `widget:${selection.id}` : (selection?.type ?? 'none')
  useEffect(() => {
    if (body.current) body.current.scrollTop = 0
  }, [selected])

  return (
    <Card className="flex h-full min-h-0 flex-col">
      {configuration ? (
        <header className="flex min-h-[45px] flex-none flex-col justify-center border-b px-3 py-2 text-xs">
          {widget ? (
            <WidgetIdentity key={widget.id ?? ''} widget={widget} />
          ) : (
            <span className="font-semibold">
              {selection?.type === 'screen'
                ? editingLayer
                  ? t('canvas.layerTabs.sharedLayers')
                  : t('common.screenNumber', { number: activeScreenIndex + 1 })
                : t('documents.label.dashboard')}
            </span>
          )}
        </header>
      ) : null}
      <div ref={body} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 text-xs">
        {configuration && !selection ? (
          <>
            <DashboardSection configuration={configuration} />
            <ScreenChangesSection configuration={configuration} />
            <TemplateSettingsSection configuration={configuration} />
          </>
        ) : null}
        {configuration && selection?.type === 'screen' ? (
          editingLayer ? (
            <SharedLayerEditor configuration={configuration} />
          ) : (
            <ScreenEditor configuration={configuration} />
          )
        ) : null}
        {configuration && selection?.type === 'widget' && !widget ? (
          <Hint>{t('inspector.widgetInspector.selectAnExistingWidgetOn')}</Hint>
        ) : null}
        {configuration && widget && selection?.type === 'widget' ? (
          <>
            {widget.type === 'bar' ? (
              <BarEditor selection={selection} widget={widget} />
            ) : widget.type === 'arc' ? (
              <ArcEditor selection={selection} widget={widget} />
            ) : widget.type === 'indicator' ? (
              <IndicatorEditor selection={selection} widget={widget} />
            ) : widget.type === 'graph' ? (
              <GraphEditor selection={selection} widget={widget} />
            ) : widget.type === 'image' ? (
              <ImageEditor selection={selection} widget={widget} />
            ) : widget.type === 'track_map' ? (
              <TrackMapEditor selection={selection} widget={widget} />
            ) : widget.type === 'table' ? (
              <TableEditor selection={selection} widget={widget} />
            ) : widget.type === 'shape' ? (
              <ShapeEditor selection={selection} widget={widget} />
            ) : widget.type === 'slot' ? (
              <SlotEditor selection={selection} widget={widget} />
            ) : (
              <TextEditor selection={selection} widget={widget} />
            )}
            {widget.type === 'slot' ? null : (
              <ActionEditor
                configuration={configuration}
                action={widget.action}
                onChange={(action) =>
                  mutateSelectedWidget(selection, (target) => {
                    if (action) target.action = action
                    else delete target.action
                  })
                }
              />
            )}
            <GeometryEditor
              selection={selection}
              type={widget.type}
              placement={completePlacement(widget.placement)}
              zIndex={widget.z_index}
            />
          </>
        ) : null}
      </div>
    </Card>
  )
}

function WidgetIdentity({ widget }: { widget: WidgetConfiguration }): React.JSX.Element {
  const Icon = WIDGET_ICONS[widget.type]
  const id = widget.id ?? ''
  const [draft, setDraft] = useState(id)
  const [rejection, setRejection] = useState<string>()
  const rejected = rejection !== undefined
  const commit = (): void => {
    if (draft.trim() === id) {
      setDraft(id)
      return
    }
    const reason = nameProblem(draft, id)
    if (reason) {
      setRejection(reason)
      return
    }
    if (!renameWidget(id, draft)) setRejection(t('problems.name.rejected'))
  }
  return (
    <div className="relative flex items-center gap-2">
      <Icon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
      <input
        aria-label={t('inspector.widgetInspector.widgetName')}
        value={draft}
        maxLength={WIDGET_ID_CAPACITY - 1}
        className={`h-7 min-w-0 flex-1 rounded-md border bg-background px-2 font-medium text-foreground ${rejected ? 'border-red-500' : ''}`}
        onChange={(event) => {
          setDraft(event.target.value)
          setRejection(undefined)
        }}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === 'Enter') commit()
          if (event.key === 'Escape' && rejected) {
            setDraft(id)
            setRejection(undefined)
          }
        }}
      />
      {rejection ? (
        <p
          role="alert"
          className="absolute left-6 top-full z-10 mt-1 rounded-md border border-red-500/40 bg-popover px-2 py-1 text-red-300 shadow-md"
        >
          {rejection}
        </p>
      ) : null}
      <span className="flex-none text-muted-foreground">{widget.type}</span>
      <InfoHint text={t('inspector.hints.widget.id')} label={t('inspector.widgetInspector.widgetName')} />
    </div>
  )
}
