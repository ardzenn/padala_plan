import { useCallback, useEffect, useRef, useState } from 'react'
import type { Notebook } from '../types'
import { readNotebook } from '../utils/notebook'

export const NOTEBOOK_KEY = 'padalaplan.notebook.v2'
const UNREADABLE_KEY = 'padalaplan.notebook.unreadable'

function load(): Notebook | null {
  try {
    const raw = localStorage.getItem(NOTEBOOK_KEY)
    if (!raw) return null
    let notebook: Notebook | null = null
    try {
      notebook = readNotebook(JSON.parse(raw))
    } catch {
      /* handled below */
    }
    // Keep a copy instead of letting a new notebook overwrite data we could not read.
    if (!notebook) localStorage.setItem(UNREADABLE_KEY, raw)
    return notebook
  } catch {
    return null
  }
}

/**
 * The household notebook, kept in this browser's storage. This is the only copy,
 * so a failed save is reported instead of ignored.
 */
export function useNotebook() {
  const [notebook, setNotebook] = useState<Notebook | null>(load)
  const [saveFailed, setSaveFailed] = useState(false)
  const loaded = useRef(notebook)

  useEffect(() => {
    if (!notebook || notebook === loaded.current) return
    try {
      localStorage.setItem(NOTEBOOK_KEY, JSON.stringify(notebook))
      setSaveFailed(false)
    } catch {
      setSaveFailed(true)
    }
  }, [notebook])

  // Links open in new tabs, so another tab may have just saved a newer notebook.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== NOTEBOOK_KEY && e.key !== null) return
      const fresh = load()
      loaded.current = fresh
      setNotebook(fresh)
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const erase = useCallback(() => {
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith('padalaplan')) localStorage.removeItem(key)
    }
    loaded.current = null
    setNotebook(null)
    setSaveFailed(false)
  }, [])

  return { notebook, setNotebook, saveFailed, erase }
}
