import { MAXIMUM_TEMPLATE_FILE_SIZE } from '../../shared/templates'
import { t } from '@shared/ui-text'
import { parseTemplateDocument } from '../templates/template-documents'
import { DashboardFileFormatError, isContainer } from './dashboard-file-container'
import { decodeDashboardFile, type DashboardFileContent } from './dashboard-file-format'

export async function readDashboardFile(bytes: Buffer): Promise<DashboardFileContent> {
  return isContainer(bytes) ? decodeDashboardFile(bytes) : templateContent(bytes)
}

export function isDashboardFile(bytes: Buffer): boolean {
  if (isContainer(bytes)) return true
  const head = bytes.subarray(0, 4096).toString('utf8')
  return /"format"\s*:\s*"(pitrig|simcore)-dashboard-template"/.test(head)
}

function templateContent(bytes: Buffer): DashboardFileContent {
  if (bytes.byteLength > MAXIMUM_TEMPLATE_FILE_SIZE) {
    throw new DashboardFileFormatError('invalid_file', t('share.file.damaged'))
  }
  let value: unknown
  try {
    value = JSON.parse(bytes.toString('utf8'))
  } catch {
    throw new DashboardFileFormatError('invalid_file', t('share.file.damaged'))
  }
  const document = parseTemplateDocument(value)
  return {
    name: document.name,
    ...(document.description ? { description: document.description } : {}),
    configuration: document.configuration,
    images: [],
    fonts: []
  }
}
