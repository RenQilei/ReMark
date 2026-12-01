import { mkdtemp, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { _electron as electron, expect, test } from '@playwright/test'
import { rm, shellPage, stopApp } from './helpers'

test('applies a document command after bootstrap instead of losing it during startup', async () => {
  const directory = await mkdtemp(path.join(tmpdir(), 'remark-startup-command-'))
  const filePath = path.join(directory, 'a.md')
  await writeFile(filePath, '# A\n')
  const app = await electron.launch({
    args: ['out/main/index.js', filePath],
    env: { ...process.env, REMARK_TEST_MODE: '1', REMARK_USER_DATA_DIR: path.join(directory, 'user-data') },
  })
  try {
    const page = await shellPage(app)
    await app.evaluate(({ ipcMain }) => {
      const handlers = (ipcMain as unknown as { _invokeHandlers: Map<string, (event: unknown) => unknown> })._invokeHandlers
      const original = handlers.get('bootstrap:get')
      if (!original) throw new Error('Bootstrap handler is unavailable')
      ipcMain.removeHandler('bootstrap:get')
      ipcMain.handle('bootstrap:get', async (event) => {
        await new Promise((resolve) => setTimeout(resolve, 800))
        return original(event)
      })
    })
    await expect(page.getByRole('toolbar', { name: '文档格式' })).toBeVisible()
    await expect.poll(() => page.evaluate(() => window.remark.getShellState().then((state) => state.activeId !== null))).toBe(true)
    await page.evaluate(() => window.remark.sendCommand({ type: 'mode', mode: 'source' }))
    const document = app.windows().find((candidate) => new URL(candidate.url()).pathname.endsWith('/index.html')) ?? await app.waitForEvent('window', { predicate: (candidate) => new URL(candidate.url()).pathname.endsWith('/index.html') })
    await expect(document.getByRole('textbox', { name: 'Markdown 源码' })).toBeVisible()
    await expect(document.getByRole('textbox', { name: 'Markdown 源码' })).toContainText('# A')
  } finally {
    await stopApp(app)
    await rm(directory, { recursive: true, force: true })
  }
})
