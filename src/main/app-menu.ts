import { app, BrowserWindow, dialog, Menu } from 'electron'
import { setWindowZoom, stepWindowZoom } from './window-zoom'
import type { ZoomDirection } from '../shared/zoom'
import type { TabManager } from './tab-manager'
import type { UpdateService } from './update-service'

export function installApplicationMenu(tabs: TabManager, updates: UpdateService): void {
  const focused = () => BrowserWindow.getFocusedWindow() ?? undefined
  const zoom = (direction: ZoomDirection) => {
    const contents = tabs.activeContents()
    if (contents) stepWindowZoom(contents, direction)
  }
  const darwin = process.platform === 'darwin'
  const template: Electron.MenuItemConstructorOptions[] = [
    {
      label: 'ReMark',
      submenu: [
        darwin ? { role: 'about', label: '关于 ReMark' } : { label: '关于 ReMark', click: () => dialog.showMessageBox({ title: '关于 ReMark', message: 'ReMark', detail: `版本 ${app.getVersion()}\nGPL-3.0-only` }) },
        { type: 'separator' },
        { label: '全局设置…', accelerator: 'CmdOrCtrl+,', click: () => tabs.openSettings() },
        ...(darwin ? [
          { type: 'separator' as const },
          { role: 'services' as const, label: '服务' },
          { role: 'hide' as const, label: '隐藏 ReMark' },
          { role: 'hideOthers' as const, label: '隐藏其他' },
          { role: 'unhide' as const, label: '全部显示' },
        ] : []),
        { type: 'separator' },
        { role: 'quit', label: '退出 ReMark' },
      ],
    },
    {
      label: '文件',
      submenu: [
        { label: '新建文档', accelerator: 'CmdOrCtrl+N', click: () => tabs.open(null, { isNew: true }) },
        { label: '新建标签', accelerator: 'CmdOrCtrl+T', click: () => tabs.open(null, { isNew: true }) },
        { label: '打开文件…', accelerator: 'CmdOrCtrl+O', click: () => void tabs.showOpenDialog() },
        ...(darwin ? [{ role: 'recentDocuments' as const, label: '最近使用', submenu: [{ role: 'clearRecentDocuments' as const, label: '清除最近使用' }] }] : []),
        { type: 'separator' },
        { label: '保存', accelerator: 'CmdOrCtrl+S', click: () => tabs.sendToActive('document:save') },
        { label: '另存为…', accelerator: 'Shift+CmdOrCtrl+S', click: () => tabs.sendToActive('document:save-as') },
        { type: 'separator' },
        { label: '关闭标签', accelerator: 'CmdOrCtrl+W', click: () => tabs.closeActive() },
      ],
    },
    { role: 'editMenu', label: '编辑' },
    {
      label: '显示',
      submenu: [
        { label: '实际大小', accelerator: 'CmdOrCtrl+0', registerAccelerator: false, click: () => {
          const contents = tabs.activeContents()
          if (contents) setWindowZoom(contents, 1)
        } },
        { label: '放大', accelerator: 'CmdOrCtrl+=', registerAccelerator: false, click: () => zoom('in') },
        { label: '缩小', accelerator: 'CmdOrCtrl+-', registerAccelerator: false, click: () => zoom('out') },
        { type: 'separator' },
        { role: 'togglefullscreen', label: '进入全屏' },
        ...(process.env.REMARK_TEST_MODE ? [
          { type: 'separator' as const },
          { role: 'reload' as const, label: '重新加载' },
          { role: 'toggleDevTools' as const, label: '开发者工具' },
        ] : []),
      ],
    },
    {
      label: '窗口',
      submenu: [
        { role: 'minimize', label: '最小化' },
        ...(darwin ? [{ role: 'zoom' as const, label: '缩放' }] : []),
        { type: 'separator' },
        { label: '移到新窗口', click: () => {
          const contents = tabs.activeContents()
          if (contents) tabs.detach(contents.id)
        } },
        { label: '合并所有窗口', click: () => tabs.mergeWindows(focused()) },
      ],
    },
    { label: '帮助', submenu: [{ label: '检查更新…', click: () => updates.open() }] },
  ]

  Menu.setApplicationMenu(Menu.buildFromTemplate(template))
}
