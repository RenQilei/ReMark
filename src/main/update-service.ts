import { shell } from 'electron'
import { readFile } from 'node:fs/promises'
import { selectUpdate, updateMethod } from '../shared/updates'
import type { UpdateEnvironment, UpdateRelease, UpdateState } from '../shared/updates'

interface UpdateHost {
  dirtyDocumentIds(): number[]
  sendToDocument(id: number, channel: string): void
  openUpdates(): void
  publishUpdates(state: UpdateState): void
}

interface Updater {
  autoDownload: boolean
  autoInstallOnAppQuit: boolean
  on(event: 'download-progress', listener: (progress: { percent: number }) => void): unknown
  on(event: 'update-downloaded', listener: () => void): unknown
  on(event: 'error', listener: (error: Error) => void): unknown
  checkForUpdates(): Promise<unknown>
  downloadUpdate(): Promise<string[]>
  quitAndInstall(isSilent?: boolean, isForceRunAfter?: boolean): void
}

interface UpdateServiceOptions {
  environment: UpdateEnvironment
  host: UpdateHost
  loadReleases?: () => Promise<UpdateRelease[]>
  updaterFactory?: () => Promise<Updater>
  openExternal?: (url: string) => Promise<void>
}

export class UpdateService {
  private readonly options: UpdateServiceOptions
  private readonly method: UpdateState['method']
  private state: UpdateState
  private updater: Updater | null = null
  private installRequested = false
  private readonly pendingSaves = new Set<number>()

  constructor(options: UpdateServiceOptions) {
    this.options = options
    this.method = updateMethod(options.environment)
    this.state = { status: 'idle', currentVersion: options.environment.version, method: this.method, info: null, progress: 0, message: null }
  }

  getState(): UpdateState {
    return { ...this.state, info: this.state.info ? { ...this.state.info } : null }
  }

  open(): void {
    this.options.host.openUpdates()
    void this.check()
  }

  async check(): Promise<UpdateState> {
    this.patch({ status: 'checking', progress: 0, message: null })
    try {
      const releases = await (this.options.loadReleases?.() ?? this.loadReleases())
      const macAsset = this.options.environment.platform === 'darwin'
        ? (version: string) => `ReMark-${version}${this.options.environment.signed ? '' : '-unsigned'}-${this.options.environment.arch}.dmg`
        : undefined
      const info = selectUpdate(releases, this.options.environment.version, this.method, this.options.environment.arch, macAsset)
      if (!info) {
        this.patch({ status: 'none', info: null })
        return this.getState()
      }
      this.patch({ status: 'available', info })
      if (this.method === 'nsis') await (await this.nativeUpdater()).checkForUpdates()
      return this.getState()
    } catch (error) {
      return this.fail('检查更新失败，请检查网络后重试。', error)
    }
  }

  async download(): Promise<UpdateState> {
    if (!this.state.info) return this.getState()
    if (this.method !== 'nsis') {
      await this.openDownload('package')
      return this.getState()
    }
    this.patch({ status: 'downloading', progress: 0, message: null })
    try {
      await (await this.nativeUpdater()).downloadUpdate()
      this.patch({ status: 'downloaded', progress: 100 })
      return this.getState()
    } catch (error) {
      return this.fail('下载更新失败，请重试或手动下载安装包。', error)
    }
  }

  async openDownload(kind: 'package' | 'checksum' | 'notes'): Promise<void> {
    const info = this.state.info
    if (!info) return
    const url = kind === 'package' ? info.downloadUrl : kind === 'checksum' ? info.checksumUrl : info.releaseUrl
    const target = new URL(url)
    if (target.protocol !== 'https:' || target.hostname !== 'github.com') throw new Error('Unexpected update URL')
    await (this.options.openExternal?.(url) ?? shell.openExternal(url))
  }

  async install(): Promise<void> {
    if (this.method !== 'nsis' || this.state.status !== 'downloaded') return
    const dirty = this.options.host.dirtyDocumentIds()
    if (dirty.length > 0) {
      this.installRequested = true
      this.patch({ message: '安装前需要保存所有未保存的文档。' })
      for (const id of dirty) {
        this.pendingSaves.add(id)
        this.options.host.sendToDocument(id, 'document:update-save-request')
      }
      return
    }
    this.installRequested = false
    this.pendingSaves.clear()
    const updater = await this.nativeUpdater()
    updater.quitAndInstall(false, true)
  }

  async documentReady(id: number): Promise<void> {
    this.pendingSaves.delete(id)
    if (!this.installRequested) return
    const dirty = this.options.host.dirtyDocumentIds()
    if (dirty.length === 0) await this.install()
    else this.options.host.sendToDocument(dirty[0], 'document:update-save-request')
  }

  cancelInstall(): void {
    this.installRequested = false
    this.pendingSaves.clear()
    this.patch({ message: null })
  }

  private async nativeUpdater(): Promise<Updater> {
    if (this.method !== 'nsis') throw new Error('Automatic updates are only available for signed Windows NSIS installations.')
    if (this.updater) return this.updater
    if (this.options.updaterFactory) {
      this.updater = await this.options.updaterFactory()
    } else {
      const { autoUpdater } = await import('electron-updater')
      autoUpdater.autoDownload = false
      autoUpdater.autoInstallOnAppQuit = false
      autoUpdater.on('download-progress', (progress) => {
        if (this.state.status === 'downloading') this.patch({ progress: Math.max(0, Math.min(100, progress.percent)) })
      })
      autoUpdater.on('update-downloaded', () => this.patch({ status: 'downloaded', progress: 100 }))
      autoUpdater.on('error', (error) => this.fail('更新失败，请重试或手动下载。', error))
      this.updater = autoUpdater
    }
    this.updater.autoDownload = false
    this.updater.autoInstallOnAppQuit = false
    return this.updater
  }

  private async loadReleases(): Promise<UpdateRelease[]> {
    if (process.env.REMARK_TEST_MODE && process.env.REMARK_UPDATE_FIXTURE) {
      return JSON.parse(await readFile(process.env.REMARK_UPDATE_FIXTURE, 'utf8')) as UpdateRelease[]
    }
    const response = await fetch('https://api.github.com/repos/RenQilei/ReMark/releases?per_page=30', {
      headers: { Accept: 'application/vnd.github+json', 'User-Agent': `ReMark/${this.options.environment.version}` },
    })
    if (!response.ok) throw new Error(`GitHub releases returned ${response.status}`)
    const releases: unknown = await response.json()
    if (!Array.isArray(releases)) throw new Error('Unexpected GitHub releases response')
    return releases as UpdateRelease[]
  }

  private patch(update: Partial<UpdateState>): void {
    this.state = { ...this.state, ...update }
    this.options.host.publishUpdates(this.getState())
  }

  private fail(message: string, error: unknown): UpdateState {
    const detail = error instanceof Error ? error.message : String(error)
    this.patch({ status: 'error', message: `${message}（${detail}）` })
    return this.getState()
  }
}
