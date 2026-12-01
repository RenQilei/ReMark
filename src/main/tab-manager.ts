import { app, BrowserWindow, dialog, nativeTheme, systemPreferences, WebContentsView } from 'electron'
import type { WebContents } from 'electron'
import path from 'node:path'
import { fileDisplayName } from '../shared/files'
import type { DocumentCommand, DocumentPresentation, DocumentTab, ShellState } from '../shared/tabs'
import type { UpdateState } from '../shared/updates'
import { activateDocumentTab, insertDocumentTab, removeDocumentTab } from './tab-model'
import { installWindowZoom } from './window-zoom'
import type { DocumentService } from './document-service'
import type { SettingsService } from './settings-service'

interface DocumentView {
  view: WebContentsView
  host: DocumentHost
  filePath: string | null
}

interface DocumentHost {
  window: BrowserWindow
  tabs: DocumentTab[]
  activeId: number | null
  pendingClose: boolean
}

type QueuedDocumentCommand = DocumentCommand | { type: 'channel'; channel: string }

interface OpenDocumentOptions {
  isNew?: boolean
  recoveryId?: string
  host?: DocumentHost
}

const CHROME_HEIGHT = 94

export class TabManager {
  private readonly hosts = new Map<number, DocumentHost>()
  private readonly views = new Map<number, DocumentView>()
  private readonly paths = new Map<string, number>()
  private readonly pendingCommands = new Map<number, QueuedDocumentCommand[]>()

  constructor(
    private readonly documents: DocumentService,
    private readonly settings: SettingsService,
    private readonly rendererDirectory: string,
  ) {}

  get windowCount(): number {
    return this.hosts.size
  }

  open(filePath: string | null = null, options: OpenDocumentOptions = {}): WebContents {
    const documentKey = filePath ? this.documentKey(filePath) : null
    const existingId = documentKey ? this.paths.get(documentKey) : undefined
    if (existingId !== undefined) {
      this.activate(existingId)
      return this.views.get(existingId)!.view.webContents
    }

    const host = options.host ?? this.preferredHost() ?? this.createHost()
    const view = new WebContentsView({
      webPreferences: {
        preload: path.join(this.rendererDirectory, '../preload/index.cjs'),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
      },
    })
    const contents = view.webContents
    const id = contents.id
    const documentView: DocumentView = { view, host, filePath }
    this.views.set(id, documentView)
    if (documentKey) {
      this.paths.set(documentKey, id)
      app.addRecentDocument(filePath!)
    }
    const selection = insertDocumentTab(host.tabs, host.activeId, {
      id,
      title: fileDisplayName(filePath ?? '') || '未命名.md',
      filePath,
      dirty: false,
      mode: this.settings.get().defaultMode,
      ready: false,
    })
    host.tabs = selection.tabs
    host.activeId = selection.activeId
    this.documents.register(contents, () => documentView.host.window, () => this.destroy(id), filePath, {
      demo: process.env.REMARK_DEMO === '1',
      isNew: options.isNew ?? false,
      recoveryId: options.recoveryId,
    })
    installWindowZoom(contents)
    host.window.contentView.addChildView(view)
    this.layout(host)
    this.activate(id)
    contents.once('destroyed', () => this.remove(id, false))
    contents.once('did-finish-load', () => {
      const current = this.views.get(id)
      if (!current) return
      current.host.window.show()
      if (current.host.activeId === id) this.activate(id)
    })
    if (process.env.ELECTRON_RENDERER_URL) void contents.loadURL(process.env.ELECTRON_RENDERER_URL)
    else void contents.loadFile(path.join(this.rendererDirectory, '../renderer/index.html'))
    return contents
  }

  activate(id: number): void {
    const documentView = this.views.get(id)
    if (!documentView || documentView.view.webContents.isDestroyed()) return
    const { host, view } = documentView
    const selection = activateDocumentTab(host.tabs, id)
    host.tabs = selection.tabs
    host.activeId = selection.activeId
    for (const candidate of host.tabs) {
      const child = this.views.get(candidate.id)?.view
      if (!child || child === view) continue
      child.setVisible(false)
    }
    host.window.contentView.removeChildView(view)
    host.window.contentView.addChildView(view)
    view.setVisible(true)
    this.layout(host)
    this.sync(host)
    if (host.window.isMinimized()) host.window.restore()
    host.window.show()
    host.window.focus()
    view.webContents.focus()
  }

  requestClose(id: number, closingHost = false): void {
    const documentView = this.views.get(id)
    if (!documentView) return
    if (closingHost) documentView.host.pendingClose = true
    if (this.documents.isDirty(id) && !this.documents.shouldForceClose(id)) {
      documentView.view.webContents.send('document:close-request')
      return
    }
    this.destroy(id)
  }

  cancelClose(id: number): void {
    const documentView = this.views.get(id)
    if (documentView) documentView.host.pendingClose = false
  }

  closeActive(window = BrowserWindow.getFocusedWindow()): void {
    const host = window ? this.hosts.get(window.id) : undefined
    if (host?.activeId !== null && host?.activeId !== undefined) this.requestClose(host.activeId)
  }

  command(sender: WebContents, command: DocumentCommand): void {
    const host = this.hostForShell(sender)
    if (!host || host.activeId === null) return
    this.dispatch(host.activeId, command)
  }

  sendToActive(channel: string, window = BrowserWindow.getFocusedWindow()): void {
    const host = window ? this.hosts.get(window.id) : undefined
    if (!host || host.activeId === null) return
    this.dispatch(host.activeId, { type: 'channel', channel })
  }

  activeContents(window = BrowserWindow.getFocusedWindow()): WebContents | null {
    const host = window ? this.hosts.get(window.id) : undefined
    return host?.activeId === null || host?.activeId === undefined ? null : (this.views.get(host.activeId)?.view.webContents ?? null)
  }

  openSettings(window = BrowserWindow.getFocusedWindow()): void {
    const host = window ? this.hosts.get(window.id) : this.hosts.values().next().value
    if (!host) return
    const show = () => {
      host.window.webContents.send('settings:open')
      host.window.webContents.focus()
    }
    if (host.window.webContents.isLoading()) host.window.webContents.once('did-finish-load', show)
    else show()
  }

  async showOpenDialog(window = BrowserWindow.getFocusedWindow()): Promise<void> {
    const host = window ? this.hosts.get(window.id) : this.hosts.values().next().value
    if (!host) return
    const result = await dialog.showOpenDialog(host.window, {
      title: '打开 Markdown 文件',
      properties: ['openFile', 'multiSelections'],
      filters: [{ name: 'Markdown', extensions: ['md', 'markdown', 'mdown', 'mkd'] }],
    })
    if (result.canceled) return
    for (const filePath of result.filePaths) this.open(filePath, { host: this.hostForOpen(host) })
  }

  openSettingsForSender(sender: WebContents): void {
    const host = this.hostForShell(sender) ?? this.hostForDocument(sender)
    if (host) this.openSettings(host.window)
  }

  shellState(sender: WebContents): ShellState {
    const host = this.hostForShell(sender)
    if (!host) throw new Error('IPC sender is not a tab host')
    return { tabs: host.tabs.map((tab) => ({ ...tab })), activeId: host.activeId, settings: this.settings.get() }
  }

  activateFromShell(sender: WebContents, id: number): void {
    const host = this.hostForShell(sender)
    if (host?.tabs.some((tab) => tab.id === id)) this.activate(id)
  }

  closeFromShell(sender: WebContents, id: number): void {
    const host = this.hostForShell(sender)
    if (host?.tabs.some((tab) => tab.id === id)) this.requestClose(id)
  }

  newFromShell(sender: WebContents): void {
    const host = this.hostForShell(sender)
    if (host) this.open(null, { isNew: true, host: this.hostForOpen(host) })
  }

  detachFromShell(sender: WebContents, id: number): void {
    const host = this.hostForShell(sender)
    if (host?.tabs.some((tab) => tab.id === id)) this.detach(id)
  }

  moveFromShell(sender: WebContents, id: number): void {
    const target = this.hostForShell(sender)
    if (target) this.moveToHost(id, target)
  }

  detach(id: number): void {
    const documentView = this.views.get(id)
    if (!documentView) return
    const source = documentView.host
    if (source.tabs.length <= 1) return
    const target = this.createHost()
    const bounds = source.window.getBounds()
    target.window.setBounds({ ...bounds, x: bounds.x + 30, y: bounds.y + 30 })
    this.moveToHost(id, target)
  }

  mergeWindows(window = BrowserWindow.getFocusedWindow()): void {
    const target = window ? this.hosts.get(window.id) : undefined
    if (!target) return
    for (const host of [...this.hosts.values()]) {
      if (host === target) continue
      for (const tab of [...host.tabs]) this.moveToHost(tab.id, target)
    }
  }

  documentSavedAs(id: number, filePath: string): void {
    const documentView = this.views.get(id)
    if (!documentView) return
    const key = this.documentKey(filePath)
    for (const [candidate, documentId] of this.paths) if (documentId === id) this.paths.delete(candidate)
    this.paths.set(key, id)
    documentView.filePath = filePath
    const tab = this.tab(id)
    if (tab) {
      tab.filePath = filePath
      tab.title = fileDisplayName(filePath)
    }
    app.addRecentDocument(filePath)
    this.sync(documentView.host)
  }

  updatePresentation(sender: WebContents, presentation: DocumentPresentation): void {
    const documentView = this.views.get(sender.id)
    const tab = this.tab(sender.id)
    if (!documentView || !tab) return
    tab.title = presentation.title
    tab.dirty = presentation.dirty
    tab.mode = presentation.mode
    tab.ready = true
    this.flush(sender.id)
    this.sync(documentView.host)
  }

  settingsChanged(settings: ShellState['settings']): void {
    for (const host of this.hosts.values()) host.window.webContents.send('settings:changed', settings)
    for (const documentView of this.views.values()) documentView.view.webContents.send('settings:changed', settings)
  }

  private dispatch(id: number, command: QueuedDocumentCommand): void {
    const tab = this.tab(id)
    if (!tab) return
    if (!tab.ready) {
      const pending = this.pendingCommands.get(id) ?? []
      pending.push(command)
      this.pendingCommands.set(id, pending)
      return
    }
    this.deliver(id, command)
  }

  private flush(id: number): void {
    const pending = this.pendingCommands.get(id) ?? []
    this.pendingCommands.delete(id)
    for (const command of pending) this.deliver(id, command)
  }

  private deliver(id: number, command: QueuedDocumentCommand): void {
    const contents = this.views.get(id)?.view.webContents
    if (!contents || contents.isDestroyed()) return
    if (command.type === 'channel') contents.send(command.channel)
    else contents.send('editor:command', command)
    contents.focus()
  }

  dirtyDocumentIds(): number[] {
    return [...this.views.keys()].filter((id) => this.documents.isDirty(id))
  }

  sendToDocument(id: number, channel: string): void {
    const documentView = this.views.get(id)
    if (!documentView) return
    this.activate(id)
    documentView.view.webContents.send(channel)
  }

  publishUpdates(state: UpdateState): void {
    for (const host of this.hosts.values()) host.window.webContents.send('updates:changed', state)
  }

  openUpdates(window = BrowserWindow.getFocusedWindow()): void {
    const host = window ? this.hosts.get(window.id) : this.hosts.values().next().value
    if (!host) return
    const show = () => {
      host.window.webContents.send('updates:open')
      host.window.webContents.focus()
    }
    if (host.window.webContents.isLoading()) host.window.webContents.once('did-finish-load', show)
    else show()
  }

  showFocused(): void {
    const host = this.hosts.get(BrowserWindow.getFocusedWindow()?.id ?? -1) ?? this.hosts.values().next().value
    if (!host) return
    host.window.show()
    host.window.focus()
  }

  private createHost(): DocumentHost {
    const window = new BrowserWindow({
      width: 1120,
      height: 780,
      minWidth: 720,
      minHeight: 520,
      show: false,
      title: 'ReMark',
      backgroundColor: nativeTheme.shouldUseDarkColors ? '#1f2023' : '#f5f5f2',
      titleBarStyle: process.platform === 'darwin' ? 'hidden' : 'default',
      trafficLightPosition: { x: 15, y: 21 },
      webPreferences: {
        preload: path.join(this.rendererDirectory, '../preload/index.cjs'),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
      },
    })
    const host: DocumentHost = { window, tabs: [], activeId: null, pendingClose: false }
    this.hosts.set(window.id, host)
    window.on('resize', () => this.layout(host))
    window.on('close', (event) => {
      const dirty = host.tabs.find((tab) => this.documents.isDirty(tab.id))
      if (!dirty) return
      event.preventDefault()
      if (!host.pendingClose) this.requestClose(dirty.id, true)
    })
    window.once('closed', () => {
      this.hosts.delete(window.id)
      for (const tab of host.tabs) this.remove(tab.id, true)
    })
    if (process.env.ELECTRON_RENDERER_URL) void window.loadURL(new URL('tabs.html', process.env.ELECTRON_RENDERER_URL).toString())
    else void window.loadFile(path.join(this.rendererDirectory, '../renderer/tabs.html'))
    return host
  }

  private destroy(id: number): void {
    const documentView = this.views.get(id)
    if (!documentView) return
    const { host } = documentView
    this.remove(id, true)
    if (host.window.isDestroyed()) return
    if (host.tabs.length === 0) {
      host.window.close()
      return
    }
    this.layout(host)
    this.sync(host)
    if (host.pendingClose) {
      host.pendingClose = false
      host.window.close()
    }
  }

  private remove(id: number, closeContents: boolean): void {
    const documentView = this.views.get(id)
    if (!documentView) return
    const { host, view } = documentView
    if (!host.window.isDestroyed()) host.window.contentView.removeChildView(view)
    const selection = removeDocumentTab(host.tabs, id, host.activeId)
    host.tabs = selection.tabs
    host.activeId = selection.activeId
    for (const [key, documentId] of this.paths) if (documentId === id) this.paths.delete(key)
    this.views.delete(id)
    this.pendingCommands.delete(id)
    this.documents.unregister(id)
    if (closeContents && !view.webContents.isDestroyed()) view.webContents.close({ waitForBeforeUnload: false })
    if (!host.window.isDestroyed()) {
      const active = host.activeId === null ? null : this.views.get(host.activeId)
      if (active) {
        active.view.setVisible(true)
        active.view.webContents.focus()
      }
      this.layout(host)
      this.sync(host)
    }
  }

  private moveToHost(id: number, target: DocumentHost): void {
    const documentView = this.views.get(id)
    if (!documentView || documentView.host === target) return
    const source = documentView.host
    const tab = this.tab(id)
    if (!tab) return
    source.window.contentView.removeChildView(documentView.view)
    const previous = removeDocumentTab(source.tabs, id, source.activeId)
    source.tabs = previous.tabs
    source.activeId = previous.activeId
    documentView.host = target
    const selection = insertDocumentTab(target.tabs, target.activeId, tab)
    target.tabs = selection.tabs
    target.activeId = selection.activeId
    target.window.contentView.addChildView(documentView.view)
    this.layout(source)
    this.sync(source)
    this.activate(id)
    if (source.tabs.length === 0) source.window.close()
  }

  private preferredHost(): DocumentHost | undefined {
    const focused = BrowserWindow.getFocusedWindow()
    const host = focused ? this.hosts.get(focused.id) : this.hosts.values().next().value
    return host ? this.hostForOpen(host) : undefined
  }

  private hostForOpen(host: DocumentHost): DocumentHost | undefined {
    const behavior = this.settings.get().openWindowBehavior
    if (behavior === 'tab') return host
    if (behavior === 'window') return undefined
    if (process.platform === 'win32') return host
    return systemPreferences.getUserDefault('AppleTabbingMode', 'string') === 'always' ? host : undefined
  }

  private hostForShell(contents: WebContents): DocumentHost | undefined {
    return [...this.hosts.values()].find((host) => host.window.webContents.id === contents.id)
  }

  private hostForDocument(contents: WebContents): DocumentHost | undefined {
    return this.views.get(contents.id)?.host
  }

  private tab(id: number): DocumentTab | undefined {
    return this.views.get(id)?.host.tabs.find((tab) => tab.id === id)
  }

  private layout(host: DocumentHost): void {
    if (host.window.isDestroyed()) return
    const [width, height] = host.window.getContentSize()
    for (const tab of host.tabs) {
      this.views.get(tab.id)?.view.setBounds({ x: 0, y: CHROME_HEIGHT, width, height: Math.max(0, height - CHROME_HEIGHT) })
    }
  }

  private sync(host: DocumentHost): void {
    if (host.window.isDestroyed()) return
    const active = host.tabs.find((tab) => tab.id === host.activeId)
    host.window.setTitle(active ? `${active.dirty ? '● ' : ''}${active.title} — ReMark` : 'ReMark')
    if (process.platform === 'darwin') host.window.setDocumentEdited(active?.dirty ?? false)
    host.window.webContents.send('tabs:changed', this.shellState(host.window.webContents))
  }

  private documentKey(filePath: string): string {
    const resolved = path.resolve(filePath)
    return process.platform === 'win32' ? resolved.toLowerCase() : resolved
  }
}
