import { mkdtemp, rm as removeDirectory, writeFile } from 'node:fs/promises'
import { spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { _electron as electron, expect } from '@playwright/test'
import type { ElectronApplication, Page } from '@playwright/test'

export async function shellPage(app: ElectronApplication): Promise<Page> {
  const existing = app.windows().find((page) => new URL(page.url()).pathname.endsWith('/tabs.html'))
  return existing ?? app.waitForEvent('window', { predicate: (page) => new URL(page.url()).pathname.endsWith('/tabs.html') })
}

export async function documentPage(app: ElectronApplication, id?: number): Promise<Page> {
  const expectedId = id ?? await (await shellPage(app)).evaluate(() => window.remark.getShellState().then((state) => state.activeId))
  let document: Page | undefined
  await expect.poll(async () => {
    document = undefined
    for (const page of app.windows()) {
      if (!new URL(page.url()).pathname.endsWith('/index.html')) continue
      if (await page.evaluate(() => window.remark.getBootstrap().then((info) => info.windowId)).catch(() => null) === expectedId) document = page
    }
    return document?.url()
  }).toBeTruthy()
  return document!
}

export async function appWindow(app: ElectronApplication): Promise<Page> {
  const shell = await shellPage(app)
  const document = await documentPage(app)
  await expect(document.locator('.editor-surface, .empty-state').first()).toBeVisible()
  if (await document.locator('.milkdown-host').count() > 0) await expect(document.locator('.milkdown-host')).toHaveAttribute('data-ready', 'true')
  const shellButtons = new Set(['预览', '源码', '粗体', '斜体', '删除线', '行内代码', '链接', '无序列表', '有序列表', '引用', '表格', '图片', '数学公式', '插入', '查找', '大纲', '关闭设置', '浅色', '深色', '跟随系统', '新建标签', '设置', '原生', 'GitHub', 'Solarized', 'Nord'])
  return new Proxy(document, {
    get(target, property) {
      if (property === 'getByRole') return (role: string, options?: { name?: string | RegExp; exact?: boolean }) => {
        const name = typeof options?.name === 'string' ? options.name : (options?.name?.source ?? '')
        const isShell = ['toolbar', 'tab', 'tablist', 'navigation', 'switch', 'slider'].includes(role)
          || (role === 'dialog' && name === '全局设置')
          || (role === 'combobox' && name === '段落样式')
          || (role === 'button' && (shellButtons.has(name) || /^关闭 .+\.(md|markdown|mdown|mkd)$/.test(name)))
        return isShell ? shell.getByRole(role as never, options) : target.getByRole(role as never, options)
      }
      if (property === 'getByLabel') return (name: string, options?: { exact?: boolean }) => name === '未保存' ? shell.getByLabel(name, { ...options, exact: true }) : target.getByLabel(name, options)
      if (property === 'keyboard') return new Proxy(target.keyboard, {
        get(keyboard, key) {
          if (key === 'press') return async (shortcut: string, options?: { delay?: number }) => {
            if (shortcut === 'Escape' && await shell.getByRole('dialog', { name: '全局设置' }).count() > 0) return shell.keyboard.press(shortcut, options)
            return keyboard.press(process.platform === 'darwin' ? shortcut : shortcut.replace(/^Meta\+/, 'Control+'), options)
          }
          const value = Reflect.get(keyboard, key, keyboard) as unknown
          return typeof value === 'function' ? value.bind(keyboard) : value
        },
      })
      if (property === 'locator') return (selector: string, options?: unknown) => /^\.(window-toolbar|document-tabs|document-tab|tab-host)/.test(selector) ? shell.locator(selector, options as never) : target.locator(selector, options as never)
      if (property === 'setViewportSize') return (size: { width: number; height: number }) => shell.setViewportSize(size)
      const value = Reflect.get(target, property, target) as unknown
      return typeof value === 'function' ? value.bind(target) : value
    },
  })
}

export async function stopApp(app: ElectronApplication): Promise<void> {
  const child = app.process()
  if (child.exitCode !== null) return
  const exited = new Promise<void>((resolve) => child.once('exit', () => resolve()))
  if (process.platform === 'win32') {
    const result = spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' })
    if (result.error) throw result.error
    if (result.status !== 0 && child.exitCode === null) throw new Error(`Unable to stop the Electron process tree: ${result.status}`)
  } else if (!child.killed) {
    child.kill('SIGKILL')
  }
  await exited
}

export async function rm(directory: string, options: { recursive: true; force: boolean }): Promise<void> {
  await removeDirectory(directory, { ...options, maxRetries: process.platform === 'win32' ? 50 : 0, retryDelay: 100 })
}

export async function launchWithFiles(files: Record<string, string>): Promise<{ app: ElectronApplication; directory: string; page: Page }> {
  const directory = await mkdtemp(path.join(tmpdir(), 'remark-e2e-tabs-'))
  const fileNames = Object.keys(files)
  for (const fileName of fileNames) await writeFile(path.join(directory, fileName), files[fileName])
  const app = await electron.launch({
    args: ['out/main/index.js', ...fileNames.slice(0, 2).map((fileName) => path.join(directory, fileName))],
    env: { ...process.env, REMARK_TEST_MODE: '1', REMARK_USER_DATA_DIR: path.join(directory, 'user-data') },
  })
  const page = await shellPage(app)
  await expect(page.getByRole('toolbar', { name: '文档格式' })).toBeVisible()
  await expect.poll(() => tabNames(page)).toEqual(fileNames.slice(0, 2))
  await expect.poll(async () => {
    const documents = app.windows().filter((candidate) => new URL(candidate.url()).pathname.endsWith('/index.html'))
    return Promise.all(documents.map((candidate) => candidate.evaluate(() => window.remark.getBootstrap().then((info) => Boolean(info.document))))).then((loaded) => loaded.length === Math.min(2, fileNames.length) && loaded.every(Boolean))
  }).toBe(true)
  return { app, directory, page }
}

export async function openFile(app: ElectronApplication, directory: string, fileName: string): Promise<void> {
  await app.evaluate(({ app: electronApp }, filePath) => {
    electronApp.emit('open-file', { preventDefault() {} }, filePath)
  }, path.join(directory, fileName))
}

export async function tabNames(page: Page): Promise<string[]> {
  return page.locator('[data-testid="document-tab"]').evaluateAll((elements) => elements.map((element) => element.getAttribute('data-file-name') ?? ''))
}
