import { arrayOf, screensOf, widgetsOf } from '@shared/configuration-access'
import {
  MAXIMUM_OWN_FIELDS,
  type OwnField,
  type WidgetConfiguration
} from '@shared/configuration-schema'
import type { DeviceConfiguration } from '@shared/device'
import { bringOwnFields, widgetsPartOf } from '@shared/own-fields'
import { t } from '@shared/ui-text'
import { showNotice } from '@/features/notices/notice-store'
import { closedOwnIds, takenInDraft } from '@/features/own-fields/own-field-draft'
import { isFromThisDraft, type CopiedWidgets } from './copied-widgets'

function asNowIn(
  { own_fields: now }: DeviceConfiguration,
  copied: CopiedWidgets
): OwnField[] | undefined {
  const { own_fields: fields } = copied
  if (!isFromThisDraft(copied)) return fields
  return fields?.map((field) => arrayOf(now).find(({ id }) => id === field.id) ?? field)
}

export function bringWidgets(
  configuration: DeviceConfiguration,
  copied: CopiedWidgets
): WidgetConfiguration[] {
  const part = widgetsPartOf(configuration.board, copied.widgets, asNowIn(configuration, copied))
  const held = isFromThisDraft(copied) ? takenInDraft(configuration) : closedOwnIds(configuration)
  const brought = bringOwnFields(configuration, part, { held })
  if (!brought) {
    showNotice({
      source: 'editor.own-fields',
      kind: 'error',
      title: t('ownFields.tooMany', { count: MAXIMUM_OWN_FIELDS })
    })
    return []
  }
  if (brought.part.own_fields) configuration.own_fields = brought.part.own_fields
  return widgetsOf(screensOf(brought.part)[0])
}
