import type { AppSettings } from './settings'
import type { OpenedFile } from './files'
import type { RecoverySnapshot } from './recovery'
import type { EditorMode } from './documents'
import type { ZoomDirection } from './zoom'
import type { DocumentCommand, DocumentPresentation, ShellState } from './tabs'
import type { UpdateState } from './updates'

export interface BootstrapInfo {
  windowId: number
  demo: boolean
  isNew: boolean
  filePath: string | null
  document: OpenedFile | null
  recovery: RecoverySnapshot | null
}

export interface RemarkAPI {
  getBootstrap(): Promise<BootstrapInfo>
  getShellState(): Promise<ShellState>
  getUpdateState(): Promise<UpdateState>
  checkUpdates(): Promise<UpdateState>
  downloadUpdate(): Promise<UpdateState>
  installUpdate(): Promise<void>
  openUpdateDownload(kind: 'package' | 'checksum' | 'notes'): Promise<void>
  updateReady(): Promise<void>
  cancelUpdateInstall(): Promise<void>
  activateTab(id: number): Promise<void>
  closeTab(id: number): Promise<void>
  newTab(): Promise<void>
  detachTab(id: number): Promise<void>
  moveTab(id: number): Promise<void>
  sendCommand(command: DocumentCommand): Promise<void>
  presentDocument(presentation: DocumentPresentation): void
  cancelClose(): Promise<void>
  openSettings(): Promise<void>
  getSettings(): Promise<AppSettings>
  updateSettings(patch: Partial<AppSettings>): Promise<AppSettings>
  requestOpen(): Promise<void>
  newDocument(): Promise<void>
  importImages(): Promise<string[]>
  saveDocument(markdown: string): Promise<OpenedFile | null>
  saveDocumentAs(markdown: string): Promise<OpenedFile | null>
  acceptExternal(opened: OpenedFile): Promise<void>
  setDirty(dirty: boolean): Promise<void>
  writeRecovery(input: { markdown: string; savedMarkdown: string; mode: EditorMode; dirty: boolean }): Promise<void>
  closeWindow(discard: boolean): Promise<void>
  getZoomFactor(): Promise<number>
  setZoomFactor(factor: number): Promise<number>
  stepZoom(direction: ZoomDirection): Promise<number>
  onZoomChanged(callback: (factor: number) => void): () => void
  onSettingsChanged(callback: (settings: AppSettings) => void): () => void
  onOpenSettings(callback: () => void): () => void
  onShellState(callback: (state: ShellState) => void): () => void
  onUpdatesOpen(callback: () => void): () => void
  onUpdateState(callback: (state: UpdateState) => void): () => void
  onUpdateSaveRequested(callback: () => void): () => void
  onDocumentCommand(callback: (command: DocumentCommand) => void): () => void
  onRequestOpen(callback: () => void): () => void
  onNewDocument(callback: () => void): () => void
  onSave(callback: () => void): () => void
  onSaveAs(callback: () => void): () => void
  onCloseRequested(callback: () => void): () => void
  onExternalChange(callback: (opened: OpenedFile) => void): () => void
}
