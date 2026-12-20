import { execFileSync, spawn, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { availableParallelism } from 'node:os'
import { join } from 'node:path'
import { REPOSITORY } from './previous-release.js'

export const FIRMWARE = join(REPOSITORY, 'firmware')
const HARNESS = join(FIRMWARE, 'tests', 'configuration_reader')
const MANAGED_CJSON = join(FIRMWARE, 'managed_components', 'espressif__cjson', 'cJSON')
export const WORKFLOW = join(REPOSITORY, '.github', 'workflows', 'build.yml')
const CJSON_DIGESTS = { 'cJSON.c': 'CJSON_C_SHA256', 'cJSON.h': 'CJSON_H_SHA256' }
const CJSON_MANIFEST = join('services', 'configuration', 'idf_component.yml')
const OUTPUT_TAIL = 4000

export function workflowValue(key) {
  return readFileSync(WORKFLOW, 'utf8').match(new RegExp(`^\\s+${key}: '([^']+)'$`, 'm'))?.[1]
}

export function cjsonComponent(firmware) {
  const manifest = join(firmware, CJSON_MANIFEST)
  if (!existsSync(manifest)) return undefined
  return readFileSync(manifest, 'utf8').match(/^\s+espressif\/cjson:\s*"([^"]+)"/m)?.[1]
}

function cjsonProblem(directory) {
  const named = workflowValue('CJSON_COMPONENT')
  const used = cjsonComponent(FIRMWARE)
  if (used !== named) {
    return `the firmware uses espressif/cjson ${used} and CJSON_COMPONENT in ${WORKFLOW} names ${named}: move CJSON_COMPONENT, CJSON_COMMIT (the managed component's sbom_cJSON.yml names it) and both digests together`
  }
  for (const [file, key] of Object.entries(CJSON_DIGESTS)) {
    const path = join(directory, file)
    const digest = createHash('sha256').update(readFileSync(path)).digest('hex')
    if (digest !== workflowValue(key)) {
      return `${path} is not the cJSON that ${key} in ${WORKFLOW} pins for this test; give both the version the firmware uses`
    }
  }
  return undefined
}

export function runs(command) {
  return spawnSync(command, ['--version']).status === 0
}

export function readerSetup() {
  if (process.platform === 'win32') return { unavailable: 'the board reader is built on macOS and Linux only' }
  const missing = ['cmake', process.env.CC || 'cc', process.env.CXX || 'c++'].find((tool) => !runs(tool))
  if (missing) return { unavailable: `no ${missing} on PATH: the board reader needs CMake and a C and a C++ compiler` }
  const cjson = process.env.PITRIG_CJSON ?? MANAGED_CJSON
  if (!existsSync(join(cjson, 'cJSON.c'))) {
    return { unavailable: `no cJSON in ${cjson}: configure any firmware build once, or set PITRIG_CJSON` }
  }
  return { cjson, problem: cjsonProblem(cjson) }
}

export function run(command, arguments_) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, arguments_, { stdio: ['ignore', 'pipe', 'pipe'] })
    let output = ''
    child.stdout.on('data', (chunk) => (output += chunk))
    child.stderr.on('data', (chunk) => (output += chunk))
    child.on('error', reject)
    child.on('close', (status) => resolve({ status, output: output.slice(-OUTPUT_TAIL) }))
  })
}

export async function buildReader(firmware, cjson, build) {
  const own = join(firmware, 'tests', 'configuration_reader')
  const harness = existsSync(join(own, 'CMakeLists.txt')) ? own : HARNESS
  const steps = [
    ['-S', harness, '-B', build, `-DFIRMWARE=${firmware}`, `-DCJSON=${cjson}`],
    ['--build', build, '--parallel', String(availableParallelism())]
  ]
  for (const step of steps) {
    const { status, output } = await run('cmake', step)
    if (status !== 0) throw new Error(`cmake ${step.join(' ')} failed for ${firmware}:\n${output}`)
  }
  const path = join(build, 'read_configuration')
  const nothing = join(build, 'no-cases.txt')
  writeFileSync(nothing, '')
  const answer = execFileSync(path, [nothing], { encoding: 'utf8' })
  const schema = Number(answer.match(/^schema (\d+)$/m)?.[1])
  if (!Number.isInteger(schema)) throw new Error(`${path} names no schema: ${answer}`)
  return { path, schema }
}

export function boardLine(board, profiles, uart) {
  const profile = profiles[board]
  const serial = profile.transports.uart
  const usb = profile.transports.nativeUsbCdc
  return [
    'board',
    board,
    profile.display?.width ?? 0,
    profile.display?.height ?? 0,
    profile.displayPanels?.length ?? 1,
    profile.led.pins.join(',') || '-',
    serial ? uart.tx : 0,
    serial ? uart.rx : 0,
    Number(serial),
    Number(usb),
    usb ? 'native_usb_cdc' : 'uart',
    profile.keys ?? 0
  ].join(' ')
}

export function readDocuments(reader, sets, line, folder, documents, stored = reader.schema) {
  mkdirSync(folder, { recursive: true })
  const cases = []
  const read = []
  sets.forEach((set, index) => {
    cases.push(line(set.board))
    for (const document of documents) {
      const path = join(folder, `${index}-${document}.json`)
      writeFileSync(path, set.payloads[document])
      cases.push(`document ${document} ${stored} ${path}`)
      read.push({ name: `${set.name} ${document}` })
    }
  })
  const list = join(folder, 'cases.txt')
  writeFileSync(list, `${cases.join('\n')}\n`)
  const [schema, ...outcomes] = execFileSync(reader.path, [list], { encoding: 'utf8' }).trimEnd().split('\n')
  if (schema !== `schema ${reader.schema}` || outcomes.length !== read.length) {
    throw new Error(`${reader.path} answered ${schema} and ${outcomes.length} of ${read.length} documents`)
  }
  return read.map((entry, index) => ({ ...entry, outcome: outcomes[index] }))
}
