import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const builder = readFileSync('electron-builder.yml', 'utf8')

describe('Windows packaging', () => {
  it('contains the confirmed icon at standard Windows sizes', () => {
    const icon = readFileSync('build/icon.ico')
    expect(icon.readUInt16LE(0)).toBe(0)
    expect(icon.readUInt16LE(2)).toBe(1)
    expect(icon.readUInt16LE(4)).toBe(7)
    const sizes: number[] = []
    for (let index = 0; index < 7; index += 1) {
      const offset = 6 + index * 16
      const size = icon[offset] || 256
      sizes.push(size)
      expect(icon[offset + 1] || 256).toBe(size)
      expect(icon.readUInt16LE(offset + 6)).toBe(32)
      const dataOffset = icon.readUInt32LE(offset + 12)
      expect(icon.subarray(dataOffset, dataOffset + 8).toString('hex')).toBe('89504e470d0a1a0a')
    }
    expect(sizes).toEqual([16, 24, 32, 48, 64, 128, 256])
  })

  it('invokes electron-builder through its cross-platform Node CLI', () => {
    const script = readFileSync('scripts/build-windows.mjs', 'utf8')
    expect(script).toContain("spawnSync(process.execPath, [path.resolve('node_modules/electron-builder/cli.js'), ...args]")
  })

  it('accepts an NSIS installation recorded through its uninstall path', () => {
    const script = readFileSync('scripts/smoke-windows.mjs', 'utf8')
    expect(script).toContain('UninstallString')
    expect(script).toContain('registration.UninstallString.trim()')
    expect(script).toContain('uninstallPath?.[1] ?? uninstallPath?.[2]')
  })

  it('validates the portable document window instead of only its bootstrap process', () => {
    const script = readFileSync('scripts/smoke-windows.mjs', 'utf8')
    expect(script).toContain('MainWindowTitle')
  })

  it('configures per-user NSIS and a version-independent portable filename', () => {
    expect(builder).toContain('oneClick: false')
    expect(builder).toContain('perMachine: false')
    expect(builder).toContain('allowToChangeInstallationDirectory: true')
    expect(builder).toContain('artifactName: ${productName}-${version}-setup-${arch}.${ext}')
    expect(builder).toContain('artifactName: ${productName}-portable-${arch}.${ext}')
    expect(builder).toContain('requestExecutionLevel: user')
    expect(builder).toContain('icon: build/icon.ico')
    for (const extension of ['md', 'markdown', 'mdown', 'mkd']) expect(builder).toContain(`- ${extension}`)
  })
})
