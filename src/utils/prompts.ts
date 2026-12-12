import type { SentenceItem } from '../types'
import { wasShopping } from '../data/household'

export const sources = {
  all: 'Все вопросы', reported: 'По рассказам сдававших', materials: 'Мои материалы', practice: 'Дополнительная практика',
}
export type SourceFilter = keyof typeof sources
export function reported(item: SentenceItem) {
  return !!item.prompt?.source && item.prompt.source !== 'practice'
}

export function matchesSource(item: SentenceItem, source: SourceFilter) {
  if (source === 'reported') return reported(item)
  if (source === 'materials') return item.kind === 'verified'
  if (source === 'practice') return item.kind === 'analogue' && !reported(item)
  return true
}

export function phraseKey(topic: string, source: SourceFilter) {
  return source === 'all' ? topic : topic + '/' + source
}

export function draftKey(deck: string, id: string, cycle: number) {
  // The merged OneNote topic used this namespace for shopping drafts and recordings.
  const key = deck === 'shopping' && wasShopping(id) ? 'housework' : deck
  return key + ':' + id + ':' + cycle
}

export function phrasingIndex(item: SentenceItem, seed: number, cycle: number, offset = 0) {
  const size = 1 + (item.prompt?.variants.length ?? 0)
  let hash = seed
  for (const c of item.id) hash = Math.imul(hash ^ c.charCodeAt(0), 16777619) >>> 0
  return (hash + cycle - 1 + offset) % size
}
