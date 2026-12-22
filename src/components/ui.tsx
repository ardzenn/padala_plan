import type { ReactNode } from 'react'
import type { RateStatus } from '../hooks/useFxRates'
import type { SwStatus } from '../hooks/usePwa'

export function Card({
  children,
  className = '',
  id,
  as: As = 'section',
}: {
  children: ReactNode
  className?: string
  id?: string
  as?: 'section' | 'div' | 'article'
}) {
  return (
    <As id={id} className={'card ' + className}>
      {children}
    </As>
  )
}

export function SectionHead({
  eyebrow,
  title,
  aside,
}: {
  eyebrow?: string
  title: ReactNode
  aside?: ReactNode
}) {
  return (
    <header className="section-head">
      <div>
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h2 className="section-title">{title}</h2>
      </div>
      {aside && <div className="section-aside">{aside}</div>}
    </header>
  )
}

export function RateBadge({ status }: { status: RateStatus }) {
  if (status === 'loading') return <span className="badge badge-muted">Checking rates…</span>
  if (status === 'live')
    return (
      <span className="badge badge-live">
        <i className="dot" /> Live rate
      </span>
    )
  return (
    <span className="badge badge-offline">
      <i className="dot" /> Offline reference
    </span>
  )
}

export function StatusPill({ online, sw }: { online: boolean; sw: SwStatus }) {
  const swText =
    sw === 'ready'
      ? 'Offline ready'
      : sw === 'registering'
        ? 'Preparing offline…'
        : sw === 'dev'
          ? 'Dev mode'
          : sw === 'failed'
            ? 'Offline cache failed'
            : 'Offline cache n/a'
  return (
    <span className={'status-pill' + (online ? '' : ' is-offline')} title={'Service worker: ' + sw} data-sw={sw}>
      <i className="dot" />
      <span>{online ? 'Online' : 'Offline'}</span>
      <span className="status-sep">·</span>
      <span>{swText}</span>
    </span>
  )
}

export function Progress({ value, tone = 'emerald' }: { value: number; tone?: 'emerald' | 'terra' | 'ink' }) {
  const pct = Math.max(0, Math.min(100, value))
  return (
    <div className="progress" role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
      <div className={'progress-fill tone-' + tone} style={{ width: pct + '%' }} />
    </div>
  )
}

export function Toggle({
  checked,
  onChange,
  label,
  id,
}: {
  checked: boolean
  onChange: (v: boolean) => void
  label: ReactNode
  id: string
}) {
  return (
    <label className="toggle" htmlFor={id}>
      <input id={id} type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="toggle-track" aria-hidden="true">
        <span className="toggle-thumb" />
      </span>
      <span className="toggle-label">{label}</span>
    </label>
  )
}
