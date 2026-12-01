import { _electron as electron, expect, test } from '@playwright/test'
import { mkdtemp } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { appWindow, rm } from './helpers'

async function launchApp(demo = false) {
  const directory = await mkdtemp(path.join(tmpdir(), 'remark-e2e-shell-'))
  const app = await electron.launch({
    args: ['out/main/index.js'],
    env: {
      ...process.env,
      REMARK_TEST_MODE: '1',
      REMARK_USER_DATA_DIR: path.join(directory, 'user-data'),
      ...(demo ? { REMARK_DEMO: '1' } : {}),
    },
  })
  return { app, directory }
}

test('opens a clean empty document window without a file manager', async () => {
  const { app, directory } = await launchApp()
  try {
    const window = await appWindow(app)
    await expect(window.getByRole('button', { name: '打开文件…' })).toBeVisible()
    await expect(window.getByRole('button', { name: '新建文档' })).toBeVisible()
    await expect(window.getByTestId('file-tree')).toHaveCount(0)
    await expect(window.getByTestId('split-editor')).toHaveCount(0)
    await expect(window.getByRole('button', { name: '设置', exact: true })).toHaveCount(0)
  } finally {
    await app.close()
    await rm(directory, { recursive: true, force: true })
  }
})

test('shows the document-first visual editor shell', async () => {
  const { app, directory } = await launchApp(true)
  try {
    const window = await appWindow(app)
    await expect(window.getByRole('heading', { name: '让写作回到文档本身' })).toBeVisible()
    await expect(window.getByRole('button', { name: '预览', exact: true })).toBeVisible()
    await expect(window.getByRole('button', { name: '源码', exact: true })).toBeVisible()
    await expect(window.getByRole('toolbar', { name: '文档格式' })).toBeVisible()
    await expect(window.getByTestId('file-tree')).toHaveCount(0)
    await expect(window.getByTestId('split-editor')).toHaveCount(0)
    await expect(window.getByRole('button', { name: '设置', exact: true })).toHaveCount(0)
  } finally {
    await app.close()
    await rm(directory, { recursive: true, force: true })
  }
})
