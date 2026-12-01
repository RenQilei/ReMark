import { app, dialog, ipcMain, nativeTheme, net, protocol } from 'electron'
import path from 'node:path'
import { readFileSync } from 'node:fs'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { installApplicationMenu } from './app-menu'
import { setWindowZoom, stepWindowZoom } from './window-zoom'
import { resolveUserDataPath } from './user-data'
import type { ZoomDirection } from '../shared/zoom'
import { SettingsService } from './settings-service'
import { DocumentService } from './document-service'
import { FileService } from './file-service'
import { RecoveryService } from './recovery-service'
import { TabManager } from './tab-manager'
import { UpdateService } from './update-service'
import type { OpenedFile } from '../shared/files'
import type { EditorMode } from '../shared/documents'
import type { DocumentCommand, DocumentPresentation } from '../shared/tabs'

app.setName('ReMark')
protocol.registerSchemesAsPrivileged([{ scheme: 'remark-asset', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }])
app.setPath('userData', resolveUserDataPath(app.getPath('appData'), process.env.REMARK_USER_DATA_DIR))

const currentDir = path.dirname(fileURLToPath(import.meta.url))
const settings = new SettingsService(path.join(app.getPath('userData'), 'settings.json'))
const recovery = new RecoveryService(path.join(app.getPath('userData'), 'recovery'))
const documents = new DocumentService(new FileService(), recovery)
const tabs = new TabManager(documents, settings, currentDir)
const updates = new UpdateService({
  environment: {
    platform: process.env.REMARK_TEST_MODE && process.env.REMARK_TEST_PLATFORM ? process.env.REMARK_TEST_PLATFORM : process.platform,
    packaged: app.isPackaged || Boolean(process.env.REMARK_TEST_MODE && process.env.REMARK_TEST_PACKAGED),
    portable: Boolean(process.env.PORTABLE_EXECUTABLE_FILE || (process.env.REMARK_TEST_MODE && process.env.REMARK_TEST_PORTABLE)),
    signed: __REMARK_WINDOWS_SIGNED__,
    version: JSON.parse(readFileSync(path.join(currentDir, '../../package.json'), 'utf8')).version as string,
    arch: process.env.REMARK_TEST_MODE && process.env.REMARK_TEST_ARCH ? process.env.REMARK_TEST_ARCH : process.arch,
  },
  host: tabs,
})
const hasSingleInstanceLock = app.requestSingleInstanceLock()
if (!hasSingleInstanceLock) app.quit()
let pendingFiles = process.argv.slice(1).filter((argument) => /\.(md|markdown|mdown|mkd)$/i.test(argument))

function senderId(event: Electron.IpcMainInvokeEvent): number {
  return event.sender.id
}

app.on('second-instance', (_event, argv) => {
  const files = argv.slice(1).filter((argument) => /\.(md|markdown|mdown|mkd)$/i.test(argument))
  if (files.length === 0) tabs.showFocused()
  else for (const filePath of files) tabs.open(filePath)
})

app.on('open-file', (event, filePath) => {
  event.preventDefault()
  if (app.isReady()) tabs.open(filePath)
  else pendingFiles.push(filePath)
})
app.on('new-window-for-tab', () => tabs.open(null, { isNew: true }))
app.on('window-all-closed', () => app.quit())
app.on('activate', () => {
  if (tabs.windowCount === 0) tabs.open()
})

if (hasSingleInstanceLock) void app.whenReady().then(async () => {
  const currentSettings = await settings.load()
  nativeTheme.themeSource = currentSettings.appearance
  installApplicationMenu(tabs, updates)
  protocol.handle('remark-asset', (request) => {
    try {
      const url = new URL(request.url)
      const documentId = /^doc-(\d+)$/.exec(url.hostname)?.[1]
      if (!documentId) return new Response('Invalid document', { status: 400 })
      const filePath = documents.resolveAsset(Number(documentId), decodeURIComponent(url.pathname.slice(1)))
      return net.fetch(pathToFileURL(filePath).toString())
    } catch {
      return new Response('Asset not authorized', { status: 403 })
    }
  })

  ipcMain.handle('bootstrap:get', (event) => documents.bootstrap(senderId(event)))
  ipcMain.handle('shell:get-state', (event) => tabs.shellState(event.sender))
  ipcMain.handle('updates:get-state', () => updates.getState())
  ipcMain.handle('updates:check', () => updates.check())
  ipcMain.handle('updates:download', () => updates.download())
  ipcMain.handle('updates:install', () => updates.install())
  ipcMain.handle('updates:open-download', (_event, kind: 'package' | 'checksum' | 'notes') => updates.openDownload(kind))
  ipcMain.handle('updates:document-ready', (event) => updates.documentReady(event.sender.id))
  ipcMain.handle('updates:cancel-install', () => updates.cancelInstall())
  ipcMain.handle('tabs:activate', (event, id: number) => tabs.activateFromShell(event.sender, id))
  ipcMain.handle('tabs:close', (event, id: number) => tabs.closeFromShell(event.sender, id))
  ipcMain.handle('tabs:new', (event) => tabs.newFromShell(event.sender))
  ipcMain.handle('tabs:detach', (event, id: number) => tabs.detachFromShell(event.sender, id))
  ipcMain.handle('tabs:move', (event, id: number) => tabs.moveFromShell(event.sender, id))
  ipcMain.handle('editor:command', (event, command: DocumentCommand) => tabs.command(event.sender, command))
  ipcMain.on('document:presentation', (event, presentation: DocumentPresentation) => tabs.updatePresentation(event.sender, presentation))
  ipcMain.handle('settings:get', () => settings.get())
  ipcMain.handle('settings:update', async (_event, patch) => {
    const updated = await settings.update(patch)
    nativeTheme.themeSource = updated.appearance
    tabs.settingsChanged(updated)
    return updated
  })
  ipcMain.handle('settings:open', (event) => tabs.openSettingsForSender(event.sender))
  ipcMain.handle('window:zoom:get', (event) => event.sender.getZoomFactor())
  ipcMain.handle('window:zoom:set', (event, factor: number) => setWindowZoom(event.sender, factor))
  ipcMain.handle('window:zoom:step', (event, direction: ZoomDirection) => stepWindowZoom(event.sender, direction))
  ipcMain.handle('dialog:open', () => tabs.showOpenDialog())
  ipcMain.handle('document:new', () => tabs.open(null, { isNew: true }))
  ipcMain.handle('document:import-images', (event) => documents.importImages(senderId(event)))
  ipcMain.handle('document:save', (event, markdown: string) => documents.save(senderId(event), markdown))
  ipcMain.handle('document:save-as', async (event, markdown: string) => {
    const opened = await documents.saveAs(senderId(event), markdown)
    if (opened) tabs.documentSavedAs(senderId(event), opened.filePath)
    return opened
  })
  ipcMain.handle('document:open-paths', (_event, paths: string[]) => {
    for (const filePath of paths.filter((candidate) => /\.(md|markdown|mdown|mkd)$/i.test(candidate))) tabs.open(filePath)
  })
  ipcMain.handle('document:accept-external', (event, opened: OpenedFile) => documents.acceptExternal(senderId(event), opened))
  ipcMain.handle('document:dirty', (event, dirty: boolean) => documents.setDirty(senderId(event), dirty))
  ipcMain.handle('document:recovery', (event, input: { markdown: string; savedMarkdown: string; mode: EditorMode; dirty: boolean }) => documents.writeRecovery(senderId(event), input))
  ipcMain.handle('document:close', (event, discard: boolean) => documents.close(senderId(event), discard))
  ipcMain.handle('document:close-cancel', (event) => tabs.cancelClose(senderId(event)))

  const initialFiles = pendingFiles
  pendingFiles = []
  const snapshots = await recovery.list()
  if (initialFiles.length > 0 || snapshots.length === 0) {
    if (initialFiles.length === 0) tabs.open()
    else for (const filePath of initialFiles) tabs.open(filePath)
  }
  for (const snapshot of snapshots) tabs.open(snapshot.filePath, { recoveryId: snapshot.id })

  if (app.isPackaged && !process.env.REMARK_TEST_MODE && initialFiles.length === 0) {
    const result = await dialog.showOpenDialog({
      title: '打开 Markdown 文件',
      properties: ['openFile'],
      filters: [{ name: 'Markdown', extensions: ['md', 'markdown', 'mdown', 'mkd'] }],
    })
    if (!result.canceled && result.filePaths[0]) tabs.open(result.filePaths[0])
  }
})
