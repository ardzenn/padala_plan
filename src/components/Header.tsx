import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { Currency, ViewMode } from '../types'
import { CURRENCIES } from '../types'
import { CURRENCY_META } from '../data/defaults'
import type { AuthUser } from '../utils/api'
import { TextSizeControl } from './TextSizeControl'
import { BrandMark } from './BrandMark'

interface SegmentItem {
  id: ViewMode
  label: string
  shortLabel: string
  testId: string
}

export function Header({
  view,
  onView,
  currency,
  onCurrency,
  user,
  onOpenAccount,
  onBackHome,
}: {
  view: ViewMode
  onView: (v: ViewMode) => void
  currency: Currency
  onCurrency: (c: Currency) => void
  user: AuthUser | null
  onOpenAccount: () => void
  onBackHome: () => void
}) {
  const isFamilyAccount = user?.role === 'family'

  const segments: SegmentItem[] = isFamilyAccount
    ? [
        { id: 'family', label: 'Family View', shortLabel: 'Family', testId: 'mode-family' },
        { id: 'help', label: 'Help Center', shortLabel: 'Help', testId: 'mode-help' },
      ]
    : [
        { id: 'sender', label: 'OFW Sender', shortLabel: 'Sender', testId: 'mode-sender' },
        { id: 'family', label: 'Family View', shortLabel: 'Family', testId: 'mode-family' },
        { id: 'help', label: 'Help Center', shortLabel: 'Help', testId: 'mode-help' },
      ]

  const listRef = useRef<HTMLDivElement>(null)
  const btnRefs = useRef<Record<string, HTMLButtonElement | null>>({})
  const [indicator, setIndicator] = useState<{ left: number; width: number; ready: boolean }>({
    left: 0,
    width: 0,
    ready: false,
  })

  const measure = () => {
    const container = listRef.current
    const activeBtn = btnRefs.current[view]
    if (!container || !activeBtn) return
    const cRect = container.getBoundingClientRect()
    const bRect = activeBtn.getBoundingClientRect()
    setIndicator({
      left: bRect.left - cRect.left,
      width: bRect.width,
      ready: true,
    })
  }

  useLayoutEffect(() => {
    measure()
  }, [view, isFamilyAccount])

  useEffect(() => {
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [view, isFamilyAccount])

  return (
    <header className="topbar">
      <div className="topbar-inner">
        <a
          className="brand"
          href="/"
          onClick={(e) => {
            e.preventDefault()
            onBackHome()
          }}
          aria-label="PadalaPlan by ZENYX home"
        >
          <BrandMark />
          <span className="brand-text">
            <span className="brand-name">PadalaPlan</span>
            <span className="brand-sub">by ZENYX</span>
          </span>
        </a>

        <div className="mode-switch" role="tablist" aria-label="View mode" ref={listRef}>
          <span
            className={'mode-pill-indicator' + (indicator.ready ? ' is-ready' : '')}
            style={{
              transform: `translate3d(${indicator.left}px, 0, 0)`,
              width: indicator.width ? `${indicator.width}px` : undefined,
            }}
            aria-hidden="true"
          />
          {segments.map((seg) => (
            <button
              key={seg.id}
              ref={(el) => {
                btnRefs.current[seg.id] = el
              }}
              type="button"
              role="tab"
              aria-selected={view === seg.id}
              className={view === seg.id ? 'is-active' : ''}
              onClick={() => onView(seg.id)}
              data-testid={seg.testId}
            >
              <span className="seg-full">{seg.label}</span>
              <span className="seg-short">{seg.shortLabel}</span>
            </button>
          ))}
        </div>

        <div className="top-actions">
          <TextSizeControl variant="compact" />
          {view === 'sender' && (
            <select
              className="currency-select"
              aria-label="Send currency"
              value={currency}
              onChange={(e) => onCurrency(e.target.value as Currency)}
            >
              {CURRENCIES.map((c) => (
                <option key={c} value={c}>
                  {c} — {CURRENCY_META[c].name}
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            className={'account-btn' + (user ? ' is-authed' : '')}
            onClick={onOpenAccount}
            data-testid="open-account"
          >
            <span className={'sync-dot' + (user ? ' is-synced' : '')} aria-hidden="true" />
            <span>{user ? user.displayName : 'Sign in'}</span>
          </button>
        </div>
      </div>
    </header>
  )
}
