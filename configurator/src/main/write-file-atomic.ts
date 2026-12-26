import { open, rename, rm } from 'node:fs/promises'

let writes = 0

export async function writeFileAtomic(path: string, data: string | Uint8Array): Promise<void> {
  writes += 1
  const temporary = `${path}.${process.pid}.${writes}.tmp`
  try {
    const file = await open(temporary, 'w')
    try {
      await file.writeFile(data)
      await file.sync()
    } finally {
      await file.close()
    }
    await rename(temporary, path)
  } catch (error) {
    await rm(temporary, { force: true }).catch(() => undefined)
    throw error
  }
}
