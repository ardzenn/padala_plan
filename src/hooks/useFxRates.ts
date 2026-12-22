import { useCallback, useEffect, useState } from 'react'
import { OFFLINE_RATES } from '../data/defaults'
import { CURRENCIES } from '../types'

export type RateStatus = 'loading' | 'live' | 'offline'

export interface FxState {
  /** PHP per 1 unit of currency */
  rates: Record<string, number>
  status: RateStatus
  updatedAt: string | null
  refresh: () => void
}

const CACHE_KEY = 'padalaplan.fx.v1'
const ENDPOINT = 'https://open.er-api.com/v6/latest/USD'

interface Cached {
  rates: Record<string, number>
  updatedAt: string
}

function readCache(): Cached | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY)
    return raw ? (JSON.parse(raw) as Cached) : null
  } catch {
    return null
  }
}

export function useFxRates(): FxState {
  const cached = readCache()
  const [rates, setRates] = useState<Record<string, number>>({ ...OFFLINE_RATES, ...(cached?.rates ?? {}) })
  const [status, setStatus] = useState<RateStatus>('loading')
  const [updatedAt, setUpdatedAt] = useState<string | null>(cached?.updatedAt ?? null)

  const refresh = useCallback(async () => {
    setStatus('loading')
    const ctrl = new AbortController()
    const timer = setTimeout(() => ctrl.abort(), 7000)
    try {
      if (!navigator.onLine) throw new Error('offline')
      const res = await fetch(ENDPOINT, { signal: ctrl.signal, cache: 'no-store' })
      if (!res.ok) throw new Error('bad status')
      const data = (await res.json()) as { result?: string; rates?: Record<string, number>; time_last_update_utc?: string }
      const r = data.rates
      if (!r || !r.PHP) throw new Error('no rates')
      const php: Record<string, number> = { PHP: 1 }
      for (const c of CURRENCIES) {
        php[c] = r[c] ? r.PHP / r[c] : OFFLINE_RATES[c]
      }
      const when = data.time_last_update_utc ? new Date(data.time_last_update_utc).toISOString() : new Date().toISOString()
      setRates(php)
      setUpdatedAt(when)
      setStatus('live')
      try {
        localStorage.setItem(CACHE_KEY, JSON.stringify({ rates: php, updatedAt: when }))
      } catch {
        /* ignore */
      }
    } catch {
      const c = readCache()
      setRates({ ...OFFLINE_RATES, ...(c?.rates ?? {}) })
      setUpdatedAt(c?.updatedAt ?? null)
      setStatus('offline')
    } finally {
      clearTimeout(timer)
    }
  }, [])

  useEffect(() => {
    void refresh()
    const onOnline = () => void refresh()
    window.addEventListener('online', onOnline)
    return () => window.removeEventListener('online', onOnline)
  }, [refresh])

  return { rates, status, updatedAt, refresh: () => void refresh() }
}
