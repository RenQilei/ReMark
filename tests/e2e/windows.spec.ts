import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import { documentPage, launchWithFiles, rm, shellPage, stopApp, tabNames } from './helpers'

test('opens multiple files in one custom tab host and deduplicates paths', async () => {
  const { app, directory, page } = await launchWithFiles({ 'first.md': '# First\n', 'second.md': '# Second\n' })
  try {
    await expect.poll(() => tabNames(page)).toEqual(['first.md', 'second.md'])
    await expect.poll(() => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length)).toBe(1)
    await expect((await documentPage(app)).getByRole('heading', { name: 'Second' })).toBeVisible()
  } finally {
    await stopApp(app)
    await rm(directory, { recursive: true, force: true })
  }
})

test('saves and switches only the focused document tab', async () => {
  const { app, directory, page } = await launchWithFiles({ 'first.md': '# First\n', 'second.md': '# Second\n' })
  const secondFile = `${directory}/second.md`
  const firstFile = `${directory}/first.md`
  try {
    const second = await documentPage(app)
    await page.getByRole('button', { name: '源码', exact: true }).click()
    await second.getByRole('textbox', { name: 'Markdown 源码' }).fill('# Second edited\n\nOnly the second file.\n')
    await app.evaluate(({ Menu }) => {
      Menu.getApplicationMenu()?.items.find((item) => item.label === '文件')?.submenu?.items.find((item) => item.label === '保存')?.click()
    })
    await expect.poll(() => readFile(secondFile, 'utf8')).toBe('# Second edited\n\nOnly the second file.\n')
    expect(await readFile(firstFile, 'utf8')).toBe('# First\n')

    await page.getByRole('tab', { name: 'first.md', exact: true }).click()
    const first = await documentPage(app)
    await page.getByRole('button', { name: '源码', exact: true }).click()
    await first.getByRole('textbox', { name: 'Markdown 源码' }).fill('# First edited\n')
    await app.evaluate(({ Menu }) => {
      Menu.getApplicationMenu()?.items.find((item) => item.label === '文件')?.submenu?.items.find((item) => item.label === '保存')?.click()
    })
    await expect.poll(() => readFile(firstFile, 'utf8')).toBe('# First edited\n')
    expect(await readFile(secondFile, 'utf8')).toBe('# Second edited\n\nOnly the second file.\n')

    await page.getByRole('tab', { name: 'second.md', exact: true }).click()
    await expect(page.getByRole('button', { name: '源码', exact: true })).toHaveAttribute('aria-pressed', 'true')
    await expect(second.getByRole('textbox', { name: 'Markdown 源码' })).toContainText('# Second edited')
    await expect(second.getByRole('textbox', { name: 'Markdown 源码' })).not.toContainText('First edited')
  } finally {
    await stopApp(app)
    await rm(directory, { recursive: true, force: true })
  }
})

test('does not send document commands to another window when none is focused', async () => {
  const { app, directory, page } = await launchWithFiles({ 'first.md': '# First\n' })
  try {
    const document = await documentPage(app)
    await page.getByRole('button', { name: '源码', exact: true }).click()
    await document.getByRole('textbox', { name: 'Markdown 源码' }).fill('# Unsaved first\n')
    await app.evaluate(({ BrowserWindow }) => {
      for (const window of BrowserWindow.getAllWindows()) window.blur()
    })
    await expect.poll(() => app.evaluate(({ BrowserWindow }) => BrowserWindow.getFocusedWindow()?.id ?? null)).toBeNull()
    const sent = await app.evaluate(({ Menu, webContents }) => {
      const channels: string[] = []
      for (const contents of webContents.getAllWebContents()) {
        if (contents.getURL().endsWith('index.html')) contents.send = (channel: string) => { channels.push(channel) }
      }
      Menu.getApplicationMenu()?.items.find((item) => item.label === '文件')?.submenu?.items.find((item) => item.label === '保存')?.click()
      return channels
    })
    expect(sent).not.toContain('document:save')
    expect(await readFile(`${directory}/first.md`, 'utf8')).toBe('# First\n')
  } finally {
    await stopApp(app)
    await rm(directory, { recursive: true, force: true })
  }
})

test('quits after all clean document windows are closed', async () => {
  const { app, directory } = await launchWithFiles({ 'first.md': '# First\n', 'second.md': '# Second\n' })
  try {
    const child = app.process()
    await app.evaluate(({ BrowserWindow }) => {
      for (const window of BrowserWindow.getAllWindows()) window.close()
    })
    await expect.poll(() => child.exitCode).toBe(0)
  } finally {
    try { await stopApp(app) } catch { /* Already exited. */ }
    await rm(directory, { recursive: true, force: true })
  }
})

test('opens global settings from the application menu and applies appearance to all documents', async () => {
  const { app, directory, page } = await launchWithFiles({ 'first.md': '# First\n', 'second.md': '# Second\n' })
  try {
    const second = await documentPage(app)
    await app.evaluate(({ Menu }) => {
      Menu.getApplicationMenu()?.items.find((item) => item.label === 'ReMark')?.submenu?.items.find((item) => item.label === '全局设置…')?.click()
    })
    await expect(page.getByRole('dialog', { name: '全局设置' })).toBeVisible()
    await page.getByRole('button', { name: '深色', exact: true }).click()
    await expect(page.locator('.app-shell')).toHaveAttribute('data-appearance', 'dark')
    await expect(second.locator('.app-shell')).toHaveAttribute('data-appearance', 'dark')
    await page.getByRole('button', { name: '关闭设置', exact: true }).click()
    await page.getByRole('tab', { name: 'first.md', exact: true }).click()
    const first = await documentPage(app)
    await expect(first.locator('.app-shell')).toHaveAttribute('data-appearance', 'dark')
    expect(await shellPage(app)).toBe(page)
  } finally {
    await stopApp(app)
    await rm(directory, { recursive: true, force: true })
  }
})
