import { allWidgetsOf, descendantsOf, widgetsOf } from './configuration-access'
import type {
  ApplicationConfiguration,
  FontSpec,
  WidgetConfiguration
} from './configuration-schema'
import {
  documentFamilyIds,
  documentImageIds,
  renameWidgetAssets,
  type AssetRenames
} from './document-assets'
import { fontPlacesOf, fontsOfWidget } from './document-fonts'
import { jsonWeight } from './json-weight'
import { applyPatch } from './template-options'
import type { TemplateParts, TemplatePatch } from './template-parts'
import { t } from './ui-text'

export interface AssetIds {
  images: string[]
  fonts: string[]
}

interface PatchedWidget {
  patches: TemplatePatch[]
  before: WidgetConfiguration
  after: WidgetConfiguration
}

const MAXIMUM_PATCH_WORK = 20_000_000

function partWidgets(parts: TemplateParts): WidgetConfiguration[] {
  const pages = [
    ...parts.pages.map((part) => part.page),
    ...parts.alerts.flatMap((part) => part.pages)
  ]
  return pages.flatMap((page) => widgetsOf(page).flatMap(descendantsOf))
}

function groupedBy<Entry, Key>(
  entries: readonly Entry[],
  keyOf: (entry: Entry) => Key
): Map<Key, Entry[]> {
  const groups = new Map<Key, Entry[]>()
  for (const entry of entries) {
    const group = groups.get(keyOf(entry))
    if (group) group.push(entry)
    else groups.set(keyOf(entry), [entry])
  }
  return groups
}

function patchWork(before: number, patches: readonly TemplatePatch[]): number {
  const size = patches.reduce((sum, patch) => sum + jsonWeight(patch.path) + jsonWeight(patch.value), before)
  const rotations = patches.filter((patch) => patch.first_loop_page !== undefined).length
  return size * (1 + rotations)
}

function visitPatchedWidgets(
  configuration: ApplicationConfiguration,
  parts: TemplateParts,
  visit: (patched: PatchedWidget) => void
): void {
  let work = jsonWeight(parts)
  const widgets = groupedBy(
    [...allWidgetsOf(configuration), ...partWidgets(parts)],
    (widget) => widget.id
  )
  for (const choice of (parts.options ?? []).flatMap((option) => option.choices)) {
    for (const [id, patches] of groupedBy(choice.patches, (patch) => patch.widget)) {
      for (const before of widgets.get(id) ?? []) {
        work += patchWork(jsonWeight(before), patches)
        if (work > MAXIMUM_PATCH_WORK) throw new Error(t('share.file.damaged'))
        const after = structuredClone(before)
        for (const patch of patches) applyPatch(after, patch)
        visit({ patches, before, after })
      }
    }
  }
}

function familiesOf(fonts: readonly (FontSpec | undefined)[]): string[] {
  return fonts
    .flatMap((font) => [font?.family, font?.fallback])
    .filter((family): family is string => typeof family === 'string' && family !== '')
}

function namedFamilies(widget: WidgetConfiguration): string[] {
  return familiesOf(
    descendantsOf(widget).flatMap((entry) => fontPlacesOf(entry).map(({ font }) => font))
  )
}

function changedFamilies({ before, after }: PatchedWidget): string[] {
  const known = new Set(namedFamilies(before))
  return namedFamilies(after).filter((family) => !known.has(family))
}

export function templateAssetIds(
  configuration: ApplicationConfiguration,
  parts: TemplateParts | undefined
): AssetIds {
  const images = new Set(documentImageIds(configuration))
  const fonts = new Set(documentFamilyIds(configuration))
  const collect = (widget: WidgetConfiguration): void => {
    if (widget.type === 'image' && typeof widget.image === 'string' && widget.image) images.add(widget.image)
    for (const family of familiesOf(fontsOfWidget(widget))) fonts.add(family)
  }
  if (parts) {
    visitPatchedWidgets(configuration, parts, (patched) => {
      descendantsOf(patched.after).forEach(collect)
      for (const family of changedFamilies(patched)) fonts.add(family)
    })
    partWidgets(parts).forEach(collect)
  }
  return { images: [...images].sort(), fonts: [...fonts].sort() }
}

export function templateAssetTiers(
  configuration: ApplicationConfiguration,
  parts: TemplateParts | undefined
): AssetIds[] {
  const base = templateAssetIds(configuration, undefined)
  if (!parts) return [base]
  const pages = templateAssetIds(configuration, { ...parts, options: [] })
  return [base, pages, templateAssetIds(configuration, parts)]
}

export function renameTemplateParts(
  configuration: ApplicationConfiguration,
  parts: TemplateParts,
  renames: AssetRenames
): TemplateParts {
  if (renames.images.size === 0 && renames.fonts.size === 0) return parts
  const copy = structuredClone(parts)
  const renamed = new Map<TemplatePatch, unknown>()
  visitPatchedWidgets(configuration, copy, ({ patches, after }) => {
    for (const widget of descendantsOf(after)) renameWidgetAssets(widget, renames)
    for (const patch of new Map(patches.map((entry) => [entry.path, entry])).values()) {
      if (!patch.path || patch.value === undefined || patch.value === null) continue
      renamed.set(patch, valueAt(after, patch.path) ?? patch.value)
    }
  })
  for (const [patch, value] of renamed) patch.value = value
  for (const widget of partWidgets(copy)) renameWidgetAssets(widget, renames)
  return copy
}

function valueAt(source: unknown, path: string): unknown {
  return path
    .split('.')
    .reduce<unknown>(
      (value, step) =>
        typeof value === 'object' && value !== null && Object.hasOwn(value, step)
          ? (value as Record<string, unknown>)[step]
          : undefined,
      source
    )
}
