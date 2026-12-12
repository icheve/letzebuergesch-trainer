import { describe, expect, it } from 'vitest'
import { grammarLessons } from '../data/grammarLessons'
import { EMPTY_PROGRESS } from './storage'
import { transferItems, transferQueue } from './transfer'
import { nextGrammarProgress } from './grammar'
import { normalizeAnswer } from './text'
describe('grammar transfer', () => {
  it('covers all lessons and keeps the auxiliary out of possession practice',()=>{
    for (const lesson of grammarLessons) {
      expect(transferItems.filter(task=>task.lesson===lesson).length).toBeGreaterThanOrEqual(2)
    }
    expect(transferItems.some(task=>task.id==='hunn-possession|homeland-17')).toBe(false)
  })
  it('only offers attempted rules and interleaves three distinct rules and sentences', () => {
    expect(transferQueue(EMPTY_PROGRESS)).toHaveLength(0)
    const grammar = Object.fromEntries(grammarLessons.map(lesson => [lesson.id, nextGrammarProgress(undefined, 5)]))
    const queue = transferQueue({ ...EMPTY_PROGRESS, grammarLessons: grammar })
    expect(queue).toHaveLength(3)
    expect(new Set(queue.map(item => item.lesson.id)).size).toBe(3)
    expect(new Set(queue.map(item => item.sentence.id)).size).toBe(3)
  })
  it('never uses a verbatim exercise from the target lesson', () => {
    for (const item of transferItems) {
      expect(item.lesson.exercises.map(exercise => normalizeAnswer(exercise.solutionLux ?? exercise.answerLux))).not.toContain(normalizeAnswer(item.sentence.answerLux))
    }
  })
})
