import { grammarLessons } from '../data/grammarLessons'
import { allSentences } from '../data/topics'
import type { ProgressState } from '../types'
import { normalizeAnswer, shuffle } from './text'

// Explicit examples prevent accidental matches (e.g. auxiliary hunn vs possession).
const examples: Record<string, string[]> = {
  'sinn-pronouns': ['homeland-06','homeland-09','housing-03','media-01','cooking-11'],
  'hunn-possession': ['homeland-03','housing-03','leisure-02','media-extra-09'],
  'present-verbs': ['languages-14','housing-01','media-03','gifts-03','cooking-07'],
  'word-order': ['languages-03','housing-09','housing-15','media-12','leisure-01','cooking-12'],
  negation: ['homeland-10','homeland-12','homeland-13','media-extra-19','cooking-extra-25'],
  'modal-verbs': ['homeland-12','housing-10','media-extra-22','leisure-09','cooking-extra-24'],
  'separable-verbs': ['sport-06','leisure-06','gifts-extra-08','gifts-extra-22'],
  'place-direction': ['homeland-01','housing-01','housing-02','leisure-13'],
  'perfect-past': ['homeland-17','languages-03','housing-16','leisure-10','sport-13','cooking-12','gifts-11'],
  'subordinate-clauses': ['languages-11','languages-27','housing-07','sport-08','gifts-14'],
  'purpose-fir-ze': ['homeland-04','languages-08'],
  'comparisons-preferences': ['homeland-25','leisure-07','sport-08','gifts-02','cooking-07'],
  'n-rule': ['homeland-01','leisure-extra-17','sport-12','gifts-02','cooking-extra-27'],
  'articles-cases': ['homeland-06','housing-03','housing-05','gifts-11','cooking-13'],
  'possessive-reflexive': ['homeland-24','languages-01','housing-18','media-07','leisure-09'],
  'prepositions-exam': ['housing-01','housing-03','leisure-13','leisure-extra-17','sport-12'],
  'questions-connected-answer': ['languages-15','housing-12','media-13','sport-11','gifts-14'],
}
export const transferItems = grammarLessons.flatMap(lesson => {
  const originals = new Set(lesson.exercises.map(item => normalizeAnswer(item.solutionLux ?? item.answerLux)))
  return allSentences.filter(sentence => examples[lesson.id]?.includes(sentence.id) && !originals.has(normalizeAnswer(sentence.answerLux)))
    .map(sentence => ({ id: lesson.id + '|' + sentence.id, lesson, sentence }))
})
export function transferQueue(progress: ProgressState, now = Date.now()) {
  const eligible = shuffle(transferItems.filter(item => progress.grammarLessons[item.lesson.id] && (!progress.transferAttempts[item.id] || progress.transferAttempts[item.id].dueAt <= now)))
  const weak = new Set(Object.values(progress.mistakes).filter(item => item.streak < 2).flatMap(item =>
    item.kind === 'grammar' ? grammarLessons.filter(l => l.exercises.some(e => e.id === item.source)).map(l => l.id)
      : item.kind === 'transfer' ? [item.source.split('|')[0]] : []))
  eligible.sort((a,b) => Number(weak.has(b.lesson.id)) - Number(weak.has(a.lesson.id))
    || (progress.transferAttempts[a.id]?.dueAt ?? Infinity) - (progress.transferAttempts[b.id]?.dueAt ?? Infinity))
  const selected: typeof eligible = []
  const usedRules = new Set<string>()
  const usedSentences = new Set<string>()
  for (const item of eligible) {
    if (usedRules.has(item.lesson.id) || usedSentences.has(item.sentence.id)) continue
    selected.push(item); usedRules.add(item.lesson.id); usedSentences.add(item.sentence.id)
    if (selected.length === 3) break
  }
  return selected
}
