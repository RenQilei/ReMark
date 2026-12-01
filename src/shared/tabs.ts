import type { EditorAction } from '../renderer/editor/types'
import type { EditorMode } from './documents'
import type { AppSettings } from './settings'

export interface DocumentTab {
  id: number
  title: string
  filePath: string | null
  dirty: boolean
  mode: EditorMode
  ready?: boolean
}

export interface ShellState {
  tabs: DocumentTab[]
  activeId: number | null
  settings: AppSettings
}

export type DocumentCommand =
  | { type: 'action'; action: EditorAction }
  | { type: 'mode'; mode: EditorMode }
  | { type: 'find' }
  | { type: 'outline' }

export interface DocumentPresentation {
  title: string
  dirty: boolean
  mode: EditorMode
}
