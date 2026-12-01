import { Buffer } from 'node:buffer'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

const sizes = [16, 24, 32, 48, 64, 128, 256]
if (process.platform !== 'darwin') throw new Error('Generate the checked-in Windows icon on macOS with sips.')
const directory = mkdtempSync(path.join(tmpdir(), 'remark-icon-'))
try {
  const images = sizes.map((size) => {
    const file = path.join(directory, `${size}.png`)
    execFileSync('sips', ['-s', 'format', 'png', '-z', String(size), String(size), path.resolve('build/icon.svg'), '--out', file], { stdio: 'ignore' })
    const data = readFileSync(file)
    if (data.readUInt32BE(16) !== size || data.readUInt32BE(20) !== size) throw new Error(`Unexpected ${size}px icon dimensions.`)
    return { size, data }
  })
  const icon = Buffer.alloc(6 + images.length * 16)
  icon.writeUInt16LE(1, 2)
  icon.writeUInt16LE(images.length, 4)
  let offset = icon.length
  images.forEach(({ size, data }, index) => {
    const entry = 6 + index * 16
    icon[entry] = size === 256 ? 0 : size
    icon[entry + 1] = size === 256 ? 0 : size
    icon.writeUInt16LE(1, entry + 4)
    icon.writeUInt16LE(32, entry + 6)
    icon.writeUInt32LE(data.length, entry + 8)
    icon.writeUInt32LE(offset, entry + 12)
    offset += data.length
  })
  writeFileSync(path.resolve('build/icon.ico'), Buffer.concat([icon, ...images.map(({ data }) => data)]))
  console.log(`Wrote build/icon.ico with ${sizes.join(', ')}px images.`)
} finally {
  rmSync(directory, { recursive: true, force: true })
}
