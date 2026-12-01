import { spawnSync } from 'node:child_process'
import path from 'node:path'

const unsigned = process.argv.includes('--unsigned')
if (!unsigned && process.env.REMARK_WINDOWS_SIGNED !== '1') throw new Error('Signed Windows builds require REMARK_WINDOWS_SIGNED=1 and signing credentials.')
const args = ['--win', 'nsis', 'portable', '--x64', '--publish', 'never']
if (unsigned) args.push('-c.win.verifyUpdateCodeSignature=false')
const result = spawnSync(process.execPath, [path.resolve('node_modules/electron-builder/cli.js'), ...args], {
  cwd: process.cwd(),
  env: { ...process.env, CSC_IDENTITY_AUTO_DISCOVERY: unsigned ? 'false' : process.env.CSC_IDENTITY_AUTO_DISCOVERY },
  stdio: 'inherit',
})
if (result.error) throw result.error
process.exit(result.status ?? 1)
