import type { DocumentTab } from '../shared/tabs'

export interface TabSelection {
  tabs: DocumentTab[]
  activeId: number | null
}

export function insertDocumentTab(tabs: DocumentTab[], activeId: number | null, tab: DocumentTab): TabSelection {
  const existing = tabs.find((candidate) => candidate.id === tab.id)
  if (existing) return { tabs, activeId: existing.id }
  const index = tabs.findIndex((candidate) => candidate.id === activeId)
  const next = [...tabs]
  next.splice(index < 0 ? next.length : index + 1, 0, tab)
  return { tabs: next, activeId: tab.id }
}

export function activateDocumentTab(tabs: DocumentTab[], id: number): TabSelection {
  const index = tabs.findIndex((tab) => tab.id === id)
  return { tabs, activeId: index < 0 ? (tabs[0]?.id ?? null) : id }
}

export function removeDocumentTab(tabs: DocumentTab[], id: number, activeId: number | null = id): TabSelection {
  const index = tabs.findIndex((tab) => tab.id === id)
  if (index < 0) return { tabs, activeId }
  const next = tabs.filter((tab) => tab.id !== id)
  const nextActiveId = activeId === id ? (next[Math.min(index, next.length - 1)]?.id ?? null) : activeId
  return { tabs: next, activeId: nextActiveId }
}
