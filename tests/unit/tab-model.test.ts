import { describe, expect, it } from 'vitest'
import { activateDocumentTab, insertDocumentTab, removeDocumentTab } from '../../src/main/tab-model'

const a = { id: 1, title: 'a.md', filePath: '/a.md', dirty: false, mode: 'visual' as const }
const b = { id: 2, title: 'b.md', filePath: '/b.md', dirty: false, mode: 'visual' as const }
const c = { id: 3, title: 'c.md', filePath: '/c.md', dirty: true, mode: 'source' as const }

describe('document tab model', () => {
  it('inserts a new document immediately after the active tab', () => {
    expect(insertDocumentTab([a, b], a.id, c)).toEqual({ tabs: [a, c, b], activeId: c.id })
    expect(insertDocumentTab([a, b], b.id, c)).toEqual({ tabs: [a, b, c], activeId: c.id })
    expect(insertDocumentTab([], null, a)).toEqual({ tabs: [a], activeId: a.id })
  })

  it('activates an existing document without moving it', () => {
    expect(insertDocumentTab([a, b, c], a.id, b)).toEqual({ tabs: [a, b, c], activeId: b.id })
    expect(activateDocumentTab([a, b, c], c.id)).toEqual({ tabs: [a, b, c], activeId: c.id })
    expect(activateDocumentTab([a, b], 99)).toEqual({ tabs: [a, b], activeId: a.id })
  })

  it('selects a valid adjacent tab when the active tab closes', () => {
    expect(removeDocumentTab([a, b, c], b.id)).toEqual({ tabs: [a, c], activeId: c.id })
    expect(removeDocumentTab([a, b, c], c.id)).toEqual({ tabs: [a, b], activeId: b.id })
    expect(removeDocumentTab([a, b, c], a.id, b.id)).toEqual({ tabs: [b, c], activeId: b.id })
    expect(removeDocumentTab([a], a.id)).toEqual({ tabs: [], activeId: null })
  })
})
