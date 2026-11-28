import { readdir, writeFile } from 'node:fs/promises'
import { dirname, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const exportRoot = resolve(projectRoot, 'out')
const staticRoot = resolve(exportRoot, '_next', 'static')

async function collectFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true })
  const nested = await Promise.all(entries.map(async (entry) => {
    const path = resolve(directory, entry.name)
    return entry.isDirectory() ? collectFiles(path) : [path]
  }))
  return nested.flat()
}

const files = await collectFiles(staticRoot)
const assets = files
  .filter((path) => /\.(?:js|css)$/i.test(path))
  .map((path) => `/${relative(exportRoot, path).split(sep).join('/')}`)
  .sort()

if (assets.length === 0) throw new Error('No exported Next.js JavaScript or CSS assets were found.')
await writeFile(resolve(exportRoot, 'offline-assets.json'), JSON.stringify(assets, null, 2))
console.log(`Wrote offline manifest with ${assets.length} local application assets.`)
