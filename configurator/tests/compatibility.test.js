import assert from 'node:assert/strict'
import { after, before, describe, test } from 'node:test'
import { changes } from './configuration-changes.js'
import { note, summary } from './notes.js'
import { configuratorCode, previousReleaseTag, releasedConfigurator, releasedFiles } from './previous-release.js'
import {
  BUNDLED,
  TEMPLATE_READING,
  TEST_CONFIGURATIONS,
  currentTemplates,
  opened,
  openedContent,
  releasedConfigurations
} from './template-files.js'

const OPENING = [
  ...TEMPLATE_READING,
  'parseDeviceConfigurationJson',
  'NewerConfigurationError',
  'encodeDashboardFile',
  'CONFIGURATION_SCHEMA_VERSION',
  'TELEMETRY_CATALOG'
]
const CONVERTING = ['convertTelemetryNames', 'boardSchemaReason', 'configurationFileText']
const IMAGES = ['planImageDelivery', 'boardImageHashes', 'storedImagePackageSize', 'imageAssetBytes']
const tag = previousReleaseTag()

describe(`compatibility with ${tag ?? 'the previous release'}`, { skip: !tag && !process.env.CI && 'no tag' }, () => {
  let released
  let then
  let now

  before(async () => {
    assert.ok(tag, 'no release named in CHANGELOG.md has its tag in this checkout')
    released = releasedConfigurator(tag)
    then = await configuratorCode(OPENING, released.base)
    now = await configuratorCode([...OPENING, ...CONVERTING, ...IMAGES])
  })

  after(() => released?.remove())

  function converted(content) {
    now.convertTelemetryNames(content.configuration)
    return content
  }

  function convertedField(name) {
    const widget = { type: 'bar', source: { binding: name } }
    const { removed } = now.convertTelemetryNames({ dashboard: { screens: [{ widgets: [widget] }] } })
    return { name: widget.source?.binding, retired: removed.includes(name) }
  }

  function templates(context) {
    const bundled = releasedFiles(tag, BUNDLED)
    assert.notEqual(bundled.length, 0, `${tag} holds no templates in ${BUNDLED}`)
    const configurations = releasedConfigurations(tag)
    if (configurations.some(({ borrowed }) => borrowed)) {
      context.diagnostic(`${tag} holds no ${TEST_CONFIGURATIONS}, so its code opens them as first committed`)
    }
    return [...bundled, ...configurations]
  }

  async function openedThen(file, context) {
    try {
      return await opened(then, file)
    } catch (error) {
      if (!file.borrowed) throw error
      context.diagnostic(`${tag} cannot open ${file.name} of this release: ${error.message}`)
      return undefined
    }
  }

  test('its templates open here as they opened in it', async (context) => {
    for (const file of templates(context)) {
      const read = await openedThen(file, context)
      if (!read) continue
      const expected = converted(read)
      assert.deepEqual(changes(expected, await opened(now, file)), [], `${file.name} lost or changed settings`)
    }
  })

  test('the files it saves from them open here unchanged', async (context) => {
    for (const file of templates(context)) {
      const saved = await openedThen(file, context)
      if (!saved) continue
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
    const changed = names.filter((name) => current.has(name) && convertedField(name).name !== name)
    const lost = names.filter((name) => {
      const field = convertedField(name)
      return !field.retired && !current.has(field.name)
    })
    assert.deepEqual(changed, [], 'still in the catalog, yet a dashboard opened here renames or drops them')
    assert.deepEqual(lost, [], 'gone from the catalog with no conversion, so a dashboard bound to them fails to open')
  })

  test('the image packages it recorded still count on a board that reports a crc', () => {
    const image = (id, sha256) => ({ id, width: 40, height: 20, format: 'rgb565', frameCount: 1, sha256 })
    const stored = now.imageAssetBytes(40, 20, 'rgb565')
    const entry = (id) => ({ ...image(id, `${id}-hash`), storedBytes: stored, updatedAt: 1 })
    const held = (ids) => ({
      storageAvailable: true,
      packageAvailable: true,
      rebootRequired: false,
      formatVersion: 1,
      packageSize: now.storedImagePackageSize(ids.map(() => stored)),
      payloadCrc: 7,
      images: ids.map((name) => ({ name, width: 40, height: 20, format: 'rgb565', frameCount: 1 }))
    })
    const recorded = (board, extra = {}, hash = (id) => `${id}-hash`) => ({
      size: board.packageSize,
      installedAt: 1,
      images: board.images.map(({ name }) => image(name, hash(name))),
      ...extra
    })
    const plan = (board, installed) =>
      now.planImageDelivery({ needed: ['logo'], library: [entry('logo'), entry('flag')], board, installed })
    const exact = held(['logo'])
    const more = held(['flag', 'logo'])
    assert.equal(plan(exact, [recorded(exact)]).install, false, 'its record of exactly the needed images')
    assert.equal(plan(more, [recorded(more)]).install, false, 'its record of more images than needed')
    assert.equal(plan(exact, [recorded(exact), recorded(exact, { crc: 8 }, (id) => `${id}-other`)]).install, false, 'beside a record of another crc')
    assert.equal(plan(exact, [recorded(exact, { crc: 8 })]).install, true, 'a record of another crc alone')
    const signed = recorded(exact, { crc: 7 }, (id) => `${id}-new`)
    assert.equal(now.boardImageHashes(exact, [recorded(exact), signed]).get('logo'), 'logo-new', 'the record of its crc wins')
  })

  test('it opens what this release saves or calls it newer, unless a save to its boards is refused', async (context) => {
    const refused = now.boardSchemaReason(then.CONFIGURATION_SCHEMA_VERSION)
    if (refused) return context.skip(refused)
    const newer = []
    for (const file of currentTemplates()) {
      const written = await opened(now, file)
      const text = now.configurationFileText(written.configuration)
      const bytes = await now.encodeDashboardFile(written)
      const forms = {
        'a configuration file': async () => then.parseDeviceConfigurationJson(text, 'stored'),
        'a dashboard file': async () => openedContent(then, await then.decodeDashboardFile(bytes))
      }
      for (const [form, open] of Object.entries(forms)) {
        try {
          await open()
        } catch (error) {
          const called = error instanceof then.NewerConfigurationError || error?.code === 'newer_file'
          if (!called) assert.fail(`${tag} cannot open ${file.name} as ${form}: ${error.message}`)
          newer.push(`${file.name} as ${form}`)
          context.diagnostic(`${tag} opens ${file.name} as ${form} made by a newer Pitrig: ${error.message}`)
        }
      }
    }
    if (newer.length === 0) return
    note(
      context,
      `${tag} configurator calls files this one saves newer (${newer.length}: ${summary(newer)}); say so in the first line of CHANGELOG.md`
    )
  })
})
