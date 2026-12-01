import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { describe, expect, it } from 'vitest'

const read = (file: string) => readFileSync(file, 'utf8').replace(/\r\n/g, '\n')

describe('alpha release preparation', () => {
  it('uses the same alpha version in the package and lockfile', () => {
    const packageJson = JSON.parse(read('package.json'))
    const lockfile = JSON.parse(read('package-lock.json'))
    expect(packageJson.version).toBe('0.2.0-alpha.0')
    expect(lockfile.version).toBe('0.2.0-alpha.0')
    expect(lockfile.packages[''].version).toBe('0.2.0-alpha.0')
    expect(read('scripts/publish-gitee-release.mjs')).toContain("process.env.npm_package_version ?? '0.2.0-alpha.0'")
  })

  it('treats hyphenated tags as prereleases', () => {
    const workflow = read('.github/workflows/release.yml')
    expect(workflow).toContain('[[ "${GITHUB_REF_NAME}" == *-* ]]')
    expect(workflow).toContain('echo "prerelease=true" >> "$GITHUB_OUTPUT"')
    expect(workflow).toContain('v0.2.0-alpha.0')
  })

  it('records the current changelog and requires explicit version decisions', () => {
    expect(read('CHANGELOG.md')).toContain('## [0.2.0-alpha.0] - 2026-12-02')
    const guide = read('docs/RELEASING.md')
    expect(guide).toContain('Never assume that a fix, update, or upgrade keeps the current version number.')
    expect(guide).toContain('ask the maintainer')
  })

  it('uses ReMark branding while preserving compatibility identifiers', () => {
    const builder = read('electron-builder.yml')
    expect(builder).toContain('productName: ReMark')
    expect(builder).toContain('appId: com.remark.editor')
    expect(builder).toContain('title: ReMark ${version}')
    expect(read('scripts/build-dmg.mjs')).toContain('ReMark-${version}-unsigned-${arch}.dmg')
    expect(read('scripts/smoke-packaged.mjs')).toContain('ReMark.app/Contents/MacOS/ReMark')
    expect(read('src/main/app-menu.ts')).toContain("label: 'ReMark'")
    expect(read('src/renderer/index.html')).toContain('<title>ReMark</title>')
  })

  it('ignores build output, local settings, and signing credentials', () => {
    const ignore = read('.gitignore')
    for (const pattern of ['release/', 'test-results/', 'build/icon.iconset/', '.env', '.env.*', '*.p8', '*.p12', '*.mobileprovision', '.DS_Store']) {
      expect(ignore).toContain(pattern)
    }
    expect(ignore).toContain('!.env.example')
  })

  it('keeps artifact publishing under explicit workflow control', () => {
    expect(read('scripts/build-dmg.mjs')).toContain("'--publish', 'never'")
  })

  it('configures remotes only in dry-run mode by default', () => {
    const result = spawnSync(process.execPath, ['scripts/setup-remotes.mjs'], { encoding: 'utf8' })
    expect(result.status).toBe(0)
    expect(result.stdout).toContain('Dry run: no remotes will be added or changed.')
  })
})

it('compiles signed Windows auto-update eligibility before packaging', () => {
  const workflow = read('.github/workflows/release.yml')
  expect(workflow).toContain('secrets.WINDOWS_CSC_LINK')
  expect(workflow).toContain('npm run build\n          node scripts/build-windows.mjs')
  expect(read('src/main/update-service.ts')).not.toContain('setFeedURL(')
})
