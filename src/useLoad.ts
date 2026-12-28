import { useCallback, useEffect, useState } from 'react'
import { message } from './api.ts'

type Load<T> = (signal: AbortSignal) => Promise<T>

/**
 * Loads data when the page opens and whenever `load` changes (wrap it in useCallback).
 * Earlier data stays visible while newer data loads, marked with `stale`.
 */
export function useLoad<T>(load: Load<T>) {
  const [round, setRound] = useState(0)
  const [state, setState] = useState<{ data?: T; error?: string; load?: Load<T>; round?: number }>({})

  useEffect(() => {
    const controller = new AbortController()
    const finish = (result: { data?: T; error?: string }) => {
      if (!controller.signal.aborted) setState((before) => ({ data: before.data, ...result, load, round }))
    }
    load(controller.signal).then(
      (data) => finish({ data }),
      (failure) => finish({ error: message(failure) }),
    )
    return () => controller.abort()
  }, [load, round])

  const reload = useCallback(() => setRound((value) => value + 1), [])
  const stale = state.load !== load || state.round !== round
  return { data: state.data, error: state.error, stale, reload }
}
