import type { ProgressState } from '../types'
import { initialSchedules } from './srs'
import { wasShopping } from '../data/household'

export const STORAGE_KEY = 'letzebuergesch-28-progress-v1'
export const DRAFT_PREFIX = 'letz-28-draft:'
export const EMPTY_PROGRESS: ProgressState = {
  reviews: {}, sentenceAttempts: {}, sentenceDecks: {}, sentenceTopic: 'all', examRatings: {},
  grammarLessons: {}, picturePractice: {}, activity: [], reviewHistory: [], wordSkills: {},
  introducedWords: {}, transferAttempts: {}, oralAttempts: {}, schedules: {}, mistakes: {},
}
export function readStored<T>(key: string, fallback: T): T {
  try { return JSON.parse(localStorage.getItem(key) ?? 'null') ?? fallback } catch { return fallback }
}
export function writeStored(key: string, value: unknown) {
  try { localStorage.setItem(key, JSON.stringify(value)); return true } catch {
    queueMicrotask(() => window.dispatchEvent(new Event('letz-storage-error')))
    return false
  }
}
function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
const numeric = (value: unknown) => typeof value === 'number' && Number.isFinite(value) && value >= 0
const stringArray = (value: unknown): value is string[] => Array.isArray(value) && value.every(item => typeof item === 'string')
const fields = (value: unknown, names: string[]) => record(value) && names.every(name => numeric(value[name]))
const oneOf = (value: unknown, options: string[]) => typeof value === 'string' && options.includes(value)
const safeKey = (key: string) => !['__proto__', 'constructor', 'prototype'].includes(key)
const ratings = ['again', 'hard', 'good', 'easy']
const modes = ['guided', 'memory', 'exam']
const skills = ['production', 'meaning', 'listening']
const validators: Record<string, (value: unknown) => boolean> = {
  schedules: value => record(value) && skills.every(skill => {
    const item = value[skill]
    return record(item) && fields(item, ['dueAt', 'stability', 'difficulty', 'reps', 'lapses', 'scheduledDays', 'steps'])
      && Number(item.dueAt) < 8640000000000000 && [0, 1, 2, 3].includes(item.state as number)
      && (item.state === 0 || (numeric(item.lastAt) && Number(item.lastAt) <= Number(item.dueAt) && Number(item.stability) > 0 && Number(item.difficulty) <= 10))
  }),
  mistakes: value => record(value) && oneOf(value.kind, [...skills, 'order', 'oral', 'grammar', 'transfer'])
    && typeof value.source === 'string' && safeKey(value.source) && fields(value, ['count', 'lastAt', 'dueAt', 'streak'])
    && (value.reviewedAt === undefined || numeric(value.reviewedAt)),
  reviews: value => fields(value, ['dueAt', 'intervalDays', 'ease', 'repetitions', 'lapses']) && record(value) && (value.lastRating === undefined || oneOf(value.lastRating, ratings)) && (value.lastReviewedAt === undefined || numeric(value.lastReviewedAt)),
  sentenceAttempts: value => fields(value, ['correct', 'total']) && record(value) && Number(value.correct) <= Number(value.total),
  sentenceDecks: value => record(value) && stringArray(value.order) && fields(value, ['cursor', 'cycle']) && Number.isInteger(value.cursor) && Number(value.cursor) <= value.order.length && Number.isInteger(value.cycle),
  examRatings: value => oneOf(value, ['hard', 'good', 'easy']),
  grammarLessons: value => fields(value, ['attempts', 'bestScore', 'lastScore', 'completedAt', 'dueAt', 'intervalDays']) && record(value) && Number(value.bestScore) <= 5 && Number(value.lastScore) <= 5 && (value.delayedSuccesses === undefined || numeric(value.delayedSuccesses)),
  picturePractice: value => fields(value, ['attempts', 'bestCoverage', 'lastCoverage', 'lastCompletedAt']) && record(value) && Number(value.bestCoverage) <= 100 && Number(value.lastCoverage) <= 100 && Array.isArray(value.completedModes) && value.completedModes.every(mode => oneOf(mode, modes)),
  wordSkills: value => record(value) && Object.entries(value).every(([key, entry]) => skills.includes(key) && fields(entry, ['attempts', 'independent', 'lastAt']) && record(entry) && typeof entry.lastCorrect === 'boolean' && Number(entry.independent) <= Number(entry.attempts)),
  introducedWords: numeric,
  transferAttempts: value => fields(value, ['correct', 'total', 'lastAt', 'dueAt']) && record(value) && Number(value.correct) <= Number(value.total),
  oralAttempts: value => fields(value, ['total', 'independent', 'lastAt']) && record(value) && Number(value.independent) <= Number(value.total),
}
function validAttempt(value: unknown) {
  return record(value) && typeof value.id === 'string' && typeof value.cardId === 'string' && numeric(value.at) && numeric(value.elapsedDays) && oneOf(value.skill, skills) && oneOf(value.rating, ratings) && typeof value.assisted === 'boolean' && typeof value.scheduled === 'boolean'
}
function validSession(value: unknown) {
  return record(value) && typeof value.lessonId === 'string' && Number.isInteger(value.exerciseIndex) && Number(value.exerciseIndex) >= 0 && Number(value.exerciseIndex) < 5 && Number.isInteger(value.firstTryCorrect) && Number(value.firstTryCorrect) >= 0 && Number(value.firstTryCorrect) <= Number(value.exerciseIndex)
}
export function migrateProgress(input: unknown): ProgressState {
  if (!record(input)) return structuredClone(EMPTY_PROGRESS)
  const result = structuredClone(EMPTY_PROGRESS)
  for (const [key, validate] of Object.entries(validators)) {
    const value = input[key]
    if (record(value)) Object.assign(result, { [key]: Object.fromEntries(Object.entries(value).filter(([id, entry]) => safeKey(id) && validate(entry))) })
  }
  const migrationTime = Date.now()
  for (const [id,review] of Object.entries(result.reviews)) {
    result.schedules[id] ??= initialSchedules(review.dueAt,'production',migrationTime)
  }
  result.sentenceTopic = typeof input.sentenceTopic === 'string' ? input.sentenceTopic : 'all'
  const mixed = result.sentenceDecks.housework
  if (mixed && !result.sentenceDecks.shopping && mixed.order.some(wasShopping)) {
    if (result.sentenceTopic === 'housework' && wasShopping(mixed.order[mixed.cursor] ?? '')) {
      result.sentenceTopic = 'shopping'
    }
    for (const id of ['shopping', 'housework']) {
      const keep = (key: string) => wasShopping(key) === (id === 'shopping')
      result.sentenceDecks[id] = {
        order: mixed.order.filter(keep), cursor: mixed.order.slice(0, mixed.cursor).filter(keep).length, cycle: mixed.cycle,
      }
    }
  }
  if (validSession(input.grammarSession)) result.grammarSession = input.grammarSession as ProgressState['grammarSession']
  result.activity = Array.isArray(input.activity) ? input.activity.filter(record).filter(day => typeof day.date === 'string').map(day => ({
    date: day.date as string,
    ...Object.fromEntries(['words', 'sentences', 'grammar', 'exam', 'listening', 'practice'].map(key => [key, numeric(day[key]) ? day[key] : 0])),
  })) as ProgressState['activity'] : []
  result.reviewHistory = Array.isArray(input.reviewHistory) ? input.reviewHistory.filter(validAttempt) as ProgressState['reviewHistory'] : []
  return result
}

function tiles(value: unknown) {
  return Array.isArray(value) && value.every(item => record(item) && Number.isInteger(item.id) && Number(item.id) >= 0 && typeof item.text === 'string')
}
export function validDraft(key: string, value: unknown): boolean {
  const name = key.startsWith(DRAFT_PREFIX) ? key.slice(DRAFT_PREFIX.length) : key
  if (name.startsWith('retry:')) return Number.isInteger(value) && Number(value) >= 0 && Number(value) <= 4
  if (['word-topic', 'topic-expanded'].includes(name)) return typeof value === 'string'
  if (name === 'word-skill') return oneOf(value, ['auto', ...skills])
  if (name === 'sentence-mode') return oneOf(value, ['oral', 'builder'])
  if (name === 'phrase-source') return oneOf(value, ['all','reported','materials','practice'])
  if (name === 'phrase-seed' || name.startsWith('phrasing:')) return numeric(value) && Number.isSafeInteger(value)
  if (name === 'topic-section') return oneOf(value, ['oral', 'pictures'])
  if (name === 'navigation') return oneOf(value, ['home', 'words', 'sentences', 'grammar', 'topics', 'pictures', 'listening', 'transfer', 'backup', 'mistakes'])
  if (name.startsWith('grammar:')) {
    const field = name.split(':').at(-1)
    if (['available', 'selected'].includes(field ?? '')) return tiles(value)
    if (['answer', 'transcript'].includes(field ?? '')) return typeof value === 'string'
    if (['had-error', 'earned'].includes(field ?? '')) return typeof value === 'boolean'
    if (field === 'status') return oneOf(value, ['idle', 'wrong', 'correct', 'revealed'])
    return false
  }
  if (!record(value)) return false
  const strings = (names: string[]) => names.every(name => typeof value[name] === 'string')
  const booleans = (names: string[]) => names.every(name => typeof value[name] === 'boolean')
  if (name.startsWith('word:')) return booleans(['revealed', 'assisted', 'choices'])
  if (name.startsWith('sentence:')) return tiles(value.available) && tiles(value.selected) && oneOf(value.status, ['idle', 'correct', 'wrong']) && numeric(value.hintCount) && booleans(['hadError'])
  if (name.startsWith('oral:')) return oneOf(value.phase, ['first', 'review', 'retry', 'done']) && strings(['focus']) && booleans(['assisted', 'translation', 'starter', 'independent', 'spoken'])
  if (name.startsWith('transfer:')) return stringArray(value.ids) && Number.isInteger(value.cursor) && Number(value.cursor) >= 0 && Number(value.cursor) <= value.ids.length
  if (name === 'exam-session') return strings(['topic']) && stringArray(value.order) && fields(value, ['position', 'cycle']) && Number.isInteger(value.position) && Number(value.position) <= value.order.length
  if (name === 'listening') return booleans(['listened', 'checked', 'saved']) && strings(['notes'])
  if (name === 'picture-session') return strings(['exerciseId', 'transcript', 'focus']) && oneOf(value.mode, modes) && oneOf(value.phase, ['library', 'mode', 'practice', 'result']) && stringArray(value.notes) && stringArray(value.checked) && stringArray(value.candidates) && fields(value, ['step', 'deadline']) && Number.isInteger(value.step) && Number(value.step) < 9 && booleans(['revealed', 'retry', 'sampleVisible'])
  return false
}
export function exportBackup(progress: ProgressState) {
  const drafts: Record<string, unknown> = {}
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i)
    if (key?.startsWith(DRAFT_PREFIX)) {
      const value = readStored(key, null)
      if (validDraft(key, value)) drafts[key] = value
    }
  }
  return { format: 'letz-28-backup', version: 2, exportedAt: new Date().toISOString(), progress, drafts }
}
export function parseBackup(text: string) {
  if (text.length > 20_000_000) throw new Error('Резервная копия слишком велика (лимит 20 МБ).')
  const data: unknown = JSON.parse(text)
  if (!record(data) || data.format !== 'letz-28-backup' || data.version !== 2 || !record(data.progress) || !record(data.drafts)) throw new Error('Выберите резервную копию Lëtzebuergesch в формате JSON.')
  const raw = data.progress
  for (const field of ['reviews','grammarLessons','sentenceAttempts','sentenceDecks','picturePractice','examRatings']) {
    if (!record(raw[field])) throw new Error('В копии отсутствует раздел ' + field)
  }
  if (!Array.isArray(raw.activity)) throw new Error('В копии отсутствует история занятий.')
  for (const [name, validate] of Object.entries(validators)) {
    const value = raw[name]
    if (value !== undefined && (!record(value) || !Object.entries(value).every(([key, entry]) => safeKey(key) && validate(entry)))) throw new Error('Повреждены данные: ' + name)
  }
  if (raw.grammarSession !== undefined && !validSession(raw.grammarSession)) throw new Error('Повреждён незаконченный урок.')
  if (raw.reviewHistory !== undefined && (!Array.isArray(raw.reviewHistory) || !raw.reviewHistory.every(validAttempt))) throw new Error('Повреждена история повторений.')
  if (raw.activity !== undefined && (!Array.isArray(raw.activity) || !raw.activity.every(day => record(day) && typeof day.date === 'string' && ['words', 'sentences', 'grammar', 'exam'].every(key => numeric(day[key])) && (day.listening === undefined || numeric(day.listening))))) throw new Error('Повреждена история занятий.')
  if (typeof raw.sentenceTopic !== 'string') throw new Error('Повреждён выбор темы.')
  const drafts = Object.fromEntries(Object.entries(data.drafts).filter(([key]) => key.startsWith(DRAFT_PREFIX)))
  if (!Object.entries(drafts).every(([key, value]) => validDraft(key, value))) throw new Error('Повреждён черновик упражнения.')
  return { progress: migrateProgress(raw), drafts }
}
export function restoreBackup(backup: ReturnType<typeof parseBackup>) {
  const keys = Array.from({ length: localStorage.length }, (_, index) => localStorage.key(index)!).filter(key => key === STORAGE_KEY || key.startsWith(DRAFT_PREFIX))
  const previous = Object.fromEntries(keys.map(key => [key, localStorage.getItem(key)!]))
  // Keep a recoverable copy before changing any active progress.
  localStorage.setItem(STORAGE_KEY + '-before-restore', JSON.stringify(previous))
  try {
    keys.forEach(key => localStorage.removeItem(key))
    localStorage.setItem(STORAGE_KEY, JSON.stringify(backup.progress))
    for (const [key, value] of Object.entries(backup.drafts)) localStorage.setItem(key, JSON.stringify(value))
  } catch (error) {
    const currentKeys = Array.from({ length: localStorage.length }, (_, index) => localStorage.key(index)!).filter(key => key === STORAGE_KEY || key.startsWith(DRAFT_PREFIX))
    currentKeys.forEach(key => localStorage.removeItem(key))
    for (const [key, value] of Object.entries(previous)) localStorage.setItem(key, value)
    throw error
  }
}
