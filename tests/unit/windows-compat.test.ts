import { describe, expect, it } from 'vitest'
import { fileDisplayName } from '../../src/shared/files'

describe('cross-platform file presentation', () => {
  it.each([
    ['C:\\Users\\name\\file.md', 'file.md'],
    ['D:\\notes\\中文.md', '中文.md'],
    ['/Users/name/file.md', 'file.md'],
  ])('extracts the display name from %s', (filePath, expected) => {
    expect(fileDisplayName(filePath)).toBe(expected)
  })
})
