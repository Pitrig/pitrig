import { allWidgetsOf } from './configuration-access'
import type { ApplicationConfiguration, SlotPageConfiguration, WidgetConfiguration } from './configuration-schema'
import type { TemplateOption, TemplatePatch } from './template-parts'

type Node = Record<string, unknown> | unknown[]

function setPath(target: Node, path: string, value: unknown): void {
  const keys = path.split('.')
  let node: Node = target
  for (const key of keys.slice(0, -1)) {
    const next = Object.hasOwn(node, key) ? (node as Record<string, unknown>)[key] : undefined
    if (typeof next !== 'object' || next === null) {
      if (value === null) return
      ;(node as Record<string, unknown>)[key] = {}
    }
    node = (node as Record<string, unknown>)[key] as Node
  }
  const last = keys[keys.length - 1]
  if (last === undefined) return
  if (value === null) delete (node as Record<string, unknown>)[last]
  else (node as Record<string, unknown>)[last] = structuredClone(value)
}

function rotateLoop(pages: SlotPageConfiguration[], first: number): SlotPageConfiguration[] {
  const loop = pages.map((page, index) => ({ page, index })).filter(({ page }) => page.in_loop !== false && page.trigger === undefined)
  const start = loop.findIndex(({ index }) => index === first)
  if (start <= 0) return pages
  const rotated = [...loop.slice(start), ...loop.slice(0, start)]
  const result = [...pages]
  rotated.forEach(({ page }, at) => {
    const slot = loop[at]
    if (slot) result[slot.index] = page
  })
  return result
}

export function applyPatch(widget: WidgetConfiguration, patch: TemplatePatch): void {
  if (patch.first_loop_page !== undefined && widget.type === 'slot' && widget.pages) {
    widget.pages = rotateLoop(widget.pages, patch.first_loop_page)
  }
  if (patch.path) setPath(widget as unknown as Node, patch.path, patch.value ?? null)
}

export function applyOptions(
  configuration: ApplicationConfiguration,
  options: TemplateOption[],
  chosen: Record<string, string>
): void {
  const patches = options.flatMap((option) => {
    const choice = option.choices.find((entry) => entry.id === chosen[option.id]) ?? option.choices[0]
    return choice?.patches ?? []
  })
  if (patches.length === 0) return
  const widgets = allWidgetsOf(configuration)
  for (const patch of patches) {
    for (const widget of widgets) {
      if (widget.id === patch.widget) applyPatch(widget, patch)
    }
  }
}
