import { describe, expect, it } from 'vitest'
import { decemberTopics } from './decemberTopics'
import audioFiles from '../../public/audio/lod/manifest.json'
import { allSentences, allVocabulary, analogueSentences, topics, verifiedSentences } from './topics'

describe('learning content', () => {
  it('contains the complete PDF and OneNote corpus', () => {
    expect(topics).toHaveLength(21)
    expect(verifiedSentences).toHaveLength(544)
    expect(allVocabulary).toHaveLength(189)
    expect(allVocabulary.filter((item) => item.topicId === 'general')).toHaveLength(11)
  })

  it('keeps analogues separate from verified answers', () => {
    expect(analogueSentences).toHaveLength(18)
    expect(allSentences).toHaveLength(666)
    expect(verifiedSentences.every((item) => item.kind === 'verified')).toBe(true)
    expect(analogueSentences.every((item) => item.kind === 'analogue')).toBe(true)
  })

  it('includes all twelve December topics with three sections and cached vocabulary', () => {
    expect(decemberTopics.map(t => t.sentences.length)).toEqual([27,32,27,28,28,28,28,27,27,29,28,28])
    for (const topic of decemberTopics) {
      expect(topic.vocabulary).toHaveLength(5)
      for (const card of topic.vocabulary) expect(audioFiles).toContain(card.lodId.toLowerCase() + '.m4a')
      expect(new Set(topic.sentences.map(item => item.section))).toEqual(new Set(['main','past','followup']))
    }
  })

  it('uses unique IDs and complete Russian translations', () => {
    expect(new Set(topics.map(topic => topic.id)).size).toBe(topics.length)
    const ids = [...allVocabulary, ...allSentences].map((item) => item.id)
    expect(new Set(ids).size).toBe(ids.length)
    expect(allVocabulary.every((item) => item.russian.trim().length > 0)).toBe(true)
    expect(allSentences.every((item) =>
      item.answerRu.trim().length > 0 &&
      item.questionLux.trim().length > 0 &&
      item.questionRu.trim().length > 0,
    )).toBe(true)
  })

  it('connects every vocabulary card to an official LOD recording', () => {
    expect(allVocabulary.every((item) => /^https:\/\/lod\.lu\/uploads\/AAC\/[a-z0-9]+\.m4a$/.test(item.lodAudioUrl))).toBe(true)
    expect(allVocabulary.every((item) => /^\.\/audio\/lod\/[a-z0-9]+\.m4a$/.test(item.lodCachedAudioUrl))).toBe(true)
    expect(allVocabulary.every((item) => item.lodId.length > 0)).toBe(true)
  })

  it('provides a usable personal context for every vocabulary card', () => {
    expect(allVocabulary.every((item) =>
      item.sentenceLux.toLocaleLowerCase('lb-LU').includes(item.answer.toLocaleLowerCase('lb-LU')),
    )).toBe(true)
    expect(allVocabulary.every((item) => item.sentenceRu.trim().length > 0)).toBe(true)
  })
})
