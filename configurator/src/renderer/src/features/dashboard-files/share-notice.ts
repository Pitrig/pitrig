import { kilobytes } from '@shared/byte-size'
import type { DashboardShareSaveValue } from '@shared/dashboard-files'
import { t } from '@shared/ui-text'

export function sharedFileNotice(value: DashboardShareSaveValue): string {
  const missing = [...(value.missingImages ?? []), ...(value.missingFonts ?? [])]
  return [
    t('share.dialog.saved', {
      fileName: value.fileName ?? '',
      size: kilobytes(value.bytes ?? 0)
    }),
    missing.length > 0 ? t('share.dialog.savedWithout', { names: missing.join(', ') }) : ''
  ]
    .join(' ')
    .trim()
}
