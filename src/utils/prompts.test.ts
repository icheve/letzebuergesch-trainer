import { describe, expect, it } from 'vitest'
import { allSentences, topics } from '../data/topics'
import { existingPrompts, threads } from '../data/examPrompts'
import { draftKey, matchesSource, phraseKey, phrasingIndex, reported } from './prompts'
import { migrateProgress, validDraft } from './storage'
import { reconcileSentenceDeck } from './sentenceDeck'

describe('sources and question forms', () => {
  it('distinguishes accounts from original answers, examples and exercises', () => {
    expect(allSentences.filter(reported)).toHaveLength(147)
    expect(allSentences.filter(s => s.prompt?.source === 'self')).toHaveLength(5)
    expect(allSentences.filter(s => s.prompt?.source === 'friend')).toHaveLength(12)
    expect(allSentences.filter(s => matchesSource(s,'materials'))).toHaveLength(544)
    expect(allSentences.filter(s => matchesSource(s,'practice'))).toHaveLength(27)
    expect(allSentences.filter(s => s.sample)).toHaveLength(104)
    expect(allSentences.filter(s => s.prompt && !s.sample)).toHaveLength(Object.keys(existingPrompts).length)
    for (const t of topics) expect(t.sentences.some(s=>s.prompt?.variants.length)).toBe(true)
    for (const s of allSentences.filter(reported)) {
      const source = s.prompt!.source!
      expect(source === 'self' || source === 'friend' || Object.hasOwn(threads, source)).toBe(true)
      expect(s.prompt!.variants.length).toBeGreaterThan(0)
    }
  })
  it('rotates distinct forms without creating new answer IDs', () => {
    expect(phraseKey('shopping','all')).toBe('shopping')
    expect(phraseKey('shopping','reported')).not.toBe('shopping')
    expect(validDraft('phrase-source','reported')).toBe(true)
    expect(validDraft('phrasing:shopping:shopping-scanner:1',-1)).toBe(false)
    for (const item of allSentences) {
      const forms = [item.questionLux, ...(item.prompt?.variants ?? [])]
      expect(new Set(forms).size,item.id).toBe(forms.length)
      expect(forms.every(form=>form.trim().length > 0)).toBe(true)
      const indices = forms.map((_,n)=>phrasingIndex(item,251,1,n))
      expect(new Set(indices).size).toBe(forms.length)
      expect(phrasingIndex(item,251,2)).toBe(phrasingIndex(item,251,1,1))
    }
  })
  it('splits the old queue once, keeping the open exercise, drafts and completed prefix', () => {
    const mixed = { order:['housework-05','housework-11','housework-12','housework-07'], cursor:2, cycle:3 }
    const progress = migrateProgress({sentenceTopic:'housework',sentenceDecks:{housework:mixed}})
    expect(progress.sentenceTopic).toBe('shopping')
    expect(progress.sentenceDecks.housework).toEqual({order:['housework-05','housework-07'],cursor:1,cycle:3})
    const ids = allSentences.filter(s=>s.topicId==='shopping').map(s=>s.id)
    const deck = reconcileSentenceDeck(progress.sentenceDecks.shopping,ids)
    expect(deck.order.slice(0,2)).toEqual(['housework-11','housework-12'])
    expect(draftKey('shopping',deck.order[deck.cursor],deck.cycle)).toBe('housework:housework-12:3')
    expect(migrateProgress(progress)).toEqual(progress)
  })
})
