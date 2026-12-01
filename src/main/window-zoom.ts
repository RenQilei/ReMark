import type { WebContents } from 'electron'
import { clampZoomFactor, nextZoomFactor } from '../shared/zoom'
import type { ZoomDirection } from '../shared/zoom'

export function installWindowZoom(contents: WebContents): void {
  contents.setZoomMode('isolated')
}

export function setWindowZoom(contents: WebContents, factor: number): number {
  const next = clampZoomFactor(factor)
  contents.setZoomFactor(next)
  const actual = contents.getZoomFactor()
  contents.send('zoom:changed', actual)
  return actual
}

export function stepWindowZoom(contents: WebContents, direction: ZoomDirection): number {
  return setWindowZoom(contents, nextZoomFactor(contents.getZoomFactor(), direction))
}
