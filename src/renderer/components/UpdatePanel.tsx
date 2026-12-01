import { useEffect, useState } from 'react'
import { X } from 'lucide-react'
import type { UpdateState } from '../../shared/updates'

export function UpdatePanel({ onClose }: { onClose(): void }) {
  const [state, setState] = useState<UpdateState | null>(null)
  useEffect(() => {
    void window.remark.getUpdateState().then(setState)
    return window.remark.onUpdateState(setState)
  }, [])
  useEffect(() => {
    const listener = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose() }
    window.addEventListener('keydown', listener)
    return () => window.removeEventListener('keydown', listener)
  }, [onClose])

  const info = state?.info
  return (
    <div className="settings-backdrop">
      <section className="update-panel" role="dialog" aria-modal="true" aria-label="检查更新">
        <header className="settings-heading"><div><h2>检查更新</h2><p>当前版本 ReMark {state?.currentVersion ?? '…'}</p></div><button type="button" className="icon-button" aria-label="关闭更新" onClick={onClose}><X size={18} /></button></header>
        <div className="update-content">
          {state?.status === 'checking' && <p>正在检查 GitHub Releases…</p>}
          {state?.status === 'none' && <p>当前已是最新版本。</p>}
          {info && <>
            <div className="update-version"><strong>新版本 {info.version}</strong><span>{info.architecture} · {info.method === 'nsis' ? '安装版自动更新' : info.method === 'portable' ? '便携版手动更新' : '手动更新'}</span></div>
            {info.notes && <pre className="release-notes">{info.notes}</pre>}
            {info.method === 'portable' && <p className="update-explanation">便携版不写注册表。下载后请用 SHA-256 校验，关闭 ReMark，再以同名文件覆盖旧版。</p>}
            {info.method === 'manual' && <p className="update-explanation">当前为未签名或手动更新构建。请下载、校验后关闭 ReMark，再覆盖同一安装位置，不要并存两个版本。</p>}
          </>}
          {state?.status === 'downloading' && <label className="download-progress">正在下载 {Math.round(state.progress)}%<progress max="100" value={state.progress} /></label>}
          {state?.status === 'downloaded' && <p>更新已下载。安装将覆盖当前安装目录并重新启动 ReMark。</p>}
          {state?.message && <p className="update-message" role={state.status === 'error' ? 'alert' : undefined}>{state.message}</p>}
        </div>
        <div className="update-actions">
          {info && <button type="button" className="secondary-button" onClick={() => void window.remark.openUpdateDownload('notes')}>发布说明</button>}
          {info && state?.status !== 'downloaded' && <button type="button" className="secondary-button" onClick={() => void window.remark.openUpdateDownload('checksum')}>下载 SHA-256</button>}
          {info?.method === 'nsis' && state?.status === 'available' && <button type="button" className="primary-button" onClick={() => void window.remark.downloadUpdate()}>下载更新</button>}
          {info?.method !== 'nsis' && info && <button type="button" className="primary-button" onClick={() => void window.remark.downloadUpdate()}>{info.method === 'portable' ? '下载便携版' : '下载安装包'}</button>}
          {info?.method === 'nsis' && state?.status === 'downloaded' && <button type="button" className="primary-button" onClick={() => void window.remark.installUpdate()}>安装并重启</button>}
          {['idle', 'none', 'error'].includes(state?.status ?? 'idle') && <button type="button" className="primary-button" onClick={() => void window.remark.checkUpdates()}>检查更新</button>}
        </div>
      </section>
    </div>
  )
}
