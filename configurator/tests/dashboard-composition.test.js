import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, describe, test } from 'node:test'
import { boardLine, readerSetup } from './board-reader.js'
import {
  COMPOSING,
  assetPackages,
  buildComposer,
  compose,
  compositionCases,
  compositionSetup,
  failuresOf,
  writeSetFiles
} from './composition.js'
import { INCOMPLETE_START, failedStarts, lampVariants } from './composition-cases.js'
import { note, record } from './notes.js'
import { configuratorCode, previousReleaseTag, releasedConfigurator } from './previous-release.js'
import { TEMPLATE_READING, currentTemplates, opened, releasedTemplates } from './template-files.js'

const SYMBOLS = [...TEMPLATE_READING, ...COMPOSING, 'CONFIGURATION_DOCUMENT_IDS']
const CASE_SYMBOLS = ['UART_TX_PIN', 'UART_RX_PIN', 'validateDraft', 'parseDeviceConfigurationJson', 'toBoardDocument', 'documentJson']
const tag = previousReleaseTag()
const reader = readerSetup()
const setup = reader.unavailable ? reader : compositionSetup()
const unavailable = setup.unavailable
if (unavailable && !process.env.CI) record(`the composition tests did not run: ${unavailable}`)

async function openedOrSkipped(code, file, notes) {
  try {
    return await opened(code, file)
  } catch (error) {
    if (!file.borrowed) throw error
    notes.push(`${file.name} is left out: ${error.message}`)
    return undefined
  }
}

async function setsOf(code, files, facts, notes) {
  const sets = []
  const uart = { tx: facts.UART_TX_PIN, rx: facts.UART_RX_PIN }
  for (const file of files) {
    const content = await openedOrSkipped(code, file, notes)
    if (!content) continue
    const configuration = content.configuration
    if (!(configuration.board in facts.BOARD_PROFILES)) {
      notes.push(`${file.name} is left out: this release does not know ${configuration.board}`)
      continue
    }
    if (!facts.BOARD_PROFILES[configuration.board].display) continue
    const json = JSON.stringify(code.applyBoardTransportDefaults(configuration))
    sets.push({
      name: file.name,
      board: configuration.board,
      configuration,
      fonts: content.fonts ?? [],
      images: content.images ?? [],
      payloads: code.prepareDeviceConfigurationJson(json, configuration.board).payloads,
      order: [...code.CONFIGURATION_DOCUMENT_IDS].reverse(),
      boardLine: boardLine(configuration.board, facts.BOARD_PROFILES, uart)
    })
  }
  return sets
}

function within(inner, outer) {
  return inner.every((item) => outer.includes(item))
}

async function prepared(code, sets, folder, notes) {
  for (const [index, set] of sets.entries()) {
    set.packages = await assetPackages(code, set, notes)
    set.files = writeSetFiles(join(folder, String(index)), set, set.packages)
    set.folder = join(folder, String(index))
  }
  return sets
}

function answersOf(lines) {
  return lines.filter((line) => /^(document|screen|apply|rebuild) /.test(line) || line === 'boot').length
}

async function composeAll(composers, sets, appliedFor) {
  const failures = []
  await Promise.all(
    sets.map(async (set) => {
      const lines = compositionCases(set, set.files, appliedFor(set))
      const result = await compose(composers[set.board], set.folder, lines)
      failures.push(...failuresOf(set.name, result, answersOf(lines)))
    })
  )
  return failures
}

describe('dashboard composition on the computer', { skip: !process.env.CI && unavailable }, () => {
  let root
  let released
  let code
  let composers
  let notes

  before(async () => {
    assert.ok(!unavailable, unavailable)
    assert.ok(!reader.problem, reader.problem)
    assert.ok(!setup.problem, setup.problem)
    root = mkdtempSync(join(tmpdir(), 'pitrig-composition-'))
    released = tag ? releasedConfigurator(tag) : undefined
    const [then, now] = await Promise.all([
      released ? configuratorCode(SYMBOLS, released.base) : undefined,
      configuratorCode([...SYMBOLS, ...CASE_SYMBOLS])
    ])
    code = { then, now }
    notes = []
    composers = {}
  })

  after(() => {
    released?.remove()
    if (root) rmSync(root, { recursive: true, force: true })
  })

  async function composedAlone(name, configurations, fonts, lines) {
    const board = configurations[0].board
    composers[board] ??= await buildComposer(board, reader.cjson)
    const folder = join(root, name)
    const notes = []
    const sets = configurations.map((configuration, index) => {
      const saved = code.now.parseDeviceConfigurationJson(JSON.stringify(configuration), 'stored')
      const dashboard = code.now.toBoardDocument(code.now.documentJson(saved, 'dashboard'), 'dashboard')
      const set = { payloads: { dashboard }, order: ['dashboard'] }
      return { ...set, files: writeSetFiles(join(folder, String(index)), set, {}) }
    })
    const packages = fonts.length > 0 ? await assetPackages(code.now, { name, configuration: fonts[0], fonts: [], images: [] }, notes) : {}
    const files = packages.fonts ? writeSetFiles(join(folder, 'fonts'), sets[0], packages) : {}
    const uart = { tx: code.now.UART_TX_PIN, rx: code.now.UART_RX_PIN }
    const cases = [
      boardLine(board, code.now.BOARD_PROFILES, uart),
      ...(files.fonts ? [`fonts ${files.fonts}`] : []),
      ...lines(sets.map((set) => set.files.documents.dashboard))
    ]
    const result = await compose(composers[board], folder, cases)
    return failuresOf(name, result, cases.filter((line) => /^(document|boot|apply|widgets)\b/.test(line)).length)
  }

  async function composersFor(sets) {
    for (const board of new Set(sets.map((set) => set.board))) {
      composers[board] ??= await buildComposer(board, reader.cjson)
    }
  }

  test('every template and test configuration composes on its board and takes the others live', async (context) => {
    const sets = await prepared(code.now, await setsOf(code.now, currentTemplates(), code.now, notes), join(root, 'now'), notes)
    assert.notEqual(sets.length, 0, 'no template is for a board with a display')
    await composersFor(sets)
    const appliedFor = (set) => [
      ...sets
        .filter((other) => other !== set && other.board === set.board)
        .filter((other) => within(other.packages.families, set.packages.families))
        .filter((other) => within(other.packages.ids, set.packages.ids)),
      set
    ].map((other) => ({ path: other.files.documents.dashboard, dashboard: JSON.parse(other.payloads.dashboard).dashboard }))
    const failures = await composeAll(composers, sets, appliedFor)
    for (const text of new Set(notes)) note(context, text)
    assert.deepEqual(failures, [], 'what the composer answered')
  })

  test(`what ${tag ?? 'the previous release'} saved composes on this firmware`, { skip: !tag && 'no tag' }, async (context) => {
    const notesThen = []
    const sets = await prepared(code.then, await setsOf(code.then, releasedTemplates(tag), code.now, notesThen), join(root, 'then'), notesThen)
    assert.notEqual(sets.length, 0, `no template of ${tag} is for a board with a display`)
    await composersFor(sets)
    const failures = await composeAll(composers, sets, () => [])
    for (const text of new Set(notesThen)) note(context, text)
    assert.deepEqual(failures, [], 'what the composer answered')
  })
  test('an indicator the draft accepts composes, and one without room for its lamps is refused', async () => {
    const variants = lampVariants()
    const judged = variants.map((variant) => ({
      ...variant,
      accepted: code.now.validateDraft(variant.configuration, [variant.configuration.board]).draft.ok
    }))
    assert.deepEqual(judged.filter(({ accepted, fits }) => accepted !== fits).map(({ name }) => name), [], 'judged otherwise than expected')
    const accepted = judged.filter((variant) => variant.accepted).map((variant) => variant.configuration)
    const failures = await composedAlone('indicators', accepted, [], ([first, ...others]) => [
      `document dashboard ${first}`,
      'boot',
      ...others.flatMap((path) => [`apply dashboard ${path}`, 'frames 1', 'widgets 1'])
    ])
    assert.deepEqual(failures, [], 'what the composer answered')
  })

  test('a board whose dashboard did not compose at its start builds the next one whole', async () => {
    for (const { name, stored, applied, fonts } of failedStarts()) {
      const failures = await composedAlone(name, [stored, applied], fonts, ([before, after]) => [
        `document dashboard ${before}`,
        `boot ${INCOMPLETE_START}`,
        'widgets 0',
        `apply dashboard ${after}`,
        'frames 4',
        `widgets ${applied.dashboard.screens[0].widgets.length}`
      ])
      assert.deepEqual(failures, [], 'what the composer answered')
    }
  })
})
