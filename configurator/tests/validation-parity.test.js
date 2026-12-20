import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, describe, test } from 'node:test'
import { FIRMWARE, boardLine, buildReader, readDocuments, readerSetup } from './board-reader.js'
import { changes } from './configuration-changes.js'
import { note, record, summary } from './notes.js'
import { handCases } from './parity-cases.js'
import { mutations, singleWidgetBases, sweptFields } from './parity-mutations.js'
import { configuratorCode } from './previous-release.js'
import { TEMPLATE_READING, currentTemplates, opened } from './template-files.js'

const CODE = [
  ...TEMPLATE_READING,
  'applyBoardTransportDefaults',
  'prepareDeviceConfigurationJson',
  'parseDeviceConfigurationJson',
  'fromBoardDocument',
  'toBoardDocument',
  'documentJson',
  'mergeDocuments',
  'BOARD_PROFILES',
  'CONFIGURATION_DOCUMENT_IDS',
  'UART_TX_PIN',
  'UART_RX_PIN'
]
const BATCH = 500
const setup = readerSetup()
if (setup.unavailable && !process.env.CI) record(`the parity tests did not run: ${setup.unavailable}`)

function* batches(items) {
  let batch = []
  for (const item of items) {
    batch.push(item)
    if (batch.length < BATCH) continue
    yield batch
    batch = []
  }
  if (batch.length > 0) yield batch
}

describe('this configurator and this firmware agree on what is valid', { skip: !process.env.CI && setup.unavailable }, () => {
  let root
  let code
  let answered
  const found = { refused: new Map(), unopened: new Map(), changed: new Map(), stricter: [], unwritable: [], cases: 0, fields: new Set() }

  function add(list, rule, text, example) {
    const key = `${rule}: ${text}`
    const entry = list.get(key) ?? { example, count: 0 }
    entry.count += 1
    list.set(key, entry)
  }

  const listed = (list) => [...list].map(([key, { example, count }]) => `${key} (${count === 1 ? example : `${count} cases, first ${example}`})`)

  function judged(item, unwritable = found.unwritable) {
    const saved = code.applyBoardTransportDefaults(item.configuration)
    try {
      const { configuration, payloads } = code.prepareDeviceConfigurationJson(JSON.stringify(saved), item.board)
      return { ...item, configuration, payloads, saves: true }
    } catch (error) {
      try {
        const payloads = Object.fromEntries(
          code.CONFIGURATION_DOCUMENT_IDS.map((document) => [document, code.toBoardDocument(code.documentJson(saved, document), document)])
        )
        return { ...item, payloads, saves: false, reason: error.message }
      } catch (failure) {
        unwritable.push(`${item.name}: ${failure.message}`)
        return undefined
      }
    }
  }

  const opens = (payload) => code.parseDeviceConfigurationJson(code.fromBoardDocument(payload), 'stored')

  function compare(set, answers) {
    const refused = answers.filter(([, outcome]) => outcome !== 'ok')
    if (set.field) found.fields.add(set.field)
    if (set.saves && refused.length > 0) {
      const answer = refused.map(([document, outcome]) => `${document} ${outcome.replace(/ screen=\S+ widget=\S+/, '')}`)
      add(found.refused, set.rule, `the board answers ${answer.join(', ')}`, set.name)
    }
    if (!set.saves && refused.length === 0) found.stricter.push(`${set.name}: ${set.reason}`)
    const read = {}
    for (const [document, outcome] of answers) {
      if (outcome !== 'ok') continue
      try {
        read[document] = opens(set.payloads[document])
      } catch (error) {
        add(found.unopened, set.rule, `${document}: ${error.message.replace(/\[\d+\]/g, '[]')}`, set.name)
      }
    }
    if (!set.saves || Object.keys(read).length !== answers.length) return false
    for (const change of changes(set.configuration, code.mergeDocuments(read))) add(found.changed, set.rule, change, set.name)
    return true
  }

  function judgedAll(items, folder, unwritable = found.unwritable) {
    const sets = items.map((item) => judged(item, unwritable)).filter(Boolean)
    const taken = answered(sets, folder).map((answers, index) => compare(sets[index], answers))
    return sets.filter((_, index) => taken[index])
  }

  before(async () => {
    assert.ok(!setup.unavailable, setup.unavailable)
    assert.ok(!setup.problem, setup.problem)
    root = mkdtempSync(join(tmpdir(), 'pitrig-parity-'))
    code = await configuratorCode(CODE)
    const reader = await buildReader(FIRMWARE, setup.cjson, join(root, 'build'))
    const order = [...code.CONFIGURATION_DOCUMENT_IDS].reverse()
    const uart = { tx: code.UART_TX_PIN, rx: code.UART_RX_PIN }
    const line = (board) => boardLine(board, code.BOARD_PROFILES, uart)
    answered = (sets, folder) => {
      const outcomes = readDocuments(reader, sets, line, join(root, folder), order)
      return sets.map((_, index) => order.map((document, position) => [document, outcomes[index * order.length + position].outcome]))
    }
    const bases = []
    for (const file of currentTemplates()) {
      const { configuration } = await opened(code, file)
      bases.push({ name: file.name, configuration, size: JSON.stringify(configuration).length })
    }
    const parts = singleWidgetBases(bases).map((base) => ({ ...base, rule: 'one widget alone on its screen', board: base.configuration.board }))
    const kept = new Set(judgedAll(parts, 'bases', []).map((set) => set.name))
    bases.push(...parts.filter((base) => kept.has(base.name)))
    const cases = function* () {
      yield* mutations(bases, code.BOARD_PROFILES)
      yield* handCases(bases, code.BOARD_PROFILES)
    }
    for (const batch of batches(cases())) {
      judgedAll(batch, 'cases')
      found.cases += batch.length
    }
  })

  after(() => {
    if (root) rmSync(root, { recursive: true, force: true })
  })

  test('this firmware takes every change this configurator saves', (context) => {
    context.diagnostic(`${found.cases} changes to the templates and test configurations`)
    const unreached = [...sweptFields()].filter((field) => !found.fields.has(field))
    if (unreached.length > 0) {
      note(context, `no template or test configuration holds ${unreached.length} schema fields, so the parity sweep leaves them out: ${summary(unreached)}`)
    }
    if (found.unwritable.length > 0) {
      context.diagnostic(`${found.unwritable.length} have no board form: ${summary(found.unwritable)}`)
    }
    if (found.stricter.length > 0) {
      context.diagnostic(`this configurator refuses ${found.stricter.length} this firmware takes, as ADR 0013 lets it: ${summary(found.stricter)}`)
    }
    assert.deepEqual(listed(found.refused), [], 'changes this configurator saves and this firmware refuses')
  })

  test('this configurator opens every document this firmware takes', () => {
    assert.deepEqual(listed(found.unopened), [], 'documents this firmware takes and this configurator cannot open')
  })

  test('what this configurator saves comes back from the board unchanged', () => {
    assert.deepEqual(listed(found.changed), [], 'saved changes this configurator reads back different')
  })
})
