import { EventEmitter } from 'node:events'
import { describe, expect, it } from 'vitest'
import { compareVersions, selectUpdate, updateAssetName, updateMethod } from '../../src/shared/updates'
import { UpdateService } from '../../src/main/update-service'

const release = {
  tag_name: 'v0.2.0-alpha.0',
  draft: false,
  body: 'Windows support',
  assets: [
    { name: 'ReMark-0.2.0-alpha.0-setup-x64.exe' },
    { name: 'ReMark-portable-x64.exe' },
    { name: 'SHA256SUMS.txt' },
  ],
}

describe('update selection', () => {
  it('enables automatic installation only for signed Windows NSIS builds', () => {
    expect(updateMethod({ platform: 'win32', packaged: true, portable: false, signed: true })).toBe('nsis')
    expect(updateMethod({ platform: 'win32', packaged: true, portable: false, signed: false })).toBe('manual')
    expect(updateMethod({ platform: 'win32', packaged: true, portable: true, signed: true })).toBe('portable')
    expect(updateMethod({ platform: 'darwin', packaged: true, portable: false, signed: true })).toBe('manual')
  })

  it('compares numeric and prerelease versions without lexicographic mistakes', () => {
    expect(compareVersions('0.2.0-alpha.10', '0.2.0-alpha.2')).toBeGreaterThan(0)
    expect(compareVersions('0.2.0', '0.2.0-alpha.0')).toBeGreaterThan(0)
    expect(compareVersions('v0.2.0-alpha.0', '0.2.0-alpha.0')).toBe(0)
    expect(compareVersions('not-a-version', '0.2.0')).toBeNull()
  })

  it('uses the fixed portable filename and selects an actual release asset', () => {
    expect(updateAssetName('portable', '0.2.0-alpha.0', 'x64')).toBe('ReMark-portable-x64.exe')
    expect(updateAssetName('nsis', '0.2.0-alpha.0', 'x64')).toBe('ReMark-0.2.0-alpha.0-setup-x64.exe')
    const update = selectUpdate([release], '0.1.0-alpha.4', 'portable', 'x64')
    expect(update?.version).toBe('0.2.0-alpha.0')
    expect(update?.downloadUrl).toBe('https://github.com/RenQilei/ReMark/releases/download/v0.2.0-alpha.0/ReMark-portable-x64.exe')
    expect(update?.checksumUrl).toContain('/SHA256SUMS.txt')
    expect(selectUpdate([release], '0.2.0-alpha.0', 'portable', 'x64')).toBeNull()
  })
})

describe('UpdateService', () => {
  const host = {
    dirtyDocumentIds: () => [] as number[],
    sendToDocument: () => {},
    openUpdates: () => {},
    publishUpdates: () => {},
  }

  it('does not initialize the native updater for unsigned or portable builds', async () => {
    let updaterCreated = false
    for (const portable of [false, true]) {
      const service = new UpdateService({
        environment: { platform: 'win32', packaged: true, portable, signed: false, version: '0.1.0-alpha.4', arch: 'x64' },
        host,
        loadReleases: async () => [release],
        updaterFactory: async () => { updaterCreated = true; throw new Error('must not load') },
      })
      const state = await service.check()
      expect(state.status).toBe('available')
      expect(state.method).toBe(portable ? 'portable' : 'manual')
    }
    expect(updaterCreated).toBe(false)
  })

  it('checks and downloads signed NSIS updates through electron-updater', async () => {
    class Updater extends EventEmitter {
      autoDownload = true
      autoInstallOnAppQuit = true
      checked = 0
      async checkForUpdates() { this.checked += 1; return {} }
      async downloadUpdate() { this.emit('download-progress', { percent: 50 }); return ['update.exe'] }
      quitAndInstall() {}
    }
    const updater = new Updater()
    const service = new UpdateService({
      environment: { platform: 'win32', packaged: true, portable: false, signed: true, version: '0.1.0-alpha.4', arch: 'x64' },
      host,
      loadReleases: async () => [release],
      updaterFactory: async () => updater,
    })
    expect((await service.check()).status).toBe('available')
    expect((await service.download()).status).toBe('downloaded')
    expect(updater.checked).toBe(1)
    expect(updater.autoDownload).toBe(false)
    expect(updater.autoInstallOnAppQuit).toBe(false)
  })

  it('waits for dirty documents to be saved before installing', async () => {
    let dirty = [7]
    let quit = 0
    let channel = ''
    const updater = Object.assign(new EventEmitter(), {
      autoDownload: true,
      autoInstallOnAppQuit: true,
      checkForUpdates: async () => ({}),
      downloadUpdate: async () => ['update.exe'],
      quitAndInstall: () => { quit += 1 },
    })
    const service = new UpdateService({
      environment: { platform: 'win32', packaged: true, portable: false, signed: true, version: '0.1.0-alpha.4', arch: 'x64' },
      host: { dirtyDocumentIds: () => dirty, sendToDocument: (_id, value) => { channel = value }, openUpdates: () => {}, publishUpdates: () => {} },
      loadReleases: async () => [release],
      updaterFactory: async () => updater,
    })
    await service.check()
    await service.download()
    await service.install()
    expect(channel).toBe('document:update-save-request')
    expect(quit).toBe(0)
    dirty = []
    await service.documentReady(7)
    expect(quit).toBe(1)
  })
})
