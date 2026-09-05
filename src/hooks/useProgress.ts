import { useCallback, useEffect, useMemo, useState } from 'react'
import type { DailyActivity, GrammarSession, PicturePracticeMode, ProgressState, Rating, SentenceDeck, VocabularySkill } from '../types'
import { nextGrammarProgress } from '../utils/grammar'
import { isDue, newReview, scheduleReview } from '../utils/srs'
import { EMPTY_PROGRESS, migrateProgress, readStored, STORAGE_KEY, writeStored } from '../utils/storage'

function localDate(date = new Date()) {
  return date.toLocaleDateString('sv-SE')
}

function loadProgress(): ProgressState {
  return migrateProgress(readStored(STORAGE_KEY, EMPTY_PROGRESS))
}

export function useProgress() {
  const [progress, setProgress] = useState<ProgressState>(loadProgress)

  useEffect(() => {
    writeStored(STORAGE_KEY, progress)
  }, [progress])

  const addActivity = useCallback((field: keyof Omit<DailyActivity, 'date'>) => {
    setProgress((current) => {
      const date = localDate()
      const existing = current.activity.find((day) => day.date === date)
      const activity = existing
        ? current.activity.map((day) => day.date === date ? { ...day, [field]: day[field] + 1 } : day)
        : [...current.activity, { date, words: 0, sentences: 0, exam: 0, grammar: 0, listening: 0, [field]: 1 }].slice(-180)
      return { ...current, activity }
    })
  }, [])

  const reviewCard = useCallback((cardId: string, rating: Rating, meta?: { skill: VocabularySkill; assisted: boolean; extra: boolean }) => {
    const at = Date.now()
    const id = crypto.randomUUID()
    setProgress((current) => {
      const previous = current.reviews[cardId]
      const scheduled = !meta?.extra && isDue(previous, at)
      const skill = meta?.skill ?? 'meaning'
      const oldSkill = current.wordSkills[cardId]?.[skill]
      const lastExposure = current.reviewHistory.filter(attempt => attempt.cardId === cardId).at(-1)?.at ?? previous?.lastReviewedAt
      const independent = rating !== 'again' && !meta?.assisted
      return {
        ...current,
        reviews: { ...current.reviews, ...(scheduled ? { [cardId]: scheduleReview(previous, rating, at) } : {}) },
        introducedWords: { ...current.introducedWords, [cardId]: current.introducedWords[cardId] ?? (previous ? 0 : at) },
        reviewHistory: [...current.reviewHistory, { id, cardId, at, skill, rating, assisted: meta?.assisted ?? false, scheduled, elapsedDays: lastExposure ? (at - lastExposure) / 86_400_000 : 0 }],
        wordSkills: { ...current.wordSkills, [cardId]: { ...current.wordSkills[cardId], [skill]: {
          attempts: (oldSkill?.attempts ?? 0) + 1,
          independent: (oldSkill?.independent ?? 0) + (independent ? 1 : 0),
          lastAt: at, lastCorrect: independent,
        } } },
      }
    })
    addActivity('words')
  }, [addActivity])

  const introduceWord = useCallback((cardId: string) => {
    const at = Date.now()
    setProgress(current => current.reviews[cardId] ? current : ({
      ...current,
      introducedWords: { ...current.introducedWords, [cardId]: at },
      reviews: { ...current.reviews, [cardId]: { ...newReview(at), dueAt: at + 600_000, lastReviewedAt: at } },
    }))
    addActivity('words')
  }, [addActivity])

  const recordSentence = useCallback((sentenceId: string, correct: boolean, independent = correct) => {
    setProgress((current) => {
      const previous = current.sentenceAttempts[sentenceId] ?? { correct: 0, total: 0 }
      return {
        ...current,
        sentenceAttempts: {
          ...current.sentenceAttempts,
          [sentenceId]: { total: previous.total + 1, correct: previous.correct + (correct ? 1 : 0) },
        },
      }
    })
    if (correct && independent) addActivity('sentences')
  }, [addActivity])

  const saveSentenceDeck = useCallback((key: string, deck: SentenceDeck) => {
    setProgress((current) => ({
      ...current,
      sentenceDecks: { ...current.sentenceDecks, [key]: deck },
    }))
  }, [])

  const selectSentenceTopic = useCallback((topic: string) => {
    setProgress((current) => ({ ...current, sentenceTopic: topic }))
  }, [])

  const rateExam = useCallback((sentenceId: string, rating: 'hard' | 'good' | 'easy') => {
    setProgress((current) => ({
      ...current,
      examRatings: { ...current.examRatings, [sentenceId]: rating },
    }))
    addActivity('exam')
  }, [addActivity])

  const saveGrammarSession = useCallback((session?: GrammarSession) => {
    setProgress((current) => ({ ...current, grammarSession: session }))
  }, [])

  const completeGrammarLesson = useCallback((lessonId: string, score: number) => {
    setProgress((current) => ({
      ...current,
      grammarSession: undefined,
      grammarLessons: {
        ...current.grammarLessons,
        [lessonId]: nextGrammarProgress(current.grammarLessons[lessonId], score),
      },
    }))
    addActivity('grammar')
  }, [addActivity])

  const completePicturePractice = useCallback((pictureId: string, mode: PicturePracticeMode, coverage: number) => {
    setProgress((current) => {
      const previous = current.picturePractice[pictureId]
      const completedModes = previous?.completedModes.includes(mode)
        ? previous.completedModes
        : [...(previous?.completedModes ?? []), mode]
      return {
        ...current,
        picturePractice: {
          ...current.picturePractice,
          [pictureId]: {
            attempts: (previous?.attempts ?? 0) + 1,
            bestCoverage: Math.max(previous?.bestCoverage ?? 0, coverage),
            lastCoverage: coverage,
            completedModes,
            lastCompletedAt: Date.now(),
          },
        },
      }
    })
    addActivity('exam')
  }, [addActivity])

  const resetProgress = useCallback(() => {
    setProgress(EMPTY_PROGRESS)
  }, [])

  const recordOral = useCallback((id: string, independent: boolean) => {
    setProgress(current => {
      const old = current.oralAttempts[id]
      return { ...current, oralAttempts: { ...current.oralAttempts, [id]: { total: (old?.total ?? 0) + 1, independent: (old?.independent ?? 0) + (independent ? 1 : 0), lastAt: Date.now() } } }
    })
    addActivity('exam')
  }, [addActivity])

  const recordTransfer = useCallback((id: string, correct: boolean) => {
    const at = Date.now()
    setProgress(current => {
      const old = current.transferAttempts[id]
      return { ...current, transferAttempts: { ...current.transferAttempts, [id]: { total: (old?.total ?? 0) + 1, correct: (old?.correct ?? 0) + (correct ? 1 : 0), lastAt: at, dueAt: at + (correct ? 7 : 1) * 86_400_000 } } }
    })
  }, [])

  const today = useMemo(() => progress.activity.find((day) => day.date === localDate()) ?? {
    date: localDate(), words: 0, sentences: 0, exam: 0, grammar: 0, listening: 0,
  }, [progress.activity])

  return {
    progress,
    today,
    reviewCard,
    introduceWord,
    recordOral,
    recordTransfer,
    recordListening: () => addActivity('listening'),
    recordSentence,
    saveSentenceDeck,
    selectSentenceTopic,
    rateExam,
    saveGrammarSession,
    completeGrammarLesson,
    completePicturePractice,
    resetProgress,
  }
}
