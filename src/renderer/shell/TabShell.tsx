import { useEffect, useState } from 'react'
import { Plus, X } from 'lucide-react'
import { defaultSettings } from '../../shared/settings'
import type { ShellState } from '../../shared/tabs'
import { EditorToolbar } from '../components/EditorToolbar'
import { ModeSwitch } from '../components/ModeSwitch'
import { SettingsPanel } from '../components/SettingsPanel'
import { UpdatePanel } from '../components/UpdatePanel'

const initialState: ShellState = { tabs: [], activeId: null, settings: defaultSettings }

export function TabShell() {
  const [state, setState] = useState(initialState)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [updatesOpen, setUpdatesOpen] = useState(false)
  const active = state.tabs.find((tab) => tab.id === state.activeId)

  useEffect(() => {
    void window.remark.getShellState().then(setState)
    const subscriptions = [
      window.remark.onShellState(setState),
      window.remark.onSettingsChanged((settings) => setState((current) => ({ ...current, settings }))),
      window.remark.onOpenSettings(() => setSettingsOpen(true)),
      window.remark.onUpdatesOpen(() => setUpdatesOpen(true)),
    ]
    const keyboard = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key === ',') {
        event.preventDefault()
        setSettingsOpen(true)
      }
    }
    window.addEventListener('keydown', keyboard)
    return () => {
      subscriptions.forEach((unsubscribe) => unsubscribe())
      window.removeEventListener('keydown', keyboard)
    }
  }, [])

  const appearance = state.settings.appearance === 'system'
    ? (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
    : state.settings.appearance

  return (
    <div className="app-shell tab-host" data-platform={navigator.userAgent.includes('Mac OS X') ? 'darwin' : 'other'} data-theme={state.settings.theme} data-appearance={appearance}>
      <header className="window-toolbar">
        <div className="document-identity"><span className="document-name">{active?.title ?? 'ReMark'}</span>{active?.dirty && <span className="dirty-dot" aria-label="未保存" />}</div>
        <EditorToolbar
          onAction={(action) => void window.remark.sendCommand({ type: 'action', action })}
          onFind={() => void window.remark.sendCommand({ type: 'find' })}
          onOutline={() => void window.remark.sendCommand({ type: 'outline' })}
          disabled={!active?.ready}
        />
        <ModeSwitch mode={active?.mode ?? state.settings.defaultMode} disabled={!active?.ready} onChange={(mode) => void window.remark.sendCommand({ type: 'mode', mode })} />
      </header>
      <nav className="document-tabs" aria-label="打开的文档" onDragOver={(event) => {
        if (event.dataTransfer.types.includes('application/x-remark-tab')) event.preventDefault()
      }} onDrop={(event) => {
        const id = Number(event.dataTransfer.getData('application/x-remark-tab'))
        if (Number.isInteger(id) && id > 0) void window.remark.moveTab(id)
      }}>
        <div className="document-tab-list" role="tablist" aria-label="文档标签">
          {state.tabs.map((tab) => (
            <div
              className={`document-tab ${tab.id === state.activeId ? 'active' : ''}`}
              data-testid="document-tab"
              data-file-name={tab.title}
              draggable
              key={tab.id}
              onDragStart={(event) => {
                event.dataTransfer.setData('application/x-remark-tab', String(tab.id))
                event.dataTransfer.effectAllowed = 'move'
              }}
              onDragEnd={(event) => {
                if (event.dataTransfer.dropEffect === 'none') void window.remark.detachTab(tab.id)
              }}
            >
              <button type="button" className="tab-select" role="tab" aria-selected={tab.id === state.activeId} aria-label={tab.title} onClick={() => void window.remark.activateTab(tab.id)} onAuxClick={(event) => {
                if (event.button === 1) void window.remark.closeTab(tab.id)
              }}>
                <span>{tab.title}</span>{tab.dirty && <span className="dirty-dot" aria-hidden="true" />}
              </button>
              <button type="button" className="tab-close" aria-label={`关闭 ${tab.title}`} title={`关闭 ${tab.title}`} onClick={() => void window.remark.closeTab(tab.id)}><X size={13} /></button>
            </div>
          ))}
        </div>
        <button type="button" className="new-tab" aria-label="新建标签" title="新建标签" onClick={() => void window.remark.newTab()}><Plus size={16} /></button>
      </nav>
      {settingsOpen && <SettingsPanel settings={state.settings} onChange={(patch) => void window.remark.updateSettings(patch)} onClose={() => {
        setSettingsOpen(false)
        if (state.activeId !== null) void window.remark.activateTab(state.activeId)
      }} />}
      {updatesOpen && <UpdatePanel onClose={() => {
        setUpdatesOpen(false)
        if (state.activeId !== null) void window.remark.activateTab(state.activeId)
      }} />}
    </div>
  )
}
