import { useEffect, useState } from 'react'

export const STORAGE_KEY = 'padalaplan.state.v1'

function load<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return fallback
    const parsed = JSON.parse(raw) as Partial<T>
    if (parsed && typeof parsed === 'object' && fallback && typeof fallback === 'object') {
      return { ...(fallback as object), ...(parsed as object) } as T
    }
    return parsed as T
  } catch {
    return fallback
  }
}

/** React state mirrored to localStorage so everything survives reloads and offline use. */
export function usePersistedState<T>(key: string, fallback: T) {
  const [value, setValue] = useState<T>(() => load(key, fallback))
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value))
    } catch {
      /* storage full or blocked — keep working in memory */
    }
  }, [key, value])
  return [value, setValue] as const
}
