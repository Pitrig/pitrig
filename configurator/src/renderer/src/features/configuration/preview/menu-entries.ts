import { isContainer, widgetsOf } from '@shared/configuration-access'
import type { WidgetConfiguration } from '@shared/configuration-schema'
import type { DeviceConfiguration, DisplayDescriptor } from '@shared/device'
import { copySelection, deleteSelection, duplicateSelection, findWidget, insertionRefusal, pasteWidget, parentContainerId, restackOrder, restackWidget, selectAll, unwrapShape, useDashboardEditorStore, wrapInShape } from '../dashboard-editor'
import type { CanvasTool } from '../editor/store'
import { useSnapStore } from '../editor/snap-store'
import { useTemplatesStore } from '@/features/templates/templates-store'
import { useInsertScreenStore } from '@/features/templates/insert-screen-store'
import { copyStyle, hasCopiedStyle, pasteStyle } from '../editor/widget-style'
import { createWidget, defaultToolBox } from './widget-creation'
import { surfaceMoveEntries } from './layer-menu-entries'
import { useDraftStore } from '@/features/device/draft/draft-store'
import { withEditGroup } from '@/features/device/edit-group'
import { t } from '@shared/ui-text'

export type MenuEntry =
  | { kind: 'item'; label: string; hint?: string; disabled?: boolean; run: () => void }
  | { kind: 'toggle'; label: string; hint?: string; checked: boolean; run: () => void }
  | { kind: 'submenu'; label: string; items: MenuEntry[] }
  | { kind: 'separator' }

const ADDABLE: { label: string; tool: Exclude<CanvasTool, 'select'> }[] = [
  { label: t('modules.effectEditor.text'), tool: 'text' },
  { label: t('inspector.indicatorEditor.shape'), tool: 'shape' },
  { label: t('inspector.gaugeEditors.bar'), tool: 'bar' },
  { label: t('inspector.gaugeEditors.arc'), tool: 'arc' },
  { label: t('canvas.toolPalette.lights'), tool: 'indicator' },
  { label: t('canvas.toolPalette.graph'), tool: 'graph' },
  { label: t('canvas.toolPalette.image'), tool: 'image' },
  { label: t('canvas.toolPalette.trackMap'), tool: 'track_map' },
  { label: t('canvas.toolPalette.slot'), tool: 'slot' },
  { label: t('canvas.toolPalette.tapZone'), tool: 'tap_zone' }
]

interface MenuTarget {
  widgetId: string
  ids: readonly string[]
  widget: WidgetConfiguration | undefined
  configuration: DeviceConfiguration | undefined
  counted: (label: string) => string
}

function clipboardEntries(
  { ids, widget, counted }: MenuTarget,
  display: { width: number; height: number }
): MenuEntry[] {
  const { select } = useDashboardEditorStore.getState()
  return [
    {
      kind: 'item',
      label: counted(t('canvas.displayPreview.duplicate')),
      hint: t('shortcuts.cmdCtrlD'),
      run: () => duplicateSelection(ids, display)
    },
    {
      kind: 'item',
      label: t('canvas.menuEntries.copy'),
      hint: t('shortcuts.cmdCtrlC'),
      run: () => copySelection(ids)
    },
    {
      kind: 'item',
      label: t('canvas.menuEntries.paste'),
      hint: t('shortcuts.cmdCtrlV'),
      run: () => void pasteWidget(display).then((added) => added && select(added))
    },
    {
      kind: 'item',
      label: t('canvas.menuEntries.copyStyle'),
      hint: t('shortcuts.cmdCtrlAltC'),
      run: () => void copyStyle(widget)
    },
    {
      kind: 'item',
      label: t('canvas.menuEntries.pasteStyle'),
      hint: t('shortcuts.cmdCtrlAltV'),
      disabled: !hasCopiedStyle(),
      run: () => void pasteStyle(ids)
    }
  ]
}

function containerEntries({ widgetId, ids, widget, configuration, counted }: MenuTarget): MenuEntry[] {
  const editor = useDashboardEditorStore.getState()
  const unwrapCandidate =
    widget?.type === 'shape'
      ? widgetId
      : parentContainerId(configuration, { type: 'widget', id: widgetId })
  const unwrapTarget =
    unwrapCandidate === undefined ? undefined : findWidget(configuration, unwrapCandidate)?.widget
  const unwrappable =
    unwrapTarget?.type === 'shape' && widgetsOf(unwrapTarget).length > 0
      ? unwrapCandidate
      : undefined
  return [
    {
      kind: 'item',
      label: counted(t('canvas.menuEntries.wrapInAContainer')),
      hint: t('shortcuts.cmdCtrlG'),
      run: () => {
        const created = wrapInShape(ids)
        if (created) editor.select({ type: 'widget', id: created })
      }
    },
    {
      kind: 'item',
      label: t('canvas.menuEntries.unwrapTheContainer'),
      hint: t('shortcuts.shiftCmdCtrlG'),
      disabled: unwrappable === undefined,
      run: () => {
        if (!unwrappable) return
        const released = unwrapShape(unwrappable)
        if (released.length > 0) editor.selectMany(released)
      }
    }
  ]
}

function stackEntries({ ids, configuration }: MenuTarget): MenuEntry[] {
  const restack = (move: Parameters<typeof restackWidget>[1]): void => {
    withEditGroup(() => {
      for (const id of restackOrder(configuration, ids, move)) restackWidget(id, move)
    })
  }
  return [
    { kind: 'item', label: t('canvas.menuEntries.bringToFront'), hint: t('shortcuts.cmdCtrlForward'), run: () => restack('front') },
    { kind: 'item', label: t('canvas.menuEntries.bringForward'), run: () => restack('forward') },
    { kind: 'item', label: t('canvas.menuEntries.sendBackward'), run: () => restack('backward') },
    { kind: 'item', label: t('canvas.menuEntries.sendToBack'), hint: t('shortcuts.cmdCtrl'), run: () => restack('back') }
  ]
}

function stateEntries({ widgetId, ids }: MenuTarget): MenuEntry[] {
  const editor = useDashboardEditorStore.getState()
  return [
    {
      kind: 'toggle',
      label: t('canvas.menuEntries.locked'),
      hint: t('shortcuts.cmdCtrlL'),
      checked: Boolean(editor.locked[widgetId]),
      run: () => {
        const next = !editor.locked[widgetId]
        for (const id of ids) {
          if (Boolean(editor.locked[id]) !== next) editor.toggleLocked(id)
        }
      }
    },
    {
      kind: 'toggle',
      label: t('canvas.menuEntries.hiddenWhileEditing'),
      checked: Boolean(editor.hidden[widgetId]),
      run: () => {
        const next = !editor.hidden[widgetId]
        for (const id of ids) {
          if (Boolean(editor.hidden[id]) !== next) editor.toggleHidden(id)
        }
      }
    }
  ]
}

export function widgetMenuEntries(
  widgetId: string,
  display: { width: number; height: number },
  options: { onRename?: () => void } = {}
): MenuEntry[] {
  const editor = useDashboardEditorStore.getState()
  const configuration = useDraftStore.getState().draft
  const ids = editor.selectedIds.includes(widgetId) ? editor.selectedIds : [widgetId]
  const widget = findWidget(configuration, widgetId)?.widget
  const counted = (label: string): string => (ids.length > 1 ? `${label} (${ids.length})` : label)
  const target: MenuTarget = { widgetId, ids, widget, configuration, counted }
  return [
    ...clipboardEntries(target, display),
    { kind: 'separator' },
    ...containerEntries(target),
    ...surfaceMoveEntries(configuration, ids),
    { kind: 'separator' },
    ...stackEntries(target),
    { kind: 'separator' },
    ...stateEntries(target),
    ...(widget !== undefined && isContainer(widget)
      ? ([
          {
            kind: 'item',
            label: t('canvas.menuEntries.workInsideIt'),
            hint: t('shortcuts.doubleClick'),
            run: () => editor.setDrillIn(widgetId)
          }
        ] as MenuEntry[])
      : []),
    ...(options.onRename
      ? ([{ kind: 'item', label: t('canvas.menuEntries.rename'), run: options.onRename } as MenuEntry])
      : []),
    { kind: 'separator' },
    {
      kind: 'item',
      label: counted(t('common.delete')),
      hint: t('shortcuts.del'),
      run: () => deleteSelection(ids)
    }
  ]
}

export function screenMenuEntries(
  display: DisplayDescriptor,
  at: { x: number; y: number } | undefined
): MenuEntry[] {
  const editor = useDashboardEditorStore.getState()
  const snap = useSnapStore.getState()
  const configuration = useDraftStore.getState().draft
  const widgets = useTemplatesStore.getState().library?.widgets ?? []
  const point = at ?? { x: display.width / 2, y: display.height / 2 }
  return [
    {
      kind: 'submenu',
      label: t('canvas.menuEntries.add'),
      items: ADDABLE.map(({ label, tool }) => ({
        kind: 'item' as const,
        label,
        run: () => {
          const added = createWidget(tool, display, {
            placement: defaultToolBox(tool, point, display)
          })
          if (added) editor.select(added)
        }
      }))
    },
    {
      kind: 'submenu',
      label: t('canvas.menuEntries.insertWidget'),
      items:
        widgets.length > 0
          ? widgets.map((entry) => {
              const refused = configuration
                ? insertionRefusal(configuration, entry.widget)
                : undefined
              return {
                kind: 'item' as const,
                label: entry.name,
                hint:
                  refused ??
                  t('canvas.menuEntries.widthHeight', { width: entry.width, height: entry.height }),
                disabled: refused !== undefined,
                run: () => editor.beginInsert({ widget: entry.widget, own_fields: entry.own_fields, label: entry.name })
              }
            })
          : [{ kind: 'item' as const, label: t('canvas.menuEntries.theWidgetLibraryIsEmpty'), disabled: true, run: () => {} }]
    },
    {
      kind: 'item',
      label: t('canvas.menuEntries.insertScreen'),
      hint: t('canvas.menuEntries.fromASavedDashboard'),
      run: () => useInsertScreenStore.getState().openPicker()
    },
    { kind: 'separator' },
    {
      kind: 'item',
      label: t('canvas.menuEntries.paste'),
      hint: t('shortcuts.cmdCtrlV'),
      run: () => void pasteWidget(display).then((added) => added && editor.select(added))
    },
    {
      kind: 'item',
      label: t('canvas.menuEntries.selectAllOnThisScreen'),
      hint: t('shortcuts.cmdCtrlA'),
      run: () => selectAll(configuration)
    },
    { kind: 'separator' },
    {
      kind: 'toggle',
      label: t('canvas.menuEntries.snapToGrid'),
      checked: snap.snapToGrid,
      run: () => snap.setSnap({ snapToGrid: !snap.snapToGrid })
    },
    {
      kind: 'toggle',
      label: t('canvas.menuEntries.snapToWidgets'),
      checked: snap.snapToWidgets,
      run: () => snap.setSnap({ snapToWidgets: !snap.snapToWidgets })
    },
    {
      kind: 'toggle',
      label: t('canvas.menuEntries.snapToEqualGaps'),
      checked: snap.snapToSpacing,
      run: () => snap.setSnap({ snapToSpacing: !snap.snapToSpacing })
    },
    {
      kind: 'toggle',
      label: t('canvas.menuEntries.resizingScalesContents'),
      checked: snap.scaleContents,
      run: () => snap.toggleScaleContents()
    }
  ]
}
