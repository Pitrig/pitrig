import { screensOf } from '@shared/configuration-access'
import { type WidgetConfiguration } from '@shared/configuration-schema'
import { validateConfigurationDocument } from '@shared/configuration-validate'
import { BOARD_PROFILES, type DeviceConfiguration } from '@shared/device'
import { widgetsPartOf } from '@shared/own-fields'
import { bringWidgets } from './bring-widgets'
import { copiedWidgets, keepCopied, type CopiedWidgets } from './copied-widgets'
import { findWidget } from './document'
import { mutateDraftConfiguration } from '@/features/device/draft/mutate-draft'
import { absolutePlacement } from './document-geometry'
import type { WidgetSelection } from './store'
import { insertWidget, offsetWidget, pasteTarget } from './widgets'
import { useDraftStore } from '@/features/device/draft/draft-store'

let writtenText: string | undefined
let pastedKey: string | undefined
let pasteSteps = 0
let pastedIds: string[] = []

export async function copyWidgets(
  configuration: DeviceConfiguration | undefined,
  ids: readonly string[]
): Promise<boolean> {
  if (!configuration) return false
  const lifted = ids
    .map((id) => liftWidget(configuration, id))
    .filter((widget): widget is WidgetConfiguration => widget !== undefined)
  if (lifted.length === 0) return false
  const { own_fields: fields } = widgetsPartOf(configuration.board, lifted, configuration.own_fields)
  const copied = structuredClone({ widgets: lifted, ...(fields ? { own_fields: fields } : {}) })
  keepCopied(copied)
  pastedKey = undefined
  writtenText = JSON.stringify(fields ? copied : lifted.length === 1 ? lifted[0] : lifted, null, 2)
  try {
    await navigator.clipboard.writeText(writtenText)
  } catch {
  }
  return true
}

export async function pasteWidget(
  display: { width: number; height: number }
): Promise<WidgetSelection | undefined> {
  const copied = await clipboardWidgets()
  if (!copied || copied.widgets.length === 0) return undefined
  const { widgets } = copied
  const key = JSON.stringify(widgets)
  const again = key === pastedKey
  pasteSteps = again ? pasteSteps + 1 : 1
  pastedKey = key
  const own = new Set([...widgets.map(({ id }) => id), ...(again ? pastedIds : [])])
  pastedIds = []
  let added: WidgetSelection | undefined
  mutateDraftConfiguration((configuration) => {
    const into = pasteTarget(configuration, own)
    for (const widget of bringWidgets(configuration, copied)) {
      const pasted = insertWidget(configuration, offsetWidget(widget, display, pasteSteps), into)
      if (pasted?.type !== 'widget') continue
      pastedIds.push(pasted.id)
      added = pasted
    }
    return added !== undefined
  })
  return added
}

function liftWidget(
  configuration: DeviceConfiguration,
  id: string
): WidgetConfiguration | undefined {
  const widget = findWidget(configuration, id)?.widget
  if (!widget) return undefined
  const box = absolutePlacement(configuration, id)
  return box ? { ...widget, placement: box } : widget
}

async function clipboardWidgets(): Promise<CopiedWidgets | undefined> {
  let text: string
  try {
    text = await navigator.clipboard.readText()
  } catch {
    return copiedWidgets()
  }
  if (text === writtenText) return copiedWidgets()
  let value: unknown
  try {
    value = JSON.parse(text)
  } catch {
    return copiedWidgets()
  }
  const copied = copiedParts(value)
  return isPasteable(copied) ? (copied as CopiedWidgets) : copiedWidgets()
}

interface CopiedParts {
  widgets: readonly unknown[]
  own_fields?: unknown
}

function copiedParts(value: unknown): CopiedParts {
  if (Array.isArray(value)) return { widgets: value }
  const parts = value as (Partial<CopiedParts> & { type?: unknown }) | null
  const isWidget = parts?.type !== undefined
  return !isWidget && Array.isArray(parts?.widgets)
    ? { ...parts, widgets: parts.widgets }
    : { widgets: [value] }
}

function isPasteable({ widgets, own_fields: fields }: CopiedParts): boolean {
  if (widgets.length === 0) return false
  if (
    widgets.some(
      (widget) => typeof widget !== 'object' || widget === null || Array.isArray(widget)
    )
  ) {
    return false
  }
  const draft = useDraftStore.getState().draft
  if (!draft) return false
  const named = screensOf(draft).map((screen, index) => screen.id ?? `screen${index + 1}`)
  const ids = named.length > 0 ? named : ['screen1']
  const probe = {
    board: draft.board,
    dashboard: {
      screens: ids.map((id, index) => (index === 0 ? { id, widgets } : { id }))
    },
    ...(fields === undefined ? {} : { own_fields: fields })
  }
  return validateConfigurationDocument(probe, {
    supportedBoards: Object.keys(BOARD_PROFILES),
    rules: 'stored'
  }).ok
}
