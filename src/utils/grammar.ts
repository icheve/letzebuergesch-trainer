import type { GrammarExercise } from '../data/grammarLessons'
import type { GrammarLessonProgress } from '../types'

export function normalizeGrammarAnswer(value: string) {
  return value
    .normalize('NFC')
    .trim()
    .replace(/[‘'ʼ´`]/g, '’')
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.!?;:])/g, '$1')
    .replace(/[.!?]+$/g, '')
    .toLocaleLowerCase('lb-LU')
}

export function grammarAnswerCorrect(exercise: GrammarExercise, answer: string) {
  const accepted = [exercise.answerLux, ...(exercise.acceptedAnswers ?? [])]
  const normalized = normalizeGrammarAnswer(answer)
  return accepted.some((item) => normalizeGrammarAnswer(item) === normalized)
}

export function normalizeSpeechAnswer(value: string) {
  return normalizeGrammarAnswer(value)
    .replace(/[’']/g, ' ')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export function speechAnswerCorrect(exercise: GrammarExercise, transcript: string) {
  const accepted = [exercise.answerLux, ...(exercise.acceptedAnswers ?? [])]
  const normalized = normalizeSpeechAnswer(transcript)
  return normalized.length > 0
    && accepted.some((item) => normalizeSpeechAnswer(item) === normalized)
}

export function firstGrammarError(answer: string, expected: string) {
  const actualTokens = normalizeGrammarAnswer(answer).split(' ').filter(Boolean)
  const expectedTokens = normalizeGrammarAnswer(expected).split(' ').filter(Boolean)
  const length = Math.max(actualTokens.length, expectedTokens.length)

  for (let index = 0; index < length; index += 1) {
    if (actualTokens[index] === expectedTokens[index]) continue
    if (!actualTokens[index]) return `Добавьте «${expectedTokens[index]}» в позицию ${index + 1}.`
    if (!expectedTokens[index]) return `Уберите лишнее «${actualTokens[index]}» в позиции ${index + 1}.`
    return `Позиция ${index + 1}: «${actualTokens[index]}» → «${expectedTokens[index]}».`
  }

  return ''
}

export function firstSpeechError(transcript: string, expected: string) {
  const actualTokens = normalizeSpeechAnswer(transcript).split(' ').filter(Boolean)
  const expectedTokens = normalizeSpeechAnswer(expected).split(' ').filter(Boolean)
  const length = Math.max(actualTokens.length, expectedTokens.length)

  for (let index = 0; index < length; index += 1) {
    if (actualTokens[index] === expectedTokens[index]) continue
    if (!actualTokens[index]) return `Не распознано слово «${expectedTokens[index]}» в позиции ${index + 1}.`
    if (!expectedTokens[index]) return `Распознано лишнее слово «${actualTokens[index]}» в позиции ${index + 1}.`
    return `Позиция ${index + 1}: распознано «${actualTokens[index]}», ожидается «${expectedTokens[index]}».`
  }

  return ''
}

export function nextGrammarProgress(
  previous: GrammarLessonProgress | undefined,
  score: number,
  now = Date.now(),
): GrammarLessonProgress {
  const baseInterval = score === 5 ? 7 : score >= 4 ? 3 : 1
  const delayed = Boolean(previous && now >= previous.dueAt && now - previous.completedAt >= 86_400_000)
  const intervalDays = previous && score >= 4 && delayed
    ? Math.min(30, Math.max(baseInterval, previous.intervalDays * 2))
    : previous && score >= 4 ? previous.intervalDays : baseInterval

  return {
    attempts: (previous?.attempts ?? 0) + 1,
    bestScore: Math.max(previous?.bestScore ?? 0, score),
    lastScore: score,
    completedAt: now,
    dueAt: previous && !delayed && score >= 4 ? previous.dueAt : now + intervalDays * 86_400_000,
    intervalDays,
    delayedSuccesses: score >= 4 ? (previous?.delayedSuccesses ?? 0) + (delayed ? 1 : 0) : 0,
  }
}

export function grammarProgressLabel(progress: GrammarLessonProgress | undefined, now = Date.now()) {
  if (!progress) return 'Новый урок'
  if (progress.lastScore < 4) return 'Нужно закрепить'
  if (progress.dueAt <= now) return 'Пора повторить'
  return (progress.delayedSuccesses ?? 0) > 0 ? 'Подтверждено повторением' : 'Первое закрепление'
}

export function grammarMastered(progress: GrammarLessonProgress | undefined, now = Date.now()) {
  return Boolean(progress && progress.lastScore >= 4 && (progress.delayedSuccesses ?? 0) > 0 && progress.dueAt > now)
}
