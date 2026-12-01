import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { expect, it } from 'vitest'

it('checksums only the current macOS and Windows release assets', async () => {
  const directory = await mkdtemp(path.join(tmpdir(), 'remark-checksums-'))
  try {
    await mkdir(path.join(directory, 'release'))
    const current = [
      'ReMark-0.2.0-alpha.0-unsigned-arm64.dmg',
      'ReMark-0.2.0-alpha.0-unsigned-x64.dmg',
      'ReMark-0.2.0-alpha.0-setup-x64.exe',
      'ReMark-portable-x64.exe',
    ]
    for (const file of [...current, 'ReMark-0.1.0-alpha.4-unsigned-arm64.dmg', 'latest.yml']) await writeFile(path.join(directory, 'release', file), file)
    const result = spawnSync(process.execPath, [path.resolve('scripts/checksums.mjs')], { cwd: directory, env: { ...process.env, REMARK_VERSION: '0.2.0-alpha.0' }, encoding: 'utf8' })
    expect(result.status, result.stderr).toBe(0)
    const checksums = await readFile(path.join(directory, 'release', 'SHA256SUMS.txt'), 'utf8')
    for (const file of current) expect(checksums).toContain(file)
    expect(checksums).not.toContain('0.1.0-alpha.4')
    expect(checksums).not.toContain('latest.yml')
  } finally {
    await rm(directory, { recursive: true, force: true })
  }
})

it('limits the Gitee dry run to current-version assets', async () => {
  const directory = await mkdtemp(path.join(tmpdir(), 'remark-gitee-assets-'))
  try {
    await mkdir(path.join(directory, 'release'))
    for (const file of ['ReMark-0.2.0-alpha.0-unsigned-arm64.dmg', 'ReMark-0.2.0-alpha.0-setup-x64.exe', 'ReMark-portable-x64.exe', 'ReMark-0.1.0-alpha.4-unsigned-arm64.dmg', 'SHA256SUMS.txt', 'latest.yml']) await writeFile(path.join(directory, 'release', file), file)
    const result = spawnSync(process.execPath, [path.resolve('scripts/publish-gitee-release.mjs')], { cwd: directory, env: { ...process.env, TAG: 'v0.2.0-alpha.0' }, encoding: 'utf8' })
    expect(result.status, result.stderr).toBe(0)
    expect(result.stdout).toContain('ReMark-0.2.0-alpha.0-setup-x64.exe')
    expect(result.stdout).toContain('ReMark-portable-x64.exe')
    expect(result.stdout).not.toContain('0.1.0-alpha.4')
    expect(result.stdout).not.toContain('latest.yml')
  } finally {
    await rm(directory, { recursive: true, force: true })
  }
})
