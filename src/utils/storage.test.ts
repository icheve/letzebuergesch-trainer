import { describe, expect, it } from 'vitest'
import { DRAFT_PREFIX, EMPTY_PROGRESS, migrateProgress, parseBackup, validDraft } from './storage'
const backup = (progress: unknown, drafts = {}) => JSON.stringify({ format: 'letz-28-backup', version: 2, progress, drafts })
describe('progress migration and backups', () => {
  it('preserves old word deadlines without presenting all skills at once', () => {
    const old = {dueAt:1000, intervalDays:3, ease:2.5, repetitions:2, lapses:0}
    const progress = migrateProgress({reviews:{word:old}})
    expect(progress.reviews.word).toEqual(old)
    expect(progress.schedules.word.production.dueAt).toBe(1000)
    expect(progress.schedules.word.listening.dueAt).toBeGreaterThan(Date.now())
    expect(migrateProgress(progress)).toEqual(progress)
  })
  it('preserves old progress and initializes new fields', () => {
    const old = { sentenceTopic: 'housing', sentenceAttempts: { one: { total: 3, correct: 1 } }, activity: [{ date: '2026-09-04', words: 2, sentences: 1, exam: 3, grammar: 0 }] }
    const migrated = migrateProgress(old)
    expect(migrated.sentenceTopic).toBe('housing')
    expect(migrated.sentenceAttempts.one.correct).toBe(1)
    expect(migrated.activity[0].listening).toBe(0)
    expect(migrated.reviewHistory).toEqual([])
  })
  it('rejects incomplete and malformed review records before restoration', () => {
    expect(() => parseBackup(backup({ ...EMPTY_PROGRESS, reviews: { card: { dueAt: 'tomorrow' } } }))).toThrow()
    expect(() => parseBackup(backup({ ...EMPTY_PROGRESS, reviews: { card: { dueAt: 0 } } }))).toThrow()
    expect(() => parseBackup(backup({ ...EMPTY_PROGRESS, sentenceDecks: { all: { cursor: 200, cycle: 1, order: ['one'] } } }))).toThrow()
  })
  it('accepts a round trip and isolates other apps', () => {
    const parsed = parseBackup(backup(EMPTY_PROGRESS, { [DRAFT_PREFIX + 'sentence-mode']: 'oral', 'other-app': 'untouched' }))
    expect(parsed.progress).toEqual(EMPTY_PROGRESS)
    expect(parsed.drafts).toEqual({ [DRAFT_PREFIX + 'sentence-mode']: 'oral' })
  })
  it('rejects invalid drafts and incomplete history', () => {
    expect(() => parseBackup(backup(EMPTY_PROGRESS, { [DRAFT_PREFIX + 'sentence:one']: { selected: null } }))).toThrow()
    expect(() => parseBackup(backup({ ...EMPTY_PROGRESS, reviewHistory: [{ at: 2, cardId: 'a' }] }))).toThrow()
    expect(validDraft('word-skill', 'unknown')).toBe(false)
  })
})
