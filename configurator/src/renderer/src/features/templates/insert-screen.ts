import { freshWidgetIds, layersOf, screensOf, screenWidgetsOf, widgetsOf } from '@shared/configuration-access'
import { MAXIMUM_OWN_FIELDS, MAXIMUM_SCREENS } from '@shared/configuration-schema'
import type { ScreenConfiguration } from '@shared/configuration-schema'
import { validateConfigurationDocument } from '@shared/configuration-validate'
import { PITRIG_BOARD_IDS, type DeviceConfiguration } from '@shared/device'
import { transferConfiguration, type LayoutFit } from '@shared/layout-transfer'
import { bringOwnFields, withOwnFields, withOwnFieldsRead } from '@shared/own-fields'
import { freeScreenId } from '@/features/configuration/dashboard-editor'
import { redirectScreenActions } from '@/features/configuration/editor/references'
import { useDraftStore } from '@/features/device/draft/draft-store'
import { closedOwnIds } from '@/features/own-fields/own-field-draft'
import { t } from '@shared/ui-text'
import { importedLayers } from './insert-layers'

export function insertScreensFromDocument(
  source: DeviceConfiguration,
  screenIndices: readonly number[],
  target: { board: DeviceConfiguration['board']; fit: LayoutFit }
): { ok: true; index: number } | { ok: false; error: string } {
  const draft = useDraftStore.getState().draft
  if (!draft) return { ok: false, error: t('templates.insertScreen.thereIsNoDashboardTo') }

  const existing = screensOf(draft)
  const screens = existing.length > 0 ? existing : [{ id: 'screen1' } as ScreenConfiguration]
  if (screens.length + screenIndices.length > MAXIMUM_SCREENS) {
    return {
      ok: false,
      error: t('templates.insertScreen.aDashboardHoldsAtMost', { maximum: MAXIMUM_SCREENS })
    }
  }

  const transferred = transferConfiguration(source, { board: target.board, fit: target.fit })
  const imported = screensOf(transferred.configuration)
  const taken: ScreenConfiguration[] = []
  for (const index of screenIndices) {
    const screen = imported[index]
    if (!screen) return { ok: false, error: t('templates.insertScreen.thatDashboardHasNoSuch') }
    taken.push(screen)
  }

  const renamed = new Map<string, string>()
  const added: ScreenConfiguration[] = []
  for (const screen of taken) {
    const copy = structuredClone(screen)
    const id = freeScreenId([...screens, ...added], draft)
    if (copy.id !== undefined) renamed.set(copy.id, id)
    copy.id = id
    copy.widgets = widgetsOf(copy).map((widget) => freshWidgetIds(structuredClone(widget)))
    added.push(copy)
  }

  const existingLayers = layersOf(draft)
  const takenIds = new Set(
    [...screens, ...added, ...existingLayers].flatMap((surface) => (surface.id ? [surface.id] : []))
  )
  const layers = importedLayers(transferred.configuration, existingLayers, added, renamed, takenIds)
  redirectScreenActions([...added, ...layers].flatMap(screenWidgetsOf), (screen) =>
    screen === undefined ? undefined : renamed.get(screen)
  )
  const { labels: offeredLabels = [] } = transferred.configuration.dashboard ?? {}
  const insertion = withOwnFieldsRead<DeviceConfiguration>(
    { board: draft.board, dashboard: { screens: added, shared_layers: layers, labels: offeredLabels } },
    source.own_fields
  )
  const brought = bringOwnFields(draft, insertion, { held: closedOwnIds(draft) })?.part
  if (!brought) {
    return { ok: false, error: t('ownFields.tooMany', { count: MAXIMUM_OWN_FIELDS }) }
  }
  const sharedLayers = [...existingLayers, ...(brought.dashboard?.shared_layers ?? [])]
  const labels = [...(draft.dashboard?.labels ?? [])]
  for (const set of brought.dashboard?.labels ?? []) {
    if (!labels.some((own) => own.field === set.field)) labels.push(set)
  }
  const candidate: DeviceConfiguration = {
    ...withOwnFields(draft, brought.own_fields ?? []),
    dashboard: {
      ...draft.dashboard,
      screens: [...screens, ...screensOf(brought)],
      ...(sharedLayers.length > 0 ? { shared_layers: sharedLayers } : {}),
      ...(labels.length > 0 ? { labels } : {})
    }
  }

  const validated = validateConfigurationDocument(candidate, {
    supportedBoards: PITRIG_BOARD_IDS,
    rules: 'stored'
  })
  if (!validated.ok) {
    return {
      ok: false,
      error: t('templates.insertScreen.thatScreenWouldNotBe', { error: validated.error })
    }
  }
  useDraftStore.getState().setDraft(validated.configuration)
  return { ok: true, index: screens.length }
}
