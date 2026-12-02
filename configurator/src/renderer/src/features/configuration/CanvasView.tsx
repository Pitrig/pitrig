import { ColumnResizer, RowResizer } from '@/app/PanelResizer'
import { DisplayPreview } from '@/features/configuration/preview/DisplayPreview'
import { ChoiceBanner } from '@/features/configuration/settings/ChoiceBanner'
import { LayersPanel } from '@/features/configuration/LayersPanel'
import { WidgetInspector } from '@/features/configuration/inspector/WidgetInspector'
import { useEditorPanelStore } from '@/features/configuration/editor/panel-store'

export function CanvasView(): React.JSX.Element {
  const inspectorWidth = useEditorPanelStore((state) => state.inspectorWidth)
  const layersHeight = useEditorPanelStore((state) => state.layersHeight)

  return (
    <div className="grid min-h-0 min-w-0 flex-1 grid-cols-[minmax(0,1fr)_auto] overflow-hidden">
      <section className="flex min-h-0 min-w-0 flex-col gap-2 overflow-hidden bg-muted/30 p-3">
        <ChoiceBanner />
        <div className="flex min-h-0 min-w-0 flex-1 justify-center">
          <DisplayPreview />
        </div>
      </section>

      <div className="flex min-h-0" style={{ width: inspectorWidth }}>
        <ColumnResizer />
        <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-2 border-l p-3">
          <div
            className={`min-h-0 ${layersHeight > 0 ? 'flex-none' : 'flex-[2_1_0%]'}`}
            style={layersHeight > 0 ? { height: layersHeight } : undefined}
          >
            <LayersPanel />
          </div>
          <RowResizer />
          <div className={`min-h-0 ${layersHeight > 0 ? 'flex-1' : 'flex-[3_1_0%]'}`}>
            <WidgetInspector />
          </div>
        </div>
      </div>
    </div>
  )
}
