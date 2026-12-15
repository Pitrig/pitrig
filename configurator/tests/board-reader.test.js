import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, describe, test } from 'node:test'
import { FIRMWARE, boardLine, buildReader, cjsonComponent, readDocuments, readerSetup } from './board-reader.js'
import { changes } from './configuration-changes.js'
import { note, record, summary } from './notes.js'
import { configuratorCode, extractRelease, previousReleaseTag, releasedConfigurator } from './previous-release.js'
import { BUNDLED, TEMPLATE_READING, currentTemplates, opened, releasedTemplates } from './template-files.js'

const WRITING = [
  ...TEMPLATE_READING,
  'applyBoardTransportDefaults',
  'prepareDeviceConfigurationJson',
  'parseDeviceConfigurationJson',
  'fromBoardDocument',
  'mergeDocuments',
  'NewerConfigurationError',
  'boardSchemaReason',
  'BOARD_PROFILES',
  'CONFIGURATION_DOCUMENT_IDS'
]
const UART_PINS = ['UART_TX_PIN', 'UART_RX_PIN']
const tag = previousReleaseTag()
const setup = readerSetup()
const unavailable = tag ? setup.unavailable : 'no tag'
if (tag && setup.unavailable && !process.env.CI) record(`the board tests did not run: ${setup.unavailable}`)

function savedBytes(code, configuration) {
  const json = JSON.stringify(code.applyBoardTransportDefaults(configuration))
  return code.prepareDeviceConfigurationJson(json, configuration.board).payloads
}

async function writtenBy(code, files) {
  const sets = []
  const refused = []
  const skipped = []
  for (const file of files) {
    let configuration
    try {
      configuration = (await opened(code, file)).configuration
      sets.push({ name: file.name, board: configuration.board, payloads: savedBytes(code, configuration) })
    } catch (error) {
      if (!configuration && !file.borrowed) throw error
      const list = file.borrowed ? skipped : refused
      list.push(`${file.name}: ${error.message}`)
    }
  }
  return { sets, refused, skipped }
}

function readFromBoard(code, payloads) {
  const documents = Object.fromEntries(
    code.CONFIGURATION_DOCUMENT_IDS.map((document) => [
      document,
      code.parseDeviceConfigurationJson(code.fromBoardDocument(payloads[document]), 'stored')
    ])
  )
  return code.mergeDocuments(documents)
}

function failures(read) {
  return read.filter(({ outcome }) => outcome !== 'ok').map(({ name, outcome }) => `${name}: ${outcome}`)
}

describe(`board firmware compatibility with ${tag ?? 'the previous release'}`, { skip: !process.env.CI && unavailable }, () => {
  let root
  let released
  let code
  let readers
  let written

  before(async () => {
    assert.ok(!unavailable, unavailable)
    assert.ok(!setup.problem, setup.problem)
    root = mkdtempSync(join(tmpdir(), 'pitrig-board-reader-'))
    released = releasedConfigurator(tag)
    extractRelease(tag, ['firmware'], root)
    const [then, now] = await Promise.all([
      configuratorCode([...WRITING, ...UART_PINS.map((name) => `${name}?`)], released.base),
      configuratorCode([...WRITING, ...UART_PINS, 'convertTelemetryNames'])
    ])
    code = { then, now }
    const [readerThen, readerNow] = await Promise.all([
      buildReader(join(root, 'firmware'), setup.cjson, join(root, 'build-then')),
      buildReader(FIRMWARE, setup.cjson, join(root, 'build-now'))
    ])
    readers = { then: readerThen, now: readerNow }
    written = {
      then: await writtenBy(then, releasedTemplates(tag)),
      now: await writtenBy(now, currentTemplates())
    }
  })

  after(() => {
    released?.remove()
    if (root) rmSync(root, { recursive: true, force: true })
  })

  function line(firmware) {
    const uart = {
      tx: code[firmware].UART_TX_PIN ?? code.now.UART_TX_PIN,
      rx: code[firmware].UART_RX_PIN ?? code.now.UART_RX_PIN
    }
    return (board) => boardLine(board, code[firmware].BOARD_PROFILES, uart)
  }

  function read(firmware, sets, folder, start = false) {
    const order = start ? code.now.CONFIGURATION_DOCUMENT_IDS : [...code.now.CONFIGURATION_DOCUMENT_IDS].reverse()
    const stored = start ? readers.then.schema : readers[firmware].schema
    return readDocuments(readers[firmware], sets, line(firmware), join(root, folder), order, stored)
  }

  function known(sets, context) {
    const both = (board) => board in code.then.BOARD_PROFILES && board in code.now.BOARD_PROFILES
    for (const set of sets.filter(({ board }) => !both(board))) {
      context.diagnostic(`${set.name} is left out: only one of this release and ${tag} knows ${set.board}`)
    }
    const kept = sets.filter(({ board }) => both(board))
    assert.notEqual(kept.length, 0, `no template is for a board both this release and ${tag} know`)
    return kept
  }

  function noteCjson(context) {
    const shipped = cjsonComponent(join(root, 'firmware'))
    const used = cjsonComponent(FIRMWARE)
    if (shipped !== used) context.diagnostic(`${tag} firmware shipped with espressif/cjson ${shipped}, built here with ${used}`)
  }

  test('this firmware reads what this configurator saves from its templates', () => {
    assert.deepEqual(written.now.refused, [], 'templates this configurator cannot save to their board')
    assert.notEqual(written.now.sets.length, 0, `no templates in ${BUNDLED}`)
    assert.deepEqual(failures(read('now', written.now.sets, 'now-now')), [], 'documents this firmware rejects')
  })

  test('a board updated to this firmware reads what the previous release stored on it', (context) => {
    noteCjson(context)
    written.then.skipped.forEach((skipped) => context.diagnostic(`${tag} cannot save ${skipped}`))
    assert.deepEqual(written.then.refused, [], `templates ${tag} cannot save to their board`)
    const own = 'although its configurator saved them, so this test gives it a wrong board profile'
    assert.deepEqual(failures(read('then', written.then.sets, 'then-then')), [], `documents ${tag} firmware rejects ${own}`)
    const stored = read('now', known(written.then.sets, context), 'now-then', true)
    if (stored.some(({ outcome }) => outcome.startsWith('unsupported_schema'))) {
      return context.skip(
        `this firmware reads schema ${readers.now.schema} and ignores what ${tag} stored under schema ${readers.then.schema}; Update board saves it again`
      )
    }
    assert.deepEqual(failures(stored), [], `documents ${tag} stored that this firmware rejects`)
  })

  test('the previous firmware reads what this configurator saves, or is asked first', (context) => {
    const refused = code.now.boardSchemaReason(readers.then.schema)
    if (refused) return context.skip(refused)
    noteCjson(context)
    const rejected = failures(read('then', known(written.now.sets, context), 'then-now'))
    rejected.forEach((failure) => context.diagnostic(failure))
    if (rejected.length === 0) return
    note(
      context,
      `${tag} firmware refuses documents this configurator saves (${rejected.length}: ${summary(rejected)}); the configurator asks such a board first and offers Update board, so say in the first line of CHANGELOG.md which boards need the new firmware`
    )
  })

  test('Update board reads back what the previous release stored and saves it again', (context) => {
    const problems = []
    const restored = []
    let compared = 0
    for (const set of known(written.then.sets, context)) {
      let backup
      try {
        backup = readFromBoard(code.now, set.payloads)
      } catch (error) {
        problems.push(`${set.name}: this configurator cannot read it from the board: ${error.message}`)
        continue
      }
      try {
        const expected = readFromBoard(code.then, set.payloads)
        code.now.convertTelemetryNames(expected)
        problems.push(...changes(expected, backup).map((change) => `${set.name}: ${change}`))
        compared += 1
      } catch (error) {
        context.diagnostic(`${tag} cannot read ${set.name} back from its board: ${error.message}`)
      }
      try {
        restored.push({ name: set.name, board: backup.board, payloads: savedBytes(code.now, backup) })
      } catch (error) {
        problems.push(`${set.name}: this configurator cannot save it again: ${error.message}`)
      }
    }
    assert.notEqual(compared, 0, `${tag} read back none of its own saves, so nothing was compared`)
    assert.deepEqual(problems, [], `what ${tag} stored, read back and saved again by this configurator`)
    assert.deepEqual(failures(read('now', restored, 'now-restored')), [], 'documents saved again that this firmware rejects')
  })

  test('the previous configurator reads what this one leaves on a board, or calls it newer', (context) => {
    const refused = code.then.boardSchemaReason(readers.now.schema)
    if (refused) return context.skip(refused)
    const problems = []
    const newer = []
    for (const set of known(written.now.sets, context)) {
      for (const document of code.now.CONFIGURATION_DOCUMENT_IDS) {
        try {
          code.then.parseDeviceConfigurationJson(code.then.fromBoardDocument(set.payloads[document]), 'stored')
        } catch (error) {
          const found = `${set.name} ${document}: ${error.message}`
          if (error instanceof code.then.NewerConfigurationError) newer.push(found)
          else problems.push(found)
        }
      }
    }
    newer.forEach((found) => context.diagnostic(found))
    if (newer.length > 0) {
      note(
        context,
        `${tag} configurator calls documents this one leaves on a board newer (${newer.length}: ${summary(newer)}); say so in the first line of CHANGELOG.md`
      )
    }
    assert.deepEqual(problems, [], `documents this configurator leaves on a board that ${tag} cannot read and does not call newer`)
  })
})
