export type TopicColor = 'red' | 'blue' | 'gold'
export type LessonSection = 'main' | 'past' | 'followup'
export type Rating = 'again' | 'hard' | 'good' | 'easy'
export type PicturePracticeMode = 'guided' | 'memory' | 'exam'
export type VocabularySkill = 'production' | 'meaning' | 'listening'
export interface SkillSchedule {
  dueAt: number
  lastAt?: number
  stability: number
  difficulty: number
  reps: number
  lapses: number
  state: 0 | 1 | 2 | 3
  scheduledDays: number
  steps: number
}
export type MistakeKind = VocabularySkill | 'order' | 'oral' | 'grammar' | 'transfer'
export interface Mistake {
  kind: MistakeKind
  source: string
  count: number
  lastAt: number
  dueAt: number
  streak: number
  reviewedAt?: number
}
export interface ReviewAttempt {
  id: string
  cardId: string
  at: number
  skill: VocabularySkill
  rating: Rating
  assisted: boolean
  scheduled: boolean
  elapsedDays: number
}
export interface WordSkillProgress {
  attempts: number
  independent: number
  lastAt: number
  lastCorrect: boolean
}

export interface VocabularyCard {
  id: string
  luxembourgish: string
  russian: string
  lodId: string
  lodAudioUrl: string
  lodCachedAudioUrl: string
  exampleLux?: string
  exampleRu?: string
}

export interface VocabularyContext {
  sentenceLux: string
  sentenceRu: string
  answer: string
}

export interface SentenceItem {
  prompt?: import('./data/examPrompts').PromptInfo
  sample?: boolean
  id: string
  questionLux: string
  questionRu: string
  answerLux: string
  answerRu: string
  section: LessonSection
  kind?: 'verified' | 'analogue'
}

export interface Topic {
  id: string
  titleLux: string
  titleRu: string
  eyebrow: string
  color: TopicColor
  icon: 'home' | 'languages' | 'housing' | 'media' | 'leisure' | 'sport' | 'gift' | 'cooking'
    | 'clothes' | 'housework' | 'shopping' | 'health' | 'transport' | 'work' | 'reading' | 'personal' | 'music' | 'hobbies' | 'travel' | 'family' | 'seasons'
  vocabulary: VocabularyCard[]
  sentences: SentenceItem[]
}

export interface CardReview {
  dueAt: number
  intervalDays: number
  ease: number
  repetitions: number
  lapses: number
  lastRating?: Rating
  lastReviewedAt?: number
}

export interface DailyActivity {
  date: string
  words: number
  sentences: number
  exam: number
  grammar: number
  listening: number
  practice?: number
}

export interface GrammarLessonProgress {
  attempts: number
  bestScore: number
  lastScore: number
  completedAt: number
  dueAt: number
  intervalDays: number
  delayedSuccesses?: number
}

export interface GrammarSession {
  lessonId: string
  exerciseIndex: number
  firstTryCorrect: number
}

export interface SentenceDeck {
  order: string[]
  cursor: number
  cycle: number
}

export interface PicturePracticeProgress {
  attempts: number
  bestCoverage: number
  lastCoverage: number
  completedModes: PicturePracticeMode[]
  lastCompletedAt: number
}

export interface ProgressState {
  schedules: Record<string, Record<VocabularySkill, SkillSchedule>>
  mistakes: Record<string, Mistake>
  reviews: Record<string, CardReview>
  sentenceAttempts: Record<string, { correct: number; total: number }>
  sentenceDecks: Record<string, SentenceDeck>
  sentenceTopic: string
  examRatings: Record<string, 'hard' | 'good' | 'easy'>
  grammarLessons: Record<string, GrammarLessonProgress>
  grammarSession?: GrammarSession
  picturePractice: Record<string, PicturePracticeProgress>
  reviewHistory: ReviewAttempt[]
  wordSkills: Record<string, Partial<Record<VocabularySkill, WordSkillProgress>>>
  introducedWords: Record<string, number>
  transferAttempts: Record<string, { correct: number; total: number; lastAt: number; dueAt: number }>
  oralAttempts: Record<string, { total: number; independent: number; lastAt: number }>
  activity: DailyActivity[]
}
