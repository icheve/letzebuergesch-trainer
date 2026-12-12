import { createEmptyCard, fsrs, Rating as Grade, type Card } from 'ts-fsrs'
import type { CardReview, Rating, SkillSchedule, VocabularySkill, ProgressState } from '../types'

const engine = fsrs({ request_retention: 0.90, enable_fuzz: false, learning_steps: ['10m'], relearning_steps: ['10m'] })
const grades = { again: Grade.Again, hard: Grade.Hard, good: Grade.Good, easy: Grade.Easy } as const
export const skills = ['production', 'listening', 'meaning'] as const
export const skillNames = { production: 'Сказать', listening: 'Понять на слух', meaning: 'Вспомнить значение' }
export const day = 86_400_000

function unseen(dueAt: number): SkillSchedule {
  return { dueAt, stability: 0, difficulty: 0, reps: 0, lapses: 0, state: 0, scheduledDays: 0, steps: 0 }
}

// Legacy reviews did not identify which skill was tested. Preserve the deadline
// without attributing successful recall or made-up FSRS memory parameters.
export function initialSchedules(dueAt: number, first: VocabularySkill = 'production', introducedAt = dueAt) {
  const others = skills.filter(skill => skill !== first)
  return Object.fromEntries([first, ...others].map((skill, i) => [skill, unseen(i === 0 ? dueAt : Math.max(dueAt,introducedAt) + i * day)])) as Record<VocabularySkill, SkillSchedule>
}

export function schedulesFor(progress: ProgressState, id: string) {
  const saved = progress.schedules[id]
  if (saved) return saved
  const old = progress.reviews[id]
  return old ? initialSchedules(old.dueAt) : undefined
}

export function scheduleReview(current: SkillSchedule, rating: Rating, now = Date.now()): SkillSchedule {
  if (current.dueAt > now) return current
  const card: Card = {
    ...createEmptyCard(new Date(current.dueAt)),
    state: current.state, reps: current.reps, lapses: current.lapses,
    stability: current.stability, difficulty: current.difficulty,
    scheduled_days: current.scheduledDays, learning_steps: current.steps,
    last_review: current.lastAt === undefined ? undefined : new Date(current.lastAt),
  }
  const next = engine.next(card, new Date(now), grades[rating]).card
  return {
    dueAt: next.due.getTime(), lastAt: now, stability: next.stability, difficulty: next.difficulty,
    state: next.state, reps: next.reps, lapses: next.lapses, scheduledDays: next.scheduled_days,
    steps: next.learning_steps,
  }
}

// Compatibility summary for existing topic progress and backups.
export function summary(schedules: Record<VocabularySkill, SkillSchedule>, previous?: CardReview, rating?: Rating, at?: number): CardReview {
  const next = skills.map(skill => schedules[skill]).sort((a,b) => a.dueAt - b.dueAt)[0]
  return {
    dueAt: next.dueAt, intervalDays: next.scheduledDays, ease: previous?.ease ?? 2.5,
    repetitions: (previous?.repetitions ?? 0) + Number(!!rating && rating !== 'again'),
    lapses: (previous?.lapses ?? 0) + Number(rating === 'again'), lastRating: rating, lastReviewedAt: at,
  }
}
