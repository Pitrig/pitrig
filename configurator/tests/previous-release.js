import { execFileSync, spawnSync } from 'node:child_process'
import { mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { runnerImport } from 'vite'

const CONFIGURATOR = dirname(dirname(fileURLToPath(import.meta.url)))
export const REPOSITORY = dirname(CONFIGURATOR)
const OUTPUT_LIMIT = 256 * 1024 * 1024
const TEMPLATE_FILE = /\.(json|pitrigdash)$/
const RELEASE_HEADING = /^## (\S+) — \S+ — firmware \S+$/gm
const EXPORTED = /^export (?:declare )?(?:async )?(?:abstract )?(?:function\s*\*?|const|class|let|enum) ?(\w+)/gm
const ENTRY = 'virtual:previous-release-code'
const ELECTRON = 'virtual:electron-in-node'

function git(...arguments_) {
  return execFileSync('git', arguments_, { cwd: REPOSITORY, maxBuffer: OUTPUT_LIMIT })
}

function tagExists(tag) {
  return spawnSync('git', ['rev-parse', '--quiet', '--verify', `refs/tags/${tag}`], { cwd: REPOSITORY }).status === 0
}

export function previousReleaseTag() {
  const chosen = process.env.PITRIG_PREVIOUS_RELEASE
  if (chosen && !tagExists(chosen)) throw new Error(`PITRIG_PREVIOUS_RELEASE names ${chosen}, no tag in this checkout`)
  if (chosen) return chosen
  const changelog = readFileSync(join(REPOSITORY, 'CHANGELOG.md'), 'utf8')
  for (const [, version] of changelog.matchAll(RELEASE_HEADING)) {
    if (tagExists(`v${version}`)) return `v${version}`
  }
  return undefined
}

export function releasedFiles(tag, folder) {
  const prefix = `configurator/${folder}/`
  return git('ls-tree', '-r', '--name-only', tag, prefix)
    .toString('utf8')
    .split('\n')
    .filter((path) => TEMPLATE_FILE.test(path))
    .map((path) => ({ name: path.slice(prefix.length), bytes: git('show', `${tag}:${path}`) }))
}

export function firstCommitAdding(folder) {
  const commits = git('log', '--diff-filter=A', '--format=%H', '--', `configurator/${folder}`).toString('utf8')
  return commits.trim().split('\n').filter(Boolean).at(-1)
}

export function currentFiles(folder) {
  const directory = join(CONFIGURATOR, folder)
  return readdirSync(directory, { recursive: true })
    .filter((name) => TEMPLATE_FILE.test(name))
    .sort()
    .map((name) => ({ name, bytes: readFileSync(join(directory, name)) }))
}

export function extractRelease(tag, paths, root) {
  const archive = 'release.tar'
  git('archive', `--output=${join(root, archive)}`, tag, ...paths)
  execFileSync('tar', ['-x', '-f', archive], { cwd: root })
  rmSync(join(root, archive))
}

export function releasedConfigurator(tag) {
  const root = mkdtempSync(join(tmpdir(), 'pitrig-release-'))
  const remove = () => rmSync(root, { recursive: true, force: true })
  try {
    extractRelease(tag, ['configurator/src/main', 'configurator/src/shared'], root)
    symlinkSync(join(CONFIGURATOR, 'node_modules'), join(root, 'configurator', 'node_modules'), 'junction')
  } catch (error) {
    remove()
    throw error
  }
  return { base: join(root, 'configurator'), remove }
}

function exporters(base) {
  const found = new Map()
  for (const part of ['main', 'shared']) {
    const folder = join(base, 'src', part)
    for (const name of readdirSync(folder, { recursive: true }).filter((file) => /\.tsx?$/.test(file))) {
      const path = join(folder, name)
      for (const [, symbol] of readFileSync(path, 'utf8').matchAll(EXPORTED)) {
        found.set(symbol, [...(found.get(symbol) ?? []), path])
      }
    }
  }
  return found
}

export async function configuratorCode(symbols, base = CONFIGURATOR) {
  const owners = exporters(base)
  const entry = symbols
    .flatMap((wanted) => {
      const symbol = wanted.replace(/\?$/, '')
      const files = owners.get(symbol) ?? []
      if (files.length === 0 && symbol !== wanted) return []
      if (files.length !== 1) throw new Error(`${files.length} files in ${base} export ${symbol}`)
      return [`export { ${symbol} } from ${JSON.stringify(files[0].split(sep).join('/'))}`]
    })
    .join('\n')
  const modules = { [`\0${ENTRY}`]: entry, [`\0${ELECTRON}`]: 'export const nativeImage = undefined' }
  const plugin = {
    name: 'previous-release-code',
    resolveId: (id) => (`\0${id}` in modules ? `\0${id}` : undefined),
    load: (id) => modules[id]
  }
  const options = {
    root: base,
    configFile: false,
    logLevel: 'error',
    plugins: [plugin],
    resolve: { alias: { '@shared': join(base, 'src/shared'), electron: ELECTRON } }
  }
  return (await runnerImport(ENTRY, options)).module
}
