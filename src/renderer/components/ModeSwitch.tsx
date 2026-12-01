import type { EditorMode } from '../../shared/documents'

interface ModeSwitchProps {
  mode: EditorMode
  onChange(mode: EditorMode): void
  disabled?: boolean
}

export function ModeSwitch({ mode, onChange, disabled = false }: ModeSwitchProps) {
  return (
    <div className="mode-switch" role="group" aria-label="编辑模式">
      <button type="button" className={mode === 'visual' ? 'active' : ''} aria-pressed={mode === 'visual'} disabled={disabled} onClick={() => onChange('visual')}>
        预览
      </button>
      <button type="button" className={mode === 'source' ? 'active' : ''} aria-pressed={mode === 'source'} disabled={disabled} onClick={() => onChange('source')}>
        源码
      </button>
    </div>
  )
}
