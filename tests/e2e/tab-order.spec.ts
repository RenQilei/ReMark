import { rm } from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import { launchWithFiles, openFile, stopApp, tabNames } from './helpers'

const files = {
  'a.md': '# A\n',
  'b.md': '# B\n',
  'c.md': '# C\n',
  'd.md': '# D\n',
}

test('inserts new documents immediately after the active tab', async () => {
  const { app, directory, page } = await launchWithFiles(files)
  try {
    await page.getByRole('tab', { name: 'a.md', exact: true }).click()
    await openFile(app, directory, 'c.md')
    await expect.poll(() => tabNames(page)).toEqual(['a.md', 'c.md', 'b.md'])

    await page.getByRole('tab', { name: 'b.md', exact: true }).click()
    await app.evaluate(({ app: electronApp }, filePath) => {
      electronApp.emit('second-instance', { preventDefault() {} }, ['out/main/index.js', filePath])
    }, `${directory}/d.md`)
    await expect.poll(() => tabNames(page)).toEqual(['a.md', 'c.md', 'b.md', 'd.md'])
  } finally {
    await stopApp(app)
    await rm(directory, { recursive: true, force: true })
  }
})

test('activates an existing file without duplicating or moving its tab', async () => {
  const { app, directory, page } = await launchWithFiles(files)
  try {
    await openFile(app, directory, 'b.md')
    await expect.poll(() => tabNames(page)).toEqual(['a.md', 'b.md'])
    await expect(page.getByRole('tab', { name: 'b.md', exact: true })).toHaveAttribute('aria-selected', 'true')
  } finally {
    await stopApp(app)
    await rm(directory, { recursive: true, force: true })
  }
})
