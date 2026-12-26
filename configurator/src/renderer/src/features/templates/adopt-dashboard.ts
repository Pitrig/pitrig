import { withWidgetIds } from '@shared/configuration-access'
import { mergeDocument } from '@shared/configuration-documents'
import { validateConfigurationDocument } from '@shared/configuration-validate'
import {
  applyBoardTransportDefaults,
  PITRIG_BOARD_IDS,
  type DeviceConfiguration,
  type PitrigBoardId
} from '@shared/device'
import {
  transferConfiguration,
  type LayoutFit,
  type LayoutTransferResult
} from '@shared/layout-transfer'
import {
  bringOwnFields,
  dashboardPartOf,
  withOwnFields,
  withRenamedReads
} from '@shared/own-fields'
import { MAXIMUM_OWN_FIELDS } from '@shared/configuration-schema'
import type { TemplateParts } from '@shared/template-parts'
import { t } from '@shared/ui-text'
import { carryControls } from './carry-controls'

type AdoptedDashboard =
  | {
      ok: true
      configuration: DeviceConfiguration
      settings?: TemplateParts
      report: LayoutTransferResult
    }
  | { ok: false; error: string }

export function adoptDashboard(
  source: DeviceConfiguration,
  target: {
    draft?: DeviceConfiguration
    board?: PitrigBoardId
    display?: { width: number; height: number }
    fit: LayoutFit
  },
  settings?: TemplateParts
): AdoptedDashboard {
  const board = target.board ?? target.draft?.board ?? source.board
  const transferred = transferConfiguration(source, {
    board,
    display: target.display,
    fit: target.fit
  })
  const dashboard = dashboardPartOf(transferred.configuration, settings)
  const brought = bringOwnFields(target.draft, dashboard, { settings })
  if (!brought) return { ok: false, error: t('ownFields.tooMany', { count: MAXIMUM_OWN_FIELDS }) }
  const { part, names } = brought
  const merged = withWidgetIds(
    target.draft
      ? withOwnFields(mergeDocument(target.draft, 'dashboard', part), part.own_fields ?? [])
      : transferred.configuration
  )
  const adopted = applyBoardTransportDefaults(
    target.draft ? carryControls(target.draft, merged) : merged
  )
  const validated = validateConfigurationDocument(adopted, { supportedBoards: PITRIG_BOARD_IDS, rules: 'stored' })
  if (!validated.ok) return { ok: false, error: validated.error }
  return {
    ok: true,
    configuration: validated.configuration,
    settings: withRenamedReads(settings, names),
    report: transferred
  }
}
