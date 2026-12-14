import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { after, before, describe, test } from 'node:test'
import {
  configuratorCode,
  currentFiles,
  previousReleaseTag,
  releasedConfigurator,
  releasedFiles
} from './previous-release.js'

const BUNDLED = 'src/main/templates/bundled'
const OPENING = [
  'parseDeviceConfigurationValue',
  'parseDeviceConfigurationJson',
  'NewerConfigurationError',
  'decodeDashboardFile',
  'encodeDashboardFile',
  'templateOf',
  'templatePartsOf',
  'parseTemplateDocument',
  'CONFIGURATION_SCHEMA_VERSION',
  'TELEMETRY_CATALOG',
  'findUnknownProperty'
]
const CONVERTING = ['convertTelemetryNames', 'convertedFieldName', 'boardSchemaReason']
const ROOT_STRUCT = 'ApplicationConfiguration'
const tag = previousReleaseTag()

function keysOf(items) {
  const ids = items.map((item) => item?.id)
  const named = ids.every((id) => typeof id === 'string') && new Set(ids).size === ids.length
  return named ? ids.map((id) => `#${id}`) : items.map((_, index) => index)
}

function leaves(value, path = '', found = new Map()) {
  if (ArrayBuffer.isView(value)) return found.set(path, createHash('sha256').update(value).digest('hex'))
  if (value === null || typeof value !== 'object') return found.set(path, value)
  const keys = Array.isArray(value) ? keysOf(value) : Object.keys(value)
  if (Array.isArray(value) && typeof keys[0] === 'string') found.set(`${path}#order`, keys)
  Object.values(value).forEach((inner, index) => leaves(inner, path ? `${path}.${keys[index]}` : `${keys[index]}`, found))
  return found
}

function sameOrder(before, after) {
  const kept = (ids, others) => ids.filter((id) => others.includes(id)).join('\n')
  return Array.isArray(after) && kept(before, after) === kept(after, before)
}

function changes(before, after) {
  const now = leaves(after)
  return [...leaves(before)]
    .filter(([path, value]) => (Array.isArray(value) ? !sameOrder(value, now.get(path)) : now.get(path) !== value))
    .map(([path, value]) => `${path}: ${JSON.stringify(value)} became ${JSON.stringify(now.get(path))}`)
}

function openedContent(code, content) {
  return {
    ...content,
    template: code.templateOf(content),
    parts: code.templatePartsOf(content.settings),
    configuration: code.parseDeviceConfigurationValue(content.configuration, 'stored')
  }
}

async function opened(code, file) {
  if (file.name.endsWith('.pitrigdash')) return openedContent(code, await code.decodeDashboardFile(file.bytes))
  const template = code.parseTemplateDocument(JSON.parse(file.bytes.toString('utf8')))
  const { name, description, configuration } = template
  return { name, ...(description ? { description } : {}), configuration, images: [], fonts: [] }
}

describe(`compatibility with ${tag ?? 'the previous release'}`, { skip: !tag && !process.env.CI && 'no tag' }, () => {
  let released
  let then
  let now

  before(async () => {
    assert.ok(tag, 'no release named in CHANGELOG.md has its tag in this checkout')
    released = releasedConfigurator(tag)
    then = await configuratorCode(OPENING, released.base)
    now = await configuratorCode([...OPENING, ...CONVERTING])
  })

  after(() => released?.remove())

  function converted(content) {
    now.convertTelemetryNames(content.configuration)
    return content
  }

  function retired(name) {
    const probe = { dashboard: { screens: [{ widgets: [{ type: 'bar', source: { binding: name } }] }] } }
    return now.convertTelemetryNames(probe).removed.includes(name)
  }

  function templates() {
    const files = releasedFiles(tag, BUNDLED)
    assert.notEqual(files.length, 0, `${tag} holds no templates in ${BUNDLED}`)
    return files
  }

  test('its templates open here as they opened in it', async () => {
    for (const file of templates()) {
      const expected = converted(await opened(then, file))
      assert.deepEqual(changes(expected, await opened(now, file)), [], `${file.name} lost or changed settings`)
    }
  })

  test('the files it saves from them open here unchanged', async () => {
    for (const file of templates()) {
      const saved = await opened(then, file)
      const text = `${JSON.stringify(saved.configuration, null, 2)}\n`
      const shared = await now.decodeDashboardFile(await then.encodeDashboardFile(saved))
      const expected = converted(structuredClone(saved))
      const reopened = now.parseDeviceConfigurationJson(text, 'stored')
      assert.deepEqual(changes(expected.configuration, reopened), [], `${file.name} as a configuration file`)
      assert.deepEqual(changes(expected, openedContent(now, shared)), [], `${file.name} as a dashboard file`)
    }
  })

  test('its telemetry fields stay as they are, or are converted or retired', () => {
    const current = new Set(now.TELEMETRY_CATALOG.map((field) => field.name))
    const names = then.TELEMETRY_CATALOG.map((field) => field.name)
    const moved = (name) => now.convertedFieldName(name) !== undefined || retired(name)
    const changed = names.filter((name) => current.has(name) && moved(name))
    const lost = names.filter((name) => !current.has(name) && !current.has(now.convertedFieldName(name)) && !retired(name))
    assert.deepEqual(changed, [], 'still in the catalog, yet a dashboard opened here renames or drops them')
    assert.deepEqual(lost, [], 'gone from the catalog with no conversion, so a dashboard bound to them fails to open')
  })

  test('it takes what this release writes, or a save to its boards is refused', async (context) => {
    const refused = now.boardSchemaReason(then.CONFIGURATION_SCHEMA_VERSION)
    if (refused) return context.skip(refused)
    assert.ok(then.findUnknownProperty({ '': 0 }, ROOT_STRUCT, ''), `${tag} has no ${ROOT_STRUCT}`)
    for (const file of currentFiles(BUNDLED)) {
      const written = await opened(now, file)
      const text = `${JSON.stringify(written.configuration, null, 2)}\n`
      const bytes = await now.encodeDashboardFile(written)
      const forms = {
        'a configuration file': async () => then.parseDeviceConfigurationJson(text, 'stored'),
        'a dashboard file': async () => openedContent(then, await then.decodeDashboardFile(bytes))
      }
      for (const [form, open] of Object.entries(forms)) {
        try {
          await open()
        } catch (error) {
          const unknown = then.findUnknownProperty(JSON.parse(text), ROOT_STRUCT, '')
          const newer = error instanceof then.NewerConfigurationError || error?.code === 'newer_file'
          if (!newer || unknown) assert.fail(`${tag} cannot open ${file.name} as ${form}: ${unknown ?? error.message}`)
          context.diagnostic(`${tag} opens ${file.name} as ${form} made by a newer Pitrig: ${error.message}`)
        }
      }
    }
  })
})
