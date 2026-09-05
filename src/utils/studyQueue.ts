import { allVocabulary } from '../data/topics'
import type { ProgressState, VocabularySkill } from '../types'

export const DAILY_NEW_WORDS = 5
export function dayKey(at = Date.now()) { return new Date(at).toLocaleDateString('sv-SE') }

export function vocabularyQueue(progress: ProgressState, topic = 'all', now = Date.now()) {
  const pool = allVocabulary.filter(card => topic === 'all' || card.topicId === topic)
  const due = pool.filter(card => progress.reviews[card.id] && progress.reviews[card.id].dueAt <= now)
    .sort((a, b) => progress.reviews[a.id].dueAt - progress.reviews[b.id].dueAt)
  const introducedToday = Object.values(progress.introducedWords).filter(at => dayKey(at) === dayKey(now)).length
  const fresh = pool.filter(card => !progress.reviews[card.id]).slice(0, Math.max(0, DAILY_NEW_WORDS - introducedToday))
  const nextAt = pool.reduce((next, card) => {
    const at = progress.reviews[card.id]?.dueAt
    return at && at > now ? Math.min(next, at) : next
  }, Infinity)
  return { cards: [...due, ...fresh], due: due.length, fresh: fresh.length, introducedToday, nextAt }
}

export function suggestedSkill(progress: ProgressState, id: string): VocabularySkill {
  const skills = progress.wordSkills[id] ?? {}
  if (!skills.production?.lastCorrect) return 'production'
  if (!skills.listening?.lastCorrect) return 'listening'
  if (!skills.meaning?.lastCorrect) return 'meaning'
  return (['production', 'listening', 'meaning'] as VocabularySkill[])
    .sort((a, b) => (skills[a]?.lastAt ?? 0) - (skills[b]?.lastAt ?? 0))[0]
}

export function delayedRecallStats(progress: ProgressState, now = Date.now()) {
  const attempts = progress.reviewHistory.filter(item => item.scheduled && item.elapsedDays >= 7 && now - item.at <= 30 * 86400000)
  const correct = attempts.filter(item => item.rating !== 'again' && !item.assisted).length
  return { total: attempts.length, correct, percent: attempts.length ? Math.round(correct / attempts.length * 100) : null }
}
