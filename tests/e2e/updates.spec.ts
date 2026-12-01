import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { _electron as electron, expect, test } from '@playwright/test'
import { shellPage, stopApp } from './helpers'

async function launch(portable: boolean) {
  const directory = await mkdtemp(path.join(tmpdir(), 'remark-e2e-updates-'))
  const fixture = path.join(directory, 'release.json')
  await writeFile(fixture, JSON.stringify([{
    tag_name: 'v99.0.0',
    draft: false,
    body: 'Test release notes',
    assets: [{ name: 'ReMark-99.0.0-setup-x64.exe' }, { name: 'ReMark-portable-x64.exe' }, { name: 'SHA256SUMS.txt' }],
  }]))
  const app = await electron.launch({
    args: ['out/main/index.js'],
    env: {
      ...process.env,
      REMARK_TEST_MODE: '1',
      REMARK_USER_DATA_DIR: path.join(directory, 'user-data'),
      REMARK_UPDATE_FIXTURE: fixture,
      REMARK_TEST_PLATFORM: 'win32',
      REMARK_TEST_PACKAGED: '1',
      REMARK_TEST_ARCH: 'x64',
      ...(portable ? { REMARK_TEST_PORTABLE: '1' } : {}),
    },
  })
  await app.evaluate(({ shell }) => {
    const state = globalThis as typeof globalThis & { openedUpdates?: string[] }
    state.openedUpdates = []
    shell.openExternal = async (url) => { state.openedUpdates?.push(url) }
  })
  return { app, directory }
}

for (const portable of [false, true]) {
  test(`${portable ? 'portable' : 'unsigned'} builds offer verified manual downloads without automatic installation`, async () => {
    const { app, directory } = await launch(portable)
    try {
      const page = await shellPage(app)
      await expect(page.getByRole('toolbar', { name: '文档格式' })).toBeVisible()
      await app.evaluate(({ Menu }) => {
        Menu.getApplicationMenu()?.items.find((item) => item.label === '帮助')?.submenu?.items.find((item) => item.label === '检查更新…')?.click()
      })
      const dialog = page.getByRole('dialog', { name: '检查更新' })
      await expect(dialog).toBeVisible()
      await expect(dialog).toContainText('99.0.0')
      await expect(dialog).toContainText('Test release notes')
      await expect(dialog).toContainText(portable ? '便携版' : '未签名')
      await expect(dialog.getByRole('button', { name: '安装并重启', exact: true })).toHaveCount(0)
      if (portable) await expect(dialog.getByRole('button', { name: '下载便携版', exact: true })).toBeVisible()
      await expect(dialog.getByRole('button', { name: '下载 SHA-256', exact: true })).toBeVisible()
      await dialog.getByRole('button', { name: '下载 SHA-256', exact: true }).click()
      await expect.poll(() => app.evaluate(() => (globalThis as typeof globalThis & { openedUpdates?: string[] }).openedUpdates)).toEqual(['https://github.com/RenQilei/ReMark/releases/download/v99.0.0/SHA256SUMS.txt'])
      await page.getByRole('button', { name: '关闭更新', exact: true }).click()
      await expect(dialog).toHaveCount(0)
    } finally {
      await stopApp(app)
      await rm(directory, { recursive: true, force: true })
    }
  })
}
