import { _electron as electron, expect } from '@playwright/test'
import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

if (process.platform !== 'win32') throw new Error('Windows package smoke tests must run on a real Windows runner.')
const { version } = JSON.parse(await readFile(path.resolve('package.json'), 'utf8'))
const installer = path.resolve(`release/ReMark-${version}-setup-x64.exe`)
const portable = path.resolve('release/ReMark-portable-x64.exe')
const directory = await mkdtemp(path.join(tmpdir(), 'remark-windows-smoke-'))
const installDirectory = path.join(directory, 'installed')
const installedExecutable = path.join(installDirectory, 'ReMark.exe')
const markdown = path.join(directory, 'smoke.md')
const applications = new Set()

function run(command, args) {
  const result = spawnSync(command, args, { encoding: 'utf8', timeout: 120_000 })
  assert.equal(result.status, 0, `${command} failed: ${result.stderr}${result.stdout}`)
  return result.stdout
}

function registrations() {
  const output = run('powershell', ['-NoProfile', '-NonInteractive', '-Command', "Get-ChildItem 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall' | Get-ItemProperty | Where-Object DisplayName -eq 'ReMark' | Select-Object DisplayName,DisplayVersion,InstallLocation,UninstallString | ConvertTo-Json -Compress"])
  if (!output.trim()) return []
  const value = JSON.parse(output)
  return Array.isArray(value) ? value : [value]
}

async function launch(executablePath, userData) {
  console.log('Launching Windows smoke application:', executablePath)
  try {
    const app = await electron.launch({ executablePath, args: [markdown], env: { ...process.env, DEBUG: 'pw:browser', REMARK_TEST_MODE: '1', REMARK_USER_DATA_DIR: userData } })
    applications.add(app)
    const shell = app.windows().find((page) => page.url().endsWith('tabs.html')) ?? await app.waitForEvent('window', { predicate: (page) => page.url().endsWith('tabs.html') })
    await expect(shell.getByRole('toolbar', { name: '文档格式' })).toBeVisible()
    const activeId = await shell.evaluate(() => globalThis.window.remark.getShellState().then((state) => state.activeId))
    const document = app.windows().find((page) => page.url().endsWith('index.html')) ?? await app.waitForEvent('window', { predicate: (page) => page.url().endsWith('index.html') })
    assert.ok(document)
    assert.equal(await document.evaluate(() => globalThis.window.remark.getBootstrap().then((info) => info.windowId)), activeId)
    await expect(document.locator('.milkdown-host')).toHaveAttribute('data-ready', 'true')
    console.log('Windows smoke document ready:', activeId)
    return { app, shell, document }
  } catch (error) {
    console.error('Windows smoke launch failed:', executablePath)
    console.error(run('powershell', ['-NoProfile', '-NonInteractive', '-Command', "Get-CimInstance Win32_Process -Filter \"Name = 'ReMark.exe'\" | Select-Object ProcessId,ParentProcessId,ExecutablePath,CommandLine | ConvertTo-Json -Compress"]))
    throw error
  }
}

async function smokePortable() {
  console.log('Launching portable executable:', portable)
  const wrapper = spawn(portable, [markdown], {
    env: { ...process.env, REMARK_TEST_MODE: '1', REMARK_USER_DATA_DIR: path.join(directory, 'portable-user-data') },
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  let output = ''
  let innerId = null
  let closed = false
  wrapper.stdout.on('data', (data) => { output += data.toString() })
  wrapper.stderr.on('data', (data) => { output += data.toString() })
  const exited = new Promise((resolve) => wrapper.once('exit', resolve))
  try {
    await expect.poll(() => {
      const result = run('powershell', ['-NoProfile', '-NonInteractive', '-Command', "Get-Process -Name ReMark -ErrorAction SilentlyContinue | Select-Object Id,MainWindowTitle,Path | ConvertTo-Json -Compress; exit 0"])
      const processes = result.trim() ? JSON.parse(result) : []
      const match = (Array.isArray(processes) ? processes : [processes]).find((candidate) => candidate.MainWindowTitle?.includes('smoke.md'))
      if (match) {
        innerId = match.Id
        return true
      }
      if (wrapper.exitCode !== null) throw new Error(output || 'Portable application exited before opening a document window.')
      return false
    }, { timeout: 30_000, intervals: [250, 500, 1000] }).toBe(true)
    assert.ok(innerId !== null)
    console.log('Portable document window verified:', innerId)
    spawnSync('taskkill', ['/pid', String(innerId), '/T', '/F'], { stdio: 'ignore' })
    await exited
    closed = true
    console.log('Portable application closed')
  } catch (error) {
    console.error(output)
    throw error
  } finally {
    if (!closed) {
      if (innerId !== null) spawnSync('taskkill', ['/pid', String(innerId), '/T', '/F'], { stdio: 'ignore' })
      if (wrapper.exitCode === null) {
        const stopped = new Promise((resolve) => wrapper.once('exit', resolve))
        spawnSync('taskkill', ['/pid', String(wrapper.pid), '/T', '/F'], { stdio: 'ignore' })
        await stopped
      }
    }
  }
}

try {
  await writeFile(markdown, '# Before Windows smoke\n')
  assert.ok(existsSync(installer))
  assert.ok(existsSync(portable))
  assert.ok(existsSync(path.resolve('release/latest.yml')))
  run(installer, ['/S', `/D=${installDirectory}`])
  console.log('NSIS installation completed')
  assert.ok(existsSync(installedExecutable))
  assert.equal(registrations().length, 1)
  const registration = registrations()[0]
  assert.equal(registration.DisplayVersion, version)
  assert.ok(registration.InstallLocation || registration.UninstallString, JSON.stringify(registration))
  const uninstallPath = registration.UninstallString.trim().match(/^"([^"]+)"|^(\S+)/)
  const registeredDirectory = registration.InstallLocation?.trim() || path.dirname(uninstallPath?.[1] ?? uninstallPath?.[2] ?? '')
  assert.equal(path.resolve(registeredDirectory), path.resolve(installDirectory))
  console.log('NSIS registration verified')
  const updateConfig = await readFile(path.join(installDirectory, 'resources', 'app-update.yml'), 'utf8')
  assert.match(updateConfig, /provider: github/)
  if (process.env.REMARK_WINDOWS_SIGNED === '1') {
    assert.match(updateConfig, /publisherName:/)
    const signature = run('powershell', ['-NoProfile', '-NonInteractive', '-Command', `(Get-AuthenticodeSignature '${installedExecutable.replaceAll("'", "''")}').Status`])
    assert.equal(signature.trim(), 'Valid')
  }
  const { app, shell, document } = await launch(installedExecutable, path.join(directory, 'installed-user-data'))
  await shell.getByRole('button', { name: '源码', exact: true }).click()
  await document.getByRole('textbox', { name: 'Markdown 源码' }).fill('# Windows smoke\n')
  await app.evaluate(({ Menu }) => {
    Menu.getApplicationMenu()?.items.find((item) => item.label === '文件')?.submenu?.items.find((item) => item.label === '保存')?.click()
  })
  await expect.poll(() => readFile(markdown, 'utf8')).toBe('# Windows smoke\n')
  console.log('Installed document saved; closing application')
  await app.close()
  console.log('Installed application closed')
  applications.delete(app)
  const association = spawnSync('reg', ['query', 'HKCU\\Software\\Classes\\.md'], { encoding: 'utf8' })
  await smokePortable()
  const portableAssociation = spawnSync('reg', ['query', 'HKCU\\Software\\Classes\\.md'], { encoding: 'utf8' })
  assert.equal(portableAssociation.stdout, association.stdout)
  const uninstaller = (await readdir(installDirectory)).find((file) => /^Uninstall .*\.exe$/i.test(file))
  assert.ok(uninstaller)
  console.log('Uninstalling NSIS application')
  run(path.join(installDirectory, uninstaller), ['/S'])
  await expect.poll(() => existsSync(installedExecutable), { timeout: 30_000 }).toBe(false)
  assert.equal(registrations().length, 0)
  assert.ok(existsSync(portable))
  console.log('Windows NSIS install/open/edit/save/exit/uninstall and portable smoke tests passed.')
} finally {
  for (const app of applications) {
    const child = app.process()
    if (child.exitCode !== null) continue
    const exited = new Promise((resolve) => child.once('exit', resolve))
    spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' })
    await exited
  }
  await rm(directory, { recursive: true, force: true, maxRetries: 50, retryDelay: 100 })
}
