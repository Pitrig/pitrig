export const BUNDLED = 'src/main/templates/bundled'
export const TEMPLATE_READING = [
  'parseDeviceConfigurationValue',
  'decodeDashboardFile',
  'templateOf',
  'templatePartsOf',
  'parseTemplateDocument'
]

export function openedContent(code, content) {
  return {
    ...content,
    template: code.templateOf(content),
    parts: code.templatePartsOf(content.settings),
    configuration: code.parseDeviceConfigurationValue(content.configuration, 'stored')
  }
}

export async function opened(code, file) {
  if (file.name.endsWith('.pitrigdash')) return openedContent(code, await code.decodeDashboardFile(file.bytes))
  const template = code.parseTemplateDocument(JSON.parse(file.bytes.toString('utf8')))
  const { name, description, configuration } = template
  return { name, ...(description ? { description } : {}), configuration, images: [], fonts: [] }
}
