import { useCallback, useState, type SetStateAction } from 'react'
import { DRAFT_PREFIX, readStored, validDraft, writeStored } from '../utils/storage'

// Callers use a fixed key per mounted component (key the component when the exercise changes).
export function usePersistentState<T>(name: string, initial: T | (() => T)) {
  const key = `${DRAFT_PREFIX}${name}`
  const [state, setState] = useState<T>(() => {
    const fallback = typeof initial === 'function' ? (initial as () => T)() : initial
    const saved = readStored(key, fallback)
    return validDraft(key, saved) ? saved : fallback
  })
  const update = useCallback((next: SetStateAction<T>) => {
    setState(previous => {
      const value = typeof next === 'function' ? (next as (previous: T) => T)(previous) : next
      writeStored(key, value)
      return value
    })
  }, [key])
  return [state, update] as const
}
