import { t } from '../../shared/ui-text'

const TEXTS: Readonly<Record<string, () => string>> = {
  ENOENT: () => t('configs.configurationFileService.noFolder'),
  ENOTDIR: () => t('configs.configurationFileService.noFolder'),
  EACCES: () => t('configs.configurationFileService.notAllowed'),
  EPERM: () => t('configs.configurationFileService.notAllowed'),
  EROFS: () => t('configs.configurationFileService.notAllowed'),
  ENOSPC: () => t('configs.configurationFileService.diskFull')
}

export function writeErrorText(error: unknown): string {
  const code = (error as NodeJS.ErrnoException | undefined)?.code ?? ''
  return (TEXTS[code] ?? (() => t('configs.configurationFileService.notWritten')))()
}
