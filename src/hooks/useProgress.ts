import { useCallback, useEffect, useState } from 'react'
import type { DailyActivity, GrammarSession, PicturePracticeMode, ProgressState, Rating, SentenceDeck, VocabularySkill } from '../types'
import { nextGrammarProgress } from '../utils/grammar'
import { initialSchedules, scheduleReview, schedulesFor, summary } from '../utils/srs'
import { mark } from '../utils/mistakes'
import type { MistakeKind } from '../types'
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
        ? current.activity.map((day) => day.date === date ? { ...day, [field]: (day[field] ?? 0) + 1 } : day)
        : [...current.activity, { date, words: 0, sentences: 0, exam: 0, grammar: 0, listening: 0, practice: 0, [field]: 1 }].slice(-180)
      return { ...current, activity }
    })
  }, [])

  const recordMistake = useCallback((kind: MistakeKind, source: string, success = false) => {
    const at = Date.now()
    setProgress(current => ({ ...current, mistakes: mark(current.mistakes, kind, source, success, at) }))
    addActivity('practice')
  }, [addActivity])

  const reviewCard = useCallback((cardId: string, rating: Rating, meta?: { skill: VocabularySkill; assisted: boolean; extra: boolean }) => {
    const at = Date.now()
    const id = crypto.randomUUID()
    setProgress((current) => {
      const previous = current.reviews[cardId]
      const skill = meta?.skill ?? 'meaning'
      const schedules = schedulesFor(current, cardId)
      if (!schedules) return current
      const scheduled = !meta?.extra && schedules[skill].dueAt <= at
      const grade = meta?.assisted ? 'again' : rating
      const updated = scheduled ? { ...schedules, [skill]: scheduleReview(schedules[skill], grade, at) } : schedules
      const oldSkill = current.wordSkills[cardId]?.[skill]
      const lastExposure = current.reviewHistory.filter(attempt => attempt.cardId === cardId && attempt.skill === skill).at(-1)?.at ?? schedules[skill].lastAt
      const independent = rating !== 'again' && !meta?.assisted
      return {
        ...current,
        reviews: scheduled ? { ...current.reviews, [cardId]: summary(updated, previous, grade, at) } : current.reviews,
        schedules: scheduled ? { ...current.schedules, [cardId]: updated } : current.schedules,
        mistakes: scheduled ? mark(current.mistakes, skill, cardId, independent, at, updated[skill].dueAt) : current.mistakes,
        introducedWords: { ...current.introducedWords, [cardId]: current.introducedWords[cardId] ?? (previous ? 0 : at) },
        reviewHistory: [...current.reviewHistory, { id, cardId, at, skill, rating: grade, assisted: meta?.assisted ?? false, scheduled, elapsedDays: lastExposure ? Math.max(0, at - lastExposure) / 86_400_000 : 0 }],
        wordSkills: { ...current.wordSkills, [cardId]: { ...current.wordSkills[cardId], [skill]: {
          attempts: (oldSkill?.attempts ?? 0) + 1,
          independent: (oldSkill?.independent ?? 0) + (independent ? 1 : 0),
          lastAt: at, lastCorrect: independent,
        } } },
      }
    })
    addActivity('words')
  }, [addActivity])

  const introduceWord = useCallback((cardId: string, first: VocabularySkill) => {
    const at = Date.now()
    const schedules = initialSchedules(at + 600_000, first)
    setProgress(current => current.reviews[cardId] ? current : ({
      ...current,
      introducedWords: { ...current.introducedWords, [cardId]: at },
      schedules: { ...current.schedules, [cardId]: schedules },
      reviews: { ...current.reviews, [cardId]: summary(schedules) },
    }))
    addActivity('words')
  }, [addActivity])

  const recordSentence = useCallback((sentenceId: string, correct: boolean, independent = correct) => {
    setProgress((current) => {
      const previous = current.sentenceAttempts[sentenceId] ?? { correct: 0, total: 0 }
      return {
        ...current,
        mistakes: correct && !independent && current.mistakes['order:' + sentenceId]?.streak === 0
          ? current.mistakes : mark(current.mistakes, 'order', sentenceId, correct && independent, Date.now()),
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
      return { ...current, mistakes: mark(current.mistakes, 'oral', id, independent, Date.now()), oralAttempts: { ...current.oralAttempts, [id]: { total: (old?.total ?? 0) + 1, independent: (old?.independent ?? 0) + (independent ? 1 : 0), lastAt: Date.now() } } }
    })
    addActivity('exam')
  }, [addActivity])

  const recordTransfer = useCallback((id: string, correct: boolean) => {
    const at = Date.now()
    setProgress(current => {
      const old = current.transferAttempts[id]
      return { ...current, mistakes: mark(current.mistakes, 'transfer', id, correct, at), transferAttempts: { ...current.transferAttempts, [id]: { total: (old?.total ?? 0) + 1, correct: (old?.correct ?? 0) + (correct ? 1 : 0), lastAt: at, dueAt: at + (correct ? 7 : 1) * 86_400_000 } } }
    })
    addActivity('practice')
  }, [addActivity])

  const today = progress.activity.find((day) => day.date === localDate()) ?? {
    date: localDate(), words: 0, sentences: 0, exam: 0, grammar: 0, listening: 0, practice: 0,
  }

  return {
    progress,
    today,
    reviewCard,
    introduceWord,
    recordMistake,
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
