import { kilobytes } from '@shared/byte-size'
import { MAXIMUM_DASHBOARD_FILE_FONTS, type DashboardShareSaveValue } from '@shared/dashboard-files'
import { MAXIMUM_IMAGES } from '@shared/image-assets'
import { t } from '@shared/ui-text'

export function sharedFileNotice(value: DashboardShareSaveValue): string {
  const missing = [...(value.missingImages ?? []), ...(value.missingFonts ?? [])]
  const leftOut = value.leftOut ?? []
  return [
    t('share.dialog.saved', {
      fileName: value.fileName ?? '',
      size: kilobytes(value.bytes ?? 0)
    }),
    missing.length > 0 ? t('share.dialog.savedWithout', { names: missing.join(', ') }) : '',
    leftOut.length > 0
      ? t('share.dialog.savedLeftOut', {
          names: leftOut.join(', '),
          fonts: MAXIMUM_DASHBOARD_FILE_FONTS,
          images: MAXIMUM_IMAGES
        })
      : ''
  ]
    .join(' ')
    .trim()
}
