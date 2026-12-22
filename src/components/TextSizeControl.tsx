import { useEffect, useId, useRef, useState } from 'react'
import {
  TEXT_SIZE_DEFAULT,
  TEXT_SIZE_MAX,
  TEXT_SIZE_MIN,
  TEXT_SIZE_STEP,
  useTextSize,
} from '../hooks/useTextSize'

/**
 * Freely adjustable text size (85%–150%, steps of 5%).
 * - labeled: full bar for Family View — "Text size:" A− [slider] A+ 120% Reset
 * - compact: small A− | 100% | A+ pill for headers; tapping the % opens a slider popover
 */
export function TextSizeControl({
  variant = 'compact',
  lang = 'en',
  className = '',
}: {
  variant?: 'compact' | 'labeled'
  lang?: 'en' | 'tl'
  className?: string
}) {
  const [size, setSize] = useTextSize()
  const [open, setOpen] = useState(false)
  const wrapRef = useRef<HTMLDivElement>(null)
  const popId = useId()
  const tl = lang === 'tl'
  const label = tl ? 'Laki ng sulat' : 'Text size'
  const decLabel = tl ? 'Liitan ang sulat' : 'Decrease text size'
  const incLabel = tl ? 'Lakihan ang sulat' : 'Increase text size'

  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const slider = (id: string) => (
    <input
      id={id}
      type="range"
      className="text-size-slider"
      min={TEXT_SIZE_MIN}
      max={TEXT_SIZE_MAX}
      step={TEXT_SIZE_STEP}
      value={size}
      onChange={(e) => setSize(Number(e.target.value))}
      aria-label={label}
      aria-valuemin={TEXT_SIZE_MIN}
      aria-valuemax={TEXT_SIZE_MAX}
      aria-valuenow={size}
      aria-valuetext={size + '%'}
      data-testid="text-size-slider"
    />
  )

  if (variant === 'labeled') {
    return (
      <div className={'text-size text-size-labeled ' + className} data-testid="text-size-labeled" role="group" aria-label={label}>
        <span className="text-size-label" id="text-size-family-label">
          {label}:
        </span>
        <div className="text-size-group text-size-bar">
          <button
            type="button"
            className="text-size-btn"
            onClick={() => setSize(size - TEXT_SIZE_STEP)}
            disabled={size <= TEXT_SIZE_MIN}
            aria-label={decLabel}
            title={decLabel}
            data-testid="text-size-dec"
          >
            <span aria-hidden="true">A−</span>
          </button>
          {slider('text-size-family-slider')}
          <button
            type="button"
            className="text-size-btn"
            onClick={() => setSize(size + TEXT_SIZE_STEP)}
            disabled={size >= TEXT_SIZE_MAX}
            aria-label={incLabel}
            title={incLabel}
            data-testid="text-size-inc"
          >
            <span aria-hidden="true">A+</span>
          </button>
        </div>
        <output className="text-size-badge mono" aria-live="polite" data-testid="text-size-value">
          {size}%
        </output>
        {size !== TEXT_SIZE_DEFAULT && (
          <button type="button" className="text-size-reset" onClick={() => setSize(TEXT_SIZE_DEFAULT)} data-testid="text-size-reset">
            {tl ? 'Ibalik' : 'Reset'}
          </button>
        )}
      </div>
    )
  }

  return (
    <div className={'text-size text-size-compact ' + className} data-testid="text-size-compact" ref={wrapRef}>
      <div className="text-size-group" role="group" aria-label={label}>
        <button
          type="button"
          className="text-size-btn"
          onClick={() => setSize(size - TEXT_SIZE_STEP)}
          disabled={size <= TEXT_SIZE_MIN}
          aria-label={decLabel}
          title={decLabel}
          data-testid="text-size-dec"
        >
          <span aria-hidden="true">A−</span>
        </button>
        <button
          type="button"
          className="text-size-btn text-size-pct"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-controls={popId}
          aria-label={label + ': ' + size + '%. ' + (tl ? 'Buksan ang slider' : 'Open slider')}
          title={label}
          data-testid="text-size-value"
        >
          {size}%
        </button>
        <button
          type="button"
          className="text-size-btn"
          onClick={() => setSize(size + TEXT_SIZE_STEP)}
          disabled={size >= TEXT_SIZE_MAX}
          aria-label={incLabel}
          title={incLabel}
          data-testid="text-size-inc"
        >
          <span aria-hidden="true">A+</span>
        </button>
      </div>
      {open && (
        <div className="text-size-popover" id={popId} role="dialog" aria-label={label} data-testid="text-size-popover">
          <div className="text-size-popover-head">
            <span>{label}</span>
            <output className="text-size-badge mono">{size}%</output>
          </div>
          <div className="text-size-popover-row">
            <span aria-hidden="true" className="text-size-end">A</span>
            {slider(popId + '-slider')}
            <span aria-hidden="true" className="text-size-end text-size-end-lg">A</span>
          </div>
          <div className="text-size-popover-foot">
            <span className="muted">{TEXT_SIZE_MIN}% – {TEXT_SIZE_MAX}%</span>
            <button
              type="button"
              className="text-size-reset"
              onClick={() => setSize(TEXT_SIZE_DEFAULT)}
              disabled={size === TEXT_SIZE_DEFAULT}
              data-testid="text-size-reset"
            >
              {tl ? 'Ibalik sa 100%' : 'Reset 100%'}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
