import { createHash } from 'node:crypto'
import { readdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'

const releaseDirectory = path.resolve('release')
const version = process.env.REMARK_VERSION ?? process.env.npm_package_version ?? JSON.parse(await readFile(path.resolve('package.json'), 'utf8')).version
const expected = new Set([
  `ReMark-${version}-arm64.dmg`,
  `ReMark-${version}-x64.dmg`,
  `ReMark-${version}-unsigned-arm64.dmg`,
  `ReMark-${version}-unsigned-x64.dmg`,
  `ReMark-${version}-setup-x64.exe`,
  'ReMark-portable-x64.exe',
])
const files = (await readdir(releaseDirectory)).filter((file) => expected.has(file)).sort()
if (files.length === 0) throw new Error(`No ReMark ${version} packages found.`)
const lines = await Promise.all(files.map(async (file) => {
  const hash = createHash('sha256').update(await readFile(path.join(releaseDirectory, file))).digest('hex')
  return `${hash}  ${file}`
}))
await writeFile(path.join(releaseDirectory, 'SHA256SUMS.txt'), `${lines.join('\n')}\n`)
console.log(`Wrote checksums for ${files.length} ReMark ${version} packages.`)
