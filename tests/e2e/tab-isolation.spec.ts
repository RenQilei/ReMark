import { readFile, rm } from 'node:fs/promises'
import path from 'node:path'
import { expect, test } from '@playwright/test'
import { documentPage, launchWithFiles, stopApp } from './helpers'

test('keeps editing, mode and zoom attached to their document when moving between tabs and windows', async () => {
  const { app, directory, page } = await launchWithFiles({ 'a.md': '# A\n', 'b.md': '# B\n' })
  try {
    const second = await documentPage(app)
    const secondId = await second.evaluate(() => window.remark.getBootstrap().then((info) => info.windowId))
    await page.getByRole('button', { name: '源码', exact: true }).click()
    await second.getByRole('textbox', { name: 'Markdown 源码' }).fill('# B edited\n')
    await second.getByRole('combobox', { name: '缩放比例' }).selectOption('150')
    await expect.poll(() => app.evaluate(({ webContents }, id) => webContents.fromId(id)?.getZoomFactor(), secondId)).toBe(1.5)

    await page.getByRole('tab', { name: 'a.md', exact: true }).click()
    const first = await documentPage(app)
    const firstId = await first.evaluate(() => window.remark.getBootstrap().then((info) => info.windowId))
    await expect(page.getByRole('button', { name: '预览', exact: true })).toHaveAttribute('aria-pressed', 'true')
    expect(await app.evaluate(({ webContents }, id) => webContents.fromId(id)?.getZoomFactor(), firstId)).toBe(1)
    await page.getByRole('button', { name: '源码', exact: true }).click()
    await first.getByRole('textbox', { name: 'Markdown 源码' }).fill('# A edited\n')

    await page.getByRole('tab', { name: 'b.md', exact: true }).click()
    await expect(page.getByRole('button', { name: '源码', exact: true })).toHaveAttribute('aria-pressed', 'true')
    await expect(second.getByRole('textbox', { name: 'Markdown 源码' })).toContainText('# B edited')
    await expect(second.getByRole('combobox', { name: '缩放比例' })).toHaveValue('150')
    await app.evaluate(({ Menu }) => {
      const save = Menu.getApplicationMenu()?.items.find((item) => item.label === '文件')?.submenu?.items.find((item) => item.label === '保存')
      save?.click()
    })
    await expect.poll(() => readFile(path.join(directory, 'b.md'), 'utf8')).toBe('# B edited\n')
    expect(await readFile(path.join(directory, 'a.md'), 'utf8')).toBe('# A\n')
    await second.getByRole('textbox', { name: 'Markdown 源码' }).fill('# B unsaved\n')

    await app.evaluate(({ Menu }) => {
      const menu = Menu.getApplicationMenu()?.items.find((item) => item.label === '窗口')
      menu?.submenu?.items.find((item) => item.label === '移到新窗口')?.click()
    })
    await expect.poll(() => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length)).toBe(2)
    await expect(second.getByRole('textbox', { name: 'Markdown 源码' })).toContainText('# B unsaved')
    await expect(second.getByRole('combobox', { name: '缩放比例' })).toHaveValue('150')
    expect(await second.evaluate(() => window.remark.getBootstrap().then((info) => info.windowId))).toBe(secondId)

    await app.evaluate(({ Menu }) => {
      const menu = Menu.getApplicationMenu()?.items.find((item) => item.label === '窗口')
      menu?.submenu?.items.find((item) => item.label === '合并所有窗口')?.click()
    })
    await expect.poll(() => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length)).toBe(1)
    await expect(second.getByRole('textbox', { name: 'Markdown 源码' })).toContainText('# B unsaved')
    await expect(second.getByRole('combobox', { name: '缩放比例' })).toHaveValue('150')
    await expect(second.getByRole('textbox', { name: 'Markdown 源码' })).not.toContainText('# A edited')
  } finally {
    await stopApp(app)
    await rm(directory, { recursive: true, force: true })
  }
})
