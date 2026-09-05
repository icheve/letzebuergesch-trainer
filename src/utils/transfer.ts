import { grammarLessons } from '../data/grammarLessons'
import { allSentences } from '../data/topics'
import type { ProgressState } from '../types'
import { normalizeAnswer, shuffle } from './text'

// Select existing, reviewed topic material; do not generate unverified Luxembourgish.
const patterns: Record<string, RegExp> = {
  'sinn-pronouns': /\b(sinn|ass|bass|sidd)\b/i,
  'hunn-possession': /\b(hunn|huet|hues|hutt)\b/i,
  'present-verbs': /\b(wunnen|schaffen|maachen|kachen|spillen)\b/i,
  'word-order': /^(haut|muer|duerno|normalerweis|am|an|a menger)\b/i,
  negation: /\b(net|keen|keng|kengem)\b/i,
  'modal-verbs': /\b(kann|kënnen|muss|mussen|wëll|wëllen)\b/i,
  'separable-verbs': /\b(op|un|mat|aus)\.$/i,
  'place-direction': /\b(zu|an|op|bei|aus)\b/i,
  'perfect-past': /\b(hunn|sinn|huet|ass)\b.*\bge\p{L}+/iu,
  'subordinate-clauses': /\b(well|datt)\b/i,
  'purpose-fir-ze': /\bfir\b.*\bze\b/i,
  'comparisons-preferences': /\b(léiwer|méi|besser|wéi)\b/i,
  'n-rule': /\b(ech|mir)\b/i,
  'articles-cases': /\b(eng|en|e|der|dem|d’)\b/i,
  'possessive-reflexive': /\b(meng|mäin|mech|sech|eis)\b/i,
  'prepositions-exam': /\b(mam|mat|beim|bei|an|zu)\b/i,
  'questions-connected-answer': /\b(well|duerno|awer|dofir)\b/i,
}
export const transferItems = grammarLessons.flatMap(lesson => {
  const originals = new Set(lesson.exercises.map(item => normalizeAnswer(item.solutionLux ?? item.answerLux)))
  return allSentences.filter(sentence => patterns[lesson.id]?.test(sentence.answerLux) && !originals.has(normalizeAnswer(sentence.answerLux)))
    .map(sentence => ({ id: lesson.id + '|' + sentence.id, lesson, sentence }))
})
export function transferQueue(progress: ProgressState, now = Date.now()) {
  const eligible = shuffle(transferItems.filter(item => progress.grammarLessons[item.lesson.id] && (!progress.transferAttempts[item.id] || progress.transferAttempts[item.id].dueAt <= now)))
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
