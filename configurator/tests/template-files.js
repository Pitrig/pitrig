import { currentFiles, firstCommitAdding, releasedFiles } from './previous-release.js'

export const BUNDLED = 'src/main/templates/bundled'
export const TEST_CONFIGURATIONS = 'tests/configurations'
const PICTURES = 'devkit-led-pictures.json'
export const TEMPLATE_READING = [
  'parseDeviceConfigurationValue',
  'decodeDashboardFile',
  'templateOf',
  'templatePartsOf',
  'parseTemplateDocument'
]

export function releasedConfigurations(tag) {
  const own = releasedFiles(tag, TEST_CONFIGURATIONS)
  if (own.length > 0) return own
  const first = firstCommitAdding(TEST_CONFIGURATIONS)
  const borrowed = first ? releasedFiles(first, TEST_CONFIGURATIONS) : currentFiles(TEST_CONFIGURATIONS)
  return borrowed.map((file) => ({ ...file, borrowed: true }))
}

export function releasedTemplates(tag) {
  return [...releasedFiles(tag, BUNDLED), ...releasedConfigurations(tag)]
}

function onFullPanels({ bytes }) {
  const template = JSON.parse(bytes.toString('utf8'))
  const [panel] = template.configuration.hardware
  const sprites = panel.sprites.slice(0, 8).map((picture) => ({
    ...picture,
    width: 16,
    height: 16,
    frame_count: 4,
    pixels: picture.pixels.repeat(256)
  }))
  template.configuration.hardware = [4, 5, 6, 7].map((pin) => ({
    ...panel,
    id: `panel ${pin}`,
    pin,
    width: 16,
    height: 16,
    sprites,
    effects: panel.effects.slice(0, 8)
  }))
  return { name: 'four panels of full pictures', bytes: Buffer.from(JSON.stringify(template)) }
}

export function currentTemplates() {
  const files = [BUNDLED, TEST_CONFIGURATIONS].flatMap((folder) => currentFiles(folder))
  return [...files, onFullPanels(files.find(({ name }) => name === PICTURES))]
}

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
