import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import type { Plugin } from 'vite'

const NOTICES = resolve('out/notices/third-party.txt')
const LICENCE_FILE = /^(licen[cs]e|copying|notice)/i
const RULE = '='.repeat(80)

interface PackageFacts {
  name?: string
  version?: string
}

export function thirdPartyNotices(): Plugin {
  const notices = new Map<string, string>()
  return {
    name: 'pitrig-third-party-notices',
    apply: 'build',
    generateBundle(_options, bundle) {
      const bundled = Object.values(bundle).flatMap((file) =>
        file.type === 'chunk' ? Object.keys(file.modules) : []
      )
      const styles = [...this.getWatchFiles()].filter((file) => file.endsWith('.css'))
      for (const file of [...bundled, ...styles]) {
        const folder = packageFolder(file)
        if (folder) notices.set(...noticeOf(folder))
      }
      mkdirSync(dirname(NOTICES), { recursive: true })
      const sorted = [...notices].sort(([left], [right]) => left.localeCompare(right))
      writeFileSync(NOTICES, sorted.map(([title, text]) => `${RULE}\n${title}\n${RULE}\n\n${text}\n`).join('\n'))
    }
  }
}

function packageFolder(id: string): string | undefined {
  const file = id.replace(/^\0/, '').replace(/\?.*$/, '').replaceAll('\\', '/')
  if (!file.includes('/node_modules/')) return undefined
  for (let folder = dirname(file); folder !== dirname(folder); folder = dirname(folder)) {
    if (factsOf(folder)?.name) return folder
  }
  return undefined
}

function factsOf(folder: string): PackageFacts | undefined {
  const path = join(folder, 'package.json')
  return existsSync(path) ? (JSON.parse(readFileSync(path, 'utf8')) as PackageFacts) : undefined
}

function noticeOf(folder: string): [string, string] {
  const facts = factsOf(folder)
  const files = readdirSync(folder).filter((file) => LICENCE_FILE.test(file)).sort()
  if (files.length === 0) throw new Error(`${folder} is bundled and has no licence file`)
  const text = files.map((file) => readFileSync(join(folder, file), 'utf8').trim()).join('\n\n')
  return [`${facts?.name} ${facts?.version}`, text]
}
