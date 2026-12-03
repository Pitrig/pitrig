export {
  MAXIMUM_ARC_WIDGETS,
  MAXIMUM_BAR_WIDGETS,
  MAXIMUM_GRAPH_WIDGETS,
  MAXIMUM_SCREENS,
  MAXIMUM_IMAGE_WIDGETS,
  MAXIMUM_INDICATOR_WIDGETS,
  MAXIMUM_SHAPE_WIDGETS,
  MAXIMUM_SLOT_PAGES,
  MAXIMUM_SLOT_WIDGETS,
  MAXIMUM_TEXT_WIDGETS,
  MAXIMUM_TRACK_MAP_WIDGETS
} from '@shared/configuration-schema'

export type { WidgetSelection } from './editor/store'
export { MAXIMUM_ZOOM, MINIMUM_ZOOM, useDashboardEditorStore } from './editor/store'
export type { WidgetLocation } from './editor/document'
export { activeScreen, activeSurfaceIndex, ancestorsOf, findWidget, mutateDraftConfiguration, mutateSelectedWidget, parentContainerId, parentOf, selectedWidget, selectionTarget, slotPagesAt, widgetArrayOf } from './editor/document'
export { absolutePlacement, absolutePlacements, completePlacement, parentOffset, writePlacement } from './editor/document-geometry'
export { addScreen, deleteScreen, ensureScreen, freeScreenId, moveScreen, mutateActiveScreen } from './editor/screens'
export { insertionRefusal } from './editor/capacity'
export { DEFAULT_CAPTION_FONT_SIZE_PX, DEFAULT_IMAGE_FRAME_MS, DEFAULT_WIDGET_FONT_SIZE_PX, NEW_GRAPH_BINDING, NEW_WIDGET_SIZE, actionCount, addTapZone, addWidget, applyFontFamilyToDashboard, deleteWidget, draftFontFamily, draftValueFont, duplicateWidget, insertWidget, offsetWidget } from './editor/widgets'
export { addSlotPage, deleteSlotPage, mutateSlotPage } from './editor/slots'
export type { SlotChoice } from './editor/controls'
export { addRule, changeRule, controlsOf, ensureControls, removeBindingsOf, removeRule, screenIdsOf, setHomeAfter, setHomeScreen, setRuleTrigger, setSwitchSlot, slotChoicesOf, tidyControls } from './editor/controls'
export { copyWidget, pasteWidget } from './editor/clipboard'
export type { AlignmentEdge } from './editor/alignment'
export { alignWidgets, distributeWidgets } from './editor/alignment'
export { unwrapShape, wrapInShape } from './editor/grouping'
export type { DropRelation } from './editor/reparent'
export { canMoveWidget, canMoveWidgetInto, moveWidget, moveWidgetInto } from './editor/reparent'
export type { StackMove } from './editor/stacking'
export { restackOrder, restackWidget, stackRankOf } from './editor/stacking'
export { renameScreen, renameWidget } from './editor/naming'
export { addSharedLayer, deleteSharedLayer, moveWidgetsToSurface, renameSharedLayer, setLayerOffset, showLayerOnScreen } from './editor/shared-layers'
export { dashboardPalette } from './editor/palette'
