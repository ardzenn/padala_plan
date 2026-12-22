import { useCallback, useEffect, useState } from 'react'

export const TEXT_SIZE_KEY = 'padalaplan_text_size'
export const TEXT_SIZE_MIN = 85
export const TEXT_SIZE_MAX = 150
export const TEXT_SIZE_STEP = 5
export const TEXT_SIZE_DEFAULT = 100

const EVENT = 'padalaplan:text-size'

/** Older builds saved 'normal' | 'large' | 'xlarge'. */
const LEGACY: Record<string, number> = { normal: 100, large: 115, xlarge: 130 }

export function clampTextSize(pct: number): number {
  if (!Number.isFinite(pct)) return TEXT_SIZE_DEFAULT
  const snapped = Math.round(pct / TEXT_SIZE_STEP) * TEXT_SIZE_STEP
  return Math.min(TEXT_SIZE_MAX, Math.max(TEXT_SIZE_MIN, snapped))
}

/** Parse a stored value (numeric string or legacy preset). Returns null when unrecognised. */
export function parseStoredTextSize(raw: string | null): number | null {
  if (raw === null) return null
  const v = raw.trim()
  if (v in LEGACY) return LEGACY[v]
  const n = Number(v.replace(/%$/, ''))
  if (!v || !Number.isFinite(n)) return null
  return clampTextSize(n)
}

export function readTextSize(): number {
  try {
    const raw = window.localStorage.getItem(TEXT_SIZE_KEY)
    const parsed = parseStoredTextSize(raw)
    if (parsed === null) return TEXT_SIZE_DEFAULT
    // Migrate legacy preset names to their numeric percentage.
    if (raw !== null && raw.trim() in LEGACY) {
      try {
        window.localStorage.setItem(TEXT_SIZE_KEY, String(parsed))
      } catch {
        // ignore
      }
    }
    return parsed
  } catch {
    return TEXT_SIZE_DEFAULT
  }
}

export function applyTextSize(pct: number) {
  const root = document.documentElement
  root.style.fontSize = pct + '%'
  root.style.setProperty('--line-height-scale', pct >= 115 ? '1.06' : '1')
  root.setAttribute('data-text-size', String(pct))
  if (pct > 100) root.setAttribute('data-text-scaled', 'up')
  else root.removeAttribute('data-text-scaled')
  if (pct >= 115) root.setAttribute('data-text-large', 'true')
  else root.removeAttribute('data-text-large')
}

/** Apply the saved text size before React mounts to avoid a flash of small text. */
export function initTextSize() {
  applyTextSize(readTextSize())
}

export function useTextSize(): [number, (pct: number) => void] {
  const [size, setSize] = useState<number>(() => (typeof window === 'undefined' ? TEXT_SIZE_DEFAULT : readTextSize()))

  useEffect(() => {
    applyTextSize(size)
  }, [size])

  useEffect(() => {
    const sync = () => setSize(readTextSize())
    const onStorage = (e: StorageEvent) => {
      if (e.key === TEXT_SIZE_KEY) sync()
    }
    window.addEventListener(EVENT, sync)
    window.addEventListener('storage', onStorage)
    return () => {
      window.removeEventListener(EVENT, sync)
      window.removeEventListener('storage', onStorage)
    }
  }, [])

  const update = useCallback((next: number) => {
    const pct = clampTextSize(next)
    try {
      window.localStorage.setItem(TEXT_SIZE_KEY, String(pct))
    } catch {
      // Private mode: still apply for this session
    }
    setSize(pct)
    window.dispatchEvent(new Event(EVENT))
  }, [])

  return [size, update]
}
