import { pagesOf, widgetsOf } from '@shared/configuration-access'
import type { WidgetConfiguration } from '@shared/configuration-schema'

export function childrenOf(widget: WidgetConfiguration): WidgetConfiguration[] {
  if (widget.type === 'shape') return widgetsOf(widget)
  if (widget.type === 'slot') return pagesOf(widget).flatMap((page) => widgetsOf(page))
  return []
}

export function heldCount(widget: WidgetConfiguration): number {
  return childrenOf(widget).length
}

export function matchesQuery(widget: WidgetConfiguration, query: string): boolean {
  const needle = query.trim().toLowerCase()
  if (!needle) return true
  if (`${widget.id ?? ''} ${widget.type}`.toLowerCase().includes(needle)) return true
  return childrenOf(widget).some((child) => matchesQuery(child, needle))
}
