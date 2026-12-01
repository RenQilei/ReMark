export type UpdateMethod = 'nsis' | 'portable' | 'manual'
export type UpdateStatus = 'idle' | 'checking' | 'available' | 'none' | 'downloading' | 'downloaded' | 'error'

export interface UpdateEnvironment {
  platform: string
  packaged: boolean
  portable: boolean
  signed: boolean
  version: string
  arch: string
}

export interface UpdateRelease {
  tag_name: string
  draft: boolean
  body?: string | null
  assets: { name: string }[]
}

export interface UpdateInfo {
  version: string
  tag: string
  notes: string
  method: UpdateMethod
  assetName: string
  architecture: string
  downloadUrl: string
  checksumUrl: string
  releaseUrl: string
}

export interface UpdateState {
  status: UpdateStatus
  currentVersion: string
  method: UpdateMethod
  info: UpdateInfo | null
  progress: number
  message: string | null
}

export function updateMethod(environment: Omit<UpdateEnvironment, 'version' | 'arch'>): UpdateMethod {
  if (environment.platform !== 'win32' || !environment.packaged) return 'manual'
  if (environment.portable) return 'portable'
  return environment.signed ? 'nsis' : 'manual'
}

export function compareVersions(left: string, right: string): number | null {
  const parse = (value: string) => /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/.exec(value)
  const a = parse(left)
  const b = parse(right)
  if (!a || !b) return null
  for (let index = 1; index <= 3; index += 1) {
    const difference = Number(a[index]) - Number(b[index])
    if (difference !== 0) return difference
  }
  if (!a[4] || !b[4]) return a[4] === b[4] ? 0 : (a[4] ? -1 : 1)
  const aParts = a[4].split('.')
  const bParts = b[4].split('.')
  for (let index = 0; index < Math.max(aParts.length, bParts.length); index += 1) {
    const x = aParts[index]
    const y = bParts[index]
    if (x === undefined) return -1
    if (y === undefined) return 1
    if (x === y) continue
    const numericX = /^\d+$/.test(x)
    const numericY = /^\d+$/.test(y)
    if (numericX && numericY) return Number(x) - Number(y)
    if (numericX !== numericY) return numericX ? -1 : 1
    return x.localeCompare(y)
  }
  return 0
}

export function updateAssetName(method: UpdateMethod, version: string, arch: string): string {
  if (method === 'portable') return 'ReMark-portable-x64.exe'
  return `ReMark-${version}-setup-${arch}.exe`
}

export function selectUpdate(releases: UpdateRelease[], currentVersion: string, method: UpdateMethod, arch: string, macAsset?: (version: string) => string): UpdateInfo | null {
  const updates = releases.flatMap((release) => {
    if (release.draft) return []
    const version = release.tag_name.replace(/^v/, '')
    const difference = compareVersions(version, currentVersion)
    if (difference === null || difference <= 0) return []
    const assetName = macAsset?.(version) ?? updateAssetName(method, version, arch)
    if (!release.assets.some((asset) => asset.name === assetName) || !release.assets.some((asset) => asset.name === 'SHA256SUMS.txt')) return []
    const tag = encodeURIComponent(release.tag_name)
    const base = `https://github.com/RenQilei/ReMark/releases/download/${tag}`
    return [{
      version,
      tag: release.tag_name,
      notes: release.body ?? '',
      method,
      assetName,
      architecture: arch,
      downloadUrl: `${base}/${encodeURIComponent(assetName)}`,
      checksumUrl: `${base}/SHA256SUMS.txt`,
      releaseUrl: `https://github.com/RenQilei/ReMark/releases/tag/${tag}`,
    }]
  })
  return updates.sort((left, right) => compareVersions(right.version, left.version) ?? 0)[0] ?? null
}
