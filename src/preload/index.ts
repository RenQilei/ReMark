import { contextBridge, ipcRenderer, webUtils } from 'electron'
import type { RemarkAPI } from '../shared/api'
import type { AppSettings } from '../shared/settings'
import type { OpenedFile } from '../shared/files'

function subscribe<T>(channel: string, callback: (value: T) => void): () => void {
  const listener = (_event: Electron.IpcRendererEvent, value: T) => callback(value)
  ipcRenderer.on(channel, listener)
  return () => ipcRenderer.removeListener(channel, listener)
}

const api: RemarkAPI = {
  getBootstrap: () => ipcRenderer.invoke('bootstrap:get'),
  getShellState: () => ipcRenderer.invoke('shell:get-state'),
  getUpdateState: () => ipcRenderer.invoke('updates:get-state'),
  checkUpdates: () => ipcRenderer.invoke('updates:check'),
  downloadUpdate: () => ipcRenderer.invoke('updates:download'),
  installUpdate: () => ipcRenderer.invoke('updates:install'),
  openUpdateDownload: (kind) => ipcRenderer.invoke('updates:open-download', kind),
  updateReady: () => ipcRenderer.invoke('updates:document-ready'),
  cancelUpdateInstall: () => ipcRenderer.invoke('updates:cancel-install'),
  activateTab: (id) => ipcRenderer.invoke('tabs:activate', id),
  closeTab: (id) => ipcRenderer.invoke('tabs:close', id),
  newTab: () => ipcRenderer.invoke('tabs:new'),
  detachTab: (id) => ipcRenderer.invoke('tabs:detach', id),
  moveTab: (id) => ipcRenderer.invoke('tabs:move', id),
  sendCommand: (command) => ipcRenderer.invoke('editor:command', command),
  presentDocument: (presentation) => ipcRenderer.send('document:presentation', presentation),
  cancelClose: () => ipcRenderer.invoke('document:close-cancel'),
  openSettings: () => ipcRenderer.invoke('settings:open'),
  getSettings: () => ipcRenderer.invoke('settings:get'),
  updateSettings: (patch) => ipcRenderer.invoke('settings:update', patch),
  requestOpen: () => ipcRenderer.invoke('dialog:open'),
  newDocument: () => ipcRenderer.invoke('document:new'),
  importImages: () => ipcRenderer.invoke('document:import-images'),
  saveDocument: (markdown) => ipcRenderer.invoke('document:save', markdown),
  saveDocumentAs: (markdown) => ipcRenderer.invoke('document:save-as', markdown),
  acceptExternal: (opened) => ipcRenderer.invoke('document:accept-external', opened),
  setDirty: (dirty) => ipcRenderer.invoke('document:dirty', dirty),
  writeRecovery: (input) => ipcRenderer.invoke('document:recovery', input),
  closeWindow: (discard) => ipcRenderer.invoke('document:close', discard),
  getZoomFactor: () => ipcRenderer.invoke('window:zoom:get'),
  setZoomFactor: (factor) => ipcRenderer.invoke('window:zoom:set', factor),
  stepZoom: (direction) => ipcRenderer.invoke('window:zoom:step', direction),
  onZoomChanged: (callback) => subscribe<number>('zoom:changed', callback),
  onSettingsChanged: (callback) => subscribe<AppSettings>('settings:changed', callback),
  onOpenSettings: (callback) => subscribe<void>('settings:open', callback),
  onShellState: (callback) => subscribe('tabs:changed', callback),
  onUpdatesOpen: (callback) => subscribe<void>('updates:open', callback),
  onUpdateState: (callback) => subscribe('updates:changed', callback),
  onUpdateSaveRequested: (callback) => subscribe<void>('document:update-save-request', callback),
  onDocumentCommand: (callback) => subscribe('editor:command', callback),
  onRequestOpen: (callback) => subscribe<void>('dialog:open', callback),
  onNewDocument: (callback) => subscribe<void>('document:new', callback),
  onSave: (callback) => subscribe<void>('document:save', callback),
  onSaveAs: (callback) => subscribe<void>('document:save-as', callback),
  onCloseRequested: (callback) => subscribe<void>('document:close-request', callback),
  onExternalChange: (callback) => subscribe<OpenedFile>('document:external-change', callback),
}

contextBridge.exposeInMainWorld('remark', api)

window.addEventListener('DOMContentLoaded', () => {
  document.addEventListener('dragover', (event) => {
    if (event.dataTransfer?.types.includes('Files')) event.preventDefault()
  })
  document.addEventListener('drop', (event) => {
    if (!event.dataTransfer?.files.length) return
    event.preventDefault()
    const paths = Array.from(event.dataTransfer.files).map((file) => {
      try {
        return webUtils.getPathForFile(file)
      } catch {
        return ''
      }
    }).filter(Boolean)
    if (paths.length > 0) void ipcRenderer.invoke('document:open-paths', paths)
  })
})
