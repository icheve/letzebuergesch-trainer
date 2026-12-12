import type { Mistake, MistakeKind, ProgressState } from '../types'
import { day } from './srs'
type Errors = ProgressState['mistakes']

export function mark(errors: Errors, kind: MistakeKind, source: string, success: boolean, at: number, wordDue?: number): Errors {
  const key = kind + ':' + source
  const old = errors[key]
  if (success && (!old || old.streak >= 2 || old.dueAt > at)) return errors
  const streak = success ? old.streak + 1 : 0
  const item: Mistake = {
    kind, source, count: (old?.count ?? 0) + Number(!success),
    lastAt: success ? old.lastAt : at, streak, reviewedAt: old && old.dueAt <= at ? at : old?.reviewedAt,
    dueAt: wordDue ?? at + (success ? 3 * day : 600_000),
  }
  return { ...errors, [key]: item }
}

export function activeMistakes(progress: ProgressState) {
  return Object.values(progress.mistakes).filter(item => item.streak < 2)
    .sort((a,b) => a.dueAt - b.dueAt || b.count - a.count)
}
