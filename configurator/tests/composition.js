import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { availableParallelism } from 'node:os'
import { join } from 'node:path'
import { FIRMWARE, WORKFLOW, run, runs, workflowValue } from './board-reader.js'
import { REPOSITORY } from './previous-release.js'

const PROJECT = join(FIRMWARE, 'tests', 'dashboard_composition')
const LVGL = join(FIRMWARE, 'managed_components', 'lvgl__lvgl')
const DISPLAY_MANIFEST = join(FIRMWARE, 'components', 'display', 'idf_component.yml')
const CACHE = join(REPOSITORY, 'configurator', 'node_modules', '.cache', 'pitrig-composition')
const BUNDLED_FACES = join(REPOSITORY, 'configurator', 'src', 'main', 'font-library', 'bundled')
const STAND_IN_FACE = 'roboto_bold'
const BUILD_ENTRY = /^\s+id: (\w+)\n\s+directory: \S+\n\s+target: (\w+)\n\s+defaults: (\S+)$/gm
const RUN_LIMIT_MS = 120000
const OUTPUT_TAIL = 4000
const FRAMES = 4
const LATE_IN_A_SCREEN_CHANGE = 30
const AFTER_A_SCREEN_CHANGE = 50
const ROUNDS = {
  float32: ['', '0', '57.25', '-1234.5', '99999.9'],
  int32: ['', '0', '7', '-3', '2147483647'],
  uint32: ['', '0', '7', '65000', '4294967295'],
  boolean: ['', '0', '1', '0', '1'],
  text: ['', 'P1', 'Pitrig', 'A long text value from the feed', '']
}

export const COMPOSING = [
  'applyBoardTransportDefaults',
  'prepareDeviceConfigurationJson',
  'BOARD_PROFILES',
  'documentFamilyIds',
  'documentImageIds',
  'buildFontPackage',
  'packageImage',
  'buildImagePackage',
  'imageStride'
]

export function compositionSetup() {
  if (!runs('git')) return { unavailable: 'no git on PATH: the dashboard composer applies the boards\' LVGL patch with it' }
  if (!existsSync(join(LVGL, 'lvgl.h'))) {
    return { unavailable: `no LVGL in ${LVGL}: configure any firmware build once` }
  }
  return { problem: lvglProblem() }
}

function lvglProblem() {
  const named = workflowValue('LVGL_COMPONENT')
  const used = readFileSync(DISPLAY_MANIFEST, 'utf8').match(/^\s+lvgl\/lvgl:\s*"([^"]+)"/m)?.[1]
  if (used !== named) {
    return `the firmware uses lvgl/lvgl ${used} and LVGL_COMPONENT in ${WORKFLOW} names ${named}: move LVGL_COMPONENT and LVGL_COMMIT (the managed component's idf_component.yml names it under repository_info) together`
  }
  const manifest = join(LVGL, 'idf_component.yml')
  const built = existsSync(manifest) ? readFileSync(manifest, 'utf8').match(/^\s+commit_sha:\s*(\w+)/m)?.[1] : undefined
  const pinned = workflowValue('LVGL_COMMIT')
  if (built && built !== pinned) {
    return `${LVGL} is LVGL ${built} and LVGL_COMMIT in ${WORKFLOW} names ${pinned}: give the test the LVGL the boards build with`
  }
  return undefined
}

export function boardBuilds() {
  const text = readFileSync(WORKFLOW, 'utf8')
  return Object.fromEntries([...text.matchAll(BUILD_ENTRY)].map(([, id, target, defaults]) => [id, { target, defaults }]))
}

export async function buildComposer(board, cjson) {
  const build = boardBuilds()[board]
  if (!build) throw new Error(`the firmware job of ${WORKFLOW} builds no ${board}`)
  const folder = join(CACHE, board)
  const steps = [
    ['-S', PROJECT, '-B', folder, `-DTARGET=${build.target}`, `-DDEFAULTS=${build.defaults}`, `-DCJSON=${cjson}`],
    ['--build', folder, '--parallel', String(availableParallelism())]
  ]
  for (const step of steps) {
    const { status, output } = await run('cmake', step)
    if (status !== 0) throw new Error(`cmake ${step.join(' ')} failed for ${board}:\n${output}`)
  }
  return join(folder, 'compose_dashboard')
}

function face(family, fonts, notes, name) {
  const bundled = join(BUNDLED_FACES, `${family}.ttf`)
  if (existsSync(bundled)) return readFileSync(bundled)
  const embedded = fonts.find((font) => font.id === family && font.source === 'embedded')
  if (embedded) return embedded.bytes
  notes.push(`${name}: ${family} is downloaded when the template is used, so it is composed with ${STAND_IN_FACE}'s face`)
  return readFileSync(join(BUNDLED_FACES, `${STAND_IN_FACE}.ttf`))
}

export async function assetPackages(code, set, notes) {
  const families = code.documentFamilyIds(set.configuration)
  const assets = families.map((family) => ({ family, bytes: face(family, set.fonts, notes, set.name) }))
  const fonts = assets.length > 0 ? code.buildFontPackage(assets).bytes : undefined
  const ids = code.documentImageIds(set.configuration)
  const missing = ids.filter((id) => !set.images.some((image) => image.id === id))
  if (missing.length > 0) throw new Error(`${set.name} draws images it does not carry: ${missing.join(', ')}`)
  const converted = ids.map((id) => set.images.find((image) => image.id === id))
  const packaged = await Promise.all(
    converted.map((image) =>
      code.packageImage({
        name: image.id,
        format: image.format,
        width: image.width,
        height: image.height,
        stride: code.imageStride(image.width, image.format),
        frameCount: image.frameCount,
        bytes: image.planes
      })
    )
  )
  const images = packaged.length > 0 ? code.buildImagePackage(packaged) : undefined
  return { families, ids, fonts, images }
}

function feed(dashboard) {
  const fields = dashboard.fields ?? []
  const sources = [...new Set(fields.flatMap((field) => (field.source ? [field.source] : [])))]
  const wires = [
    ...fields.filter((field) => !field.derived).map((field) => ({ wire: field.wire, type: field.type })),
    ...sources.map((wire) => ({ wire, type: 'uint32' }))
  ]
  return ROUNDS.uint32.map((_, round) => [
    ...wires.map(({ wire, type }) => `telemetry ${wire};${(ROUNDS[type] ?? ROUNDS.text)[round]}`),
    `frames ${FRAMES}`
  ])
}

export function screensOf(payload) {
  return JSON.parse(payload).dashboard?.screens?.length ?? 0
}

export function compositionCases(set, files, applied = []) {
  const dashboard = JSON.parse(set.payloads.dashboard).dashboard ?? {}
  const lines = [set.boardLine]
  if (files.fonts) lines.push(`fonts ${files.fonts}`)
  if (files.images) lines.push(`images ${files.images}`)
  for (const document of set.order) lines.push(`document ${document} ${files.documents[document]}`)
  lines.push('boot', `frames ${FRAMES}`, ...feed(dashboard).flat())
  const screens = dashboard.screens?.length ?? 0
  for (let screen = 1; screen < screens; ++screen) lines.push(`screen ${screen}`, ...feed(dashboard)[2])
  if (screens > 1) lines.push('screen 0')
  for (const other of applied) {
    lines.push(`apply dashboard ${other.path}`, `frames ${FRAMES}`, ...feed(other.dashboard)[2])
  }
  if (screens > 1 && files.sliding) {
    const change = [`rebuild dashboard ${files.rebound}`, `frames ${FRAMES}`, `apply dashboard ${files.sliding}`, `frames ${FRAMES}`]
    lines.push(`apply dashboard ${files.sliding}`, `frames ${FRAMES}`)
    lines.push('screen 1', `frames ${AFTER_A_SCREEN_CHANGE}`, 'screen 0 held', ...change)
    lines.push('screen 1 held', ...change)
    lines.push('screen 1', `frames ${LATE_IN_A_SCREEN_CHANGE}`, ...change)
    lines.push('screen 1', `frames ${AFTER_A_SCREEN_CHANGE}`, 'screen 0', `frames ${LATE_IN_A_SCREEN_CHANGE}`, ...change)
  }
  return lines
}

export function writeSetFiles(folder, set, packages) {
  mkdirSync(folder, { recursive: true })
  const documents = {}
  for (const document of set.order) {
    documents[document] = join(folder, `${document}.json`)
    writeFileSync(documents[document], set.payloads[document])
  }
  const files = { documents }
  const saved = set.payloads.dashboard && JSON.parse(set.payloads.dashboard)
  if (saved?.dashboard) {
    const variant = (name, smoothing) => {
      const copy = structuredClone(saved)
      copy.dashboard.transition = 'slide'
      copy.dashboard.smoothing = smoothing
      delete copy.dashboard.controls
      writeFileSync(join(folder, name), JSON.stringify(copy))
      return join(folder, name)
    }
    files.sliding = variant('dashboard-sliding.json', saved.dashboard.smoothing)
    files.rebound = variant('dashboard-rebound.json', saved.dashboard.smoothing === 'interpolate' ? 'off' : 'interpolate')
  }
  if (packages.fonts) writeFileSync((files.fonts = join(folder, 'fonts.bin')), packages.fonts)
  if (packages.images) writeFileSync((files.images = join(folder, 'images.bin')), packages.images)
  return files
}

export function compose(composer, folder, lines) {
  const cases = join(folder, 'cases.txt')
  writeFileSync(cases, `${lines.join('\n')}\n`)
  return new Promise((resolve, reject) => {
    const child = spawn(composer, [cases], { stdio: ['ignore', 'pipe', 'pipe'], timeout: RUN_LIMIT_MS })
    let output = ''
    let log = ''
    child.stdout.on('data', (chunk) => (output += chunk))
    child.stderr.on('data', (chunk) => (log += chunk))
    child.on('error', reject)
    child.on('close', (status, signal) => resolve({ status, signal, answers: output.trimEnd().split('\n'), log: log.slice(-OUTPUT_TAIL) }))
  })
}

export function failuresOf(name, result, expected) {
  const failures = result.answers.filter((answer) => answer && !/ ok$/.test(answer) && !/^screen (\d+) active=\1$/.test(answer))
  const ended = result.status === 0 ? '' : ` and ended with ${result.signal ?? `status ${result.status}`}`
  if (failures.length === 0 && result.answers.length === expected && !ended) return []
  const said = failures.length > 0 ? failures.join('; ') : `${result.answers.length} of ${expected} answers`
  return [`${name}: ${said}${ended}${result.log ? `\n${result.log.trim()}` : ''}`]
}
