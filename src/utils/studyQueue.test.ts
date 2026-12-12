import { describe, expect, it } from 'vitest'
import { allVocabulary } from '../data/topics'
import { EMPTY_PROGRESS } from './storage'
import { delayedRecallStats, vocabularyQueue } from './studyQueue'
import { scheduleReview, initialSchedules, summary } from './srs'
const now = new Date('2026-09-05T12:00:00Z').getTime()
const day = 86400000
describe('scheduled vocabulary queue', () => {
  it('does not recycle future cards when the due queue is empty', () => {
    const reviews = Object.fromEntries(allVocabulary.map(card => [card.id, summary(initialSchedules(now + 2 * day))]))
    const progress = { ...EMPTY_PROGRESS, reviews }
    expect(vocabularyQueue(progress, 'all', now).cards).toHaveLength(0)
    expect(vocabularyQueue(progress, 'all', now).nextAt).toBe(now + 2 * day)
  })
  it('limits introductions globally even when switching topics', () => {
    const introducedWords = Object.fromEntries(allVocabulary.slice(0, 5).map(card => [card.id, now]))
    expect(vocabularyQueue({ ...EMPTY_PROGRESS, introducedWords }, 'all', now).fresh).toBe(0)
    expect(vocabularyQueue({ ...EMPTY_PROGRESS, introducedWords }, 'languages', now).fresh).toBe(0)
    expect(vocabularyQueue({ ...EMPTY_PROGRESS, introducedWords }, 'all', now + day).fresh).toBe(5)
  })
  it('orders due cards before new ones', () => {
    const card = allVocabulary[10]
    const reviews = { [card.id]: summary(initialSchedules(now - day)) }
    expect(vocabularyQueue({ ...EMPTY_PROGRESS, reviews }, 'all', now).cards[0].id).toBe(card.id)
  })
  it('does not extend or shorten intervals during early practice', () => {
    const future = scheduleReview(initialSchedules(now).production, 'good', now)
    expect(scheduleReview(future, 'easy', now)).toBe(future)
    expect(scheduleReview(future, 'again', now)).toBe(future)
  })
  it('excludes assisted, early and recent practice from successful delayed recall', () => {
    const base = { id: 'a', cardId: 'word', at: now, skill: 'production' as const, rating: 'good' as const, assisted: false, scheduled: true, elapsedDays: 8 }
    const history = [base, { ...base, id: 'b', assisted: true }, { ...base, id: 'c', scheduled: false }, { ...base, id: 'd', elapsedDays: 0 }]
    expect(delayedRecallStats({ ...EMPTY_PROGRESS, reviewHistory: history }, now)).toEqual({ total: 2, correct: 1, percent: 50 })
    expect(delayedRecallStats(EMPTY_PROGRESS, now).percent).toBeNull()
  })
})
