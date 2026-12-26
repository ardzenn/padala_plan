import { useEffect, useMemo, useState } from 'react'
import type { Notebook } from '../types'
import { joinFromUpdate, mergeUpdate } from '../utils/mergeUpdate'
import type { HouseholdUpdate } from '../utils/shareLink'
import { UPDATE_PREFIX, readUpdate } from '../utils/shareLink'
import { copyText, isChatBrowser, shareBaseUrl } from '../utils/platform'
import { php } from '../utils/format'
import { BrandMark } from './BrandMark'
import { TextSizeControl } from './TextSizeControl'

function dateTime(iso: string): string {
  return new Date(iso).toLocaleString('en-PH', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' })
}

/** What someone sees after opening an update link. Nothing is saved until they tap a button. */
export function UpdatePage({
  code,
  notebook,
  onSave,
  onClose,
}: {
  code: string
  notebook: Notebook | null
  onSave: (next: Notebook) => void
  onClose: () => void
}) {
  const [update, setUpdate] = useState<HouseholdUpdate | null>(null)
  const [error, setError] = useState('')
  const [lang, setLang] = useState<'en' | 'tl'>('en')
  const [name, setName] = useState('')
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    let active = true
    readUpdate(code)
      .then((u) => {
        if (!active) return
        setUpdate(u)
        setLang(u.lang)
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof Error ? err.message : 'Could not open this link.')
      })
    return () => {
      active = false
    }
  }, [code])

  const tl = lang === 'tl'
  const sameHousehold = Boolean(update && notebook && notebook.householdId === update.householdId)
  const ownUpdate = sameHousehold && notebook?.role === 'sender' && update?.role === 'sender'
  const merged = useMemo(
    () => (update && notebook && sameHousehold && !ownUpdate ? mergeUpdate(notebook, update) : null),
    [update, notebook, sameHousehold, ownUpdate],
  )

  async function copyUpdate() {
    setCopied(await copyText(shareBaseUrl() + '/' + UPDATE_PREFIX + code))
  }

  const copyButton = (
    <button type="button" className="btn-secondary" onClick={() => void copyUpdate()} data-testid="copy-received">
      {copied ? (tl ? '✓ Nakopya' : '✓ Copied') : tl ? 'Kopyahin ang update' : 'Copy this update'}
    </button>
  )

  function renderAction(u: HouseholdUpdate) {
    if (u.demo) {
      return <p>{tl ? 'Halimbawa lang ito mula sa demo. Walang mase-save.' : 'This is an example from the demo. There is nothing to save.'}</p>
    }
    if (ownUpdate) {
      return <p>{tl ? 'Ikaw ang nagpadala nito. Ito ang makikita ng pamilya mo.' : 'You sent this update. This is what your family sees.'}</p>
    }
    if (merged) {
      if (!merged.changes.length) {
        return <p data-testid="nothing-new">{tl ? 'Walang bago. Nasa notebook mo na ang lahat ng ito.' : 'Nothing new. Your notebook already has all of this.'}</p>
      }
      return (
        <>
          <h2>{tl ? 'Mga magbabago sa notebook mo' : 'What will change in your notebook'}</h2>
          <ul data-testid="update-changes">
            {merged.changes.map((c, i) => (
              <li key={i}>{c}</li>
            ))}
          </ul>
          <button type="button" className="btn-primary" onClick={() => onSave(merged.notebook)} data-testid="apply-update">
            {tl ? 'Idagdag sa notebook ko' : 'Add to my notebook'}
          </button>
        </>
      )
    }
    if (notebook) {
      return (
        <p data-testid="other-household">
          {tl
            ? `Para sa ibang pamilya ang update na ito. Ang notebook sa phone na ito ay para sa ${notebook.familyName}, kaya makikita mo lang ito.`
            : `This update is for a different household. This phone's notebook is for ${notebook.familyName}, so you can only view it.`}
        </p>
      )
    }
    if (u.role === 'family') {
      return (
        <>
          <h2>{tl ? 'Idagdag ito sa PadalaPlan mo' : 'Add this to your PadalaPlan'}</h2>
          <p>
            {tl
              ? 'Wala sa browser na ito ang notebook mo. Kopyahin ang update, buksan ang PadalaPlan kung saan mo ito ginagamit, pindutin ang "May natanggap akong update", at i-paste.'
              : 'Your notebook is not in this browser. Copy the update, open PadalaPlan where you normally use it, tap "I received an update", and paste.'}
          </p>
          {copyButton}
        </>
      )
    }
    return (
      <form
        className="modal-form"
        onSubmit={(e) => {
          e.preventDefault()
          if (name.trim()) onSave(joinFromUpdate(u, name))
        }}
      >
        <h2>{tl ? 'Buksan ang checklist ng pamilya' : 'Open the family checklist'}</h2>
        <p>
          {tl
            ? 'Dito mo mamarkahan ang mga bayad na bill. Mase-save ito sa phone na ito. Walang account o password.'
            : 'Mark bills paid here. It is saved on this phone. No account or password.'}
        </p>
        <label className="field">
          <span>{tl ? 'Pangalan mo' : 'Your name'}</span>
          <input required maxLength={60} value={name} onChange={(e) => setName(e.target.value)} placeholder={tl ? 'hal. Nanay' : 'e.g. Nanay'} data-testid="join-name" />
        </label>
        <button type="submit" className="btn-primary" data-testid="join-household">
          {tl ? 'Buksan ang checklist' : 'Open checklist'}
        </button>
        {isChatBrowser() && (
          <p className="modal-note" data-testid="chat-browser-tip">
            {tl
              ? 'Nasa browser ka ng chat app. Mas mainam na buksan ito sa Chrome o Safari: pindutin ang menu (⋮ o …), tapos "Open in browser".'
              : 'You are inside your chat app’s browser. It is safer to open this in Chrome or Safari: tap the menu (⋮ or …), then "Open in browser".'}
          </p>
        )}
        <p className="modal-note">
          {tl ? 'Ginagamit mo na ba ang PadalaPlan sa ibang browser o sa Home Screen? Kopyahin at i-paste doon.' : 'Already use PadalaPlan in another browser or from your Home Screen? Copy the update and paste it there.'}
        </p>
        {copyButton}
      </form>
    )
  }

  const month = update?.at.slice(0, 7) ?? ''
  const total = update?.padalas.filter((p) => p.date.startsWith(month)).reduce((s, p) => s + p.phpReceived, 0) ?? 0
  const bills = update?.items.filter((i) => i.bucket === 'bills') ?? []
  const unpaid = bills.filter((b) => !b.paid)

  return (
    <div className="verify-shell" data-testid="update-page">
      <header className="landing-nav">
        <div className="landing-nav-inner">
          <span className="brand">
            <BrandMark />
            <span className="brand-text">
              <span className="brand-name">PadalaPlan</span>
              <span className="brand-sub">by ZENYX</span>
            </span>
          </span>
          <div className="verify-nav-actions">
            <TextSizeControl variant="compact" />
            <button type="button" className="btn-secondary" onClick={onClose} data-testid="close-update">
              {notebook ? (tl ? 'Notebook ko' : 'My notebook') : tl ? 'Isara' : 'Close'}
            </button>
          </div>
        </div>
      </header>

      <main className="verify-main">
        {error ? (
          <div className="card verify-card" data-testid="update-error">
            <h1>This update could not be opened</h1>
            <p>{error}</p>
          </div>
        ) : !update ? (
          <div className="card verify-card">
            <p className="muted">Opening update…</p>
          </div>
        ) : (
          <>
            <section className={'verify-banner' + (update.demo ? ' is-demo' : '')}>
              <div className="verify-banner-top">
                <span className="verify-badge">
                  {update.demo ? 'Demo' : tl ? `Mula kay ${update.by}` : `Shared by ${update.by}`}
                </span>
                <div className="lang-toggle" role="group" aria-label="Language">
                  <button type="button" className={tl ? '' : 'is-active'} onClick={() => setLang('en')}>
                    English
                  </button>
                  <button type="button" className={tl ? 'is-active' : ''} onClick={() => setLang('tl')}>
                    Tagalog
                  </button>
                </div>
              </div>
              <h1>{update.familyName}</h1>
              <p className="verify-meta">{dateTime(update.at)}</p>
            </section>

            <section className="card verify-section" data-testid="update-action">
              {renderAction(update)}
            </section>

            <section className="verify-stats">
              <div className="card verify-stat">
                <span>{tl ? 'Padala ngayong buwan' : 'Padala this month'}</span>
                <strong className="mono">{php(total)}</strong>
              </div>
              <div className="card verify-stat">
                <span>{tl ? 'Bayad na' : 'Bills paid'}</span>
                <strong className="mono">
                  {bills.length - unpaid.length} / {bills.length}
                </strong>
              </div>
              <div className="card verify-stat">
                <span>{tl ? 'Babayaran pa' : 'Still to pay'}</span>
                <strong className="mono">{php(unpaid.reduce((s, b) => s + b.amount, 0))}</strong>
              </div>
            </section>

            {bills.length > 0 && (
              <section className="card verify-section">
                <h2>{tl ? 'Mga bayarin' : 'Bills'}</h2>
                <ul className="verify-bill-list">
                  {bills.map((b) => (
                    <li key={b.id} className="verify-bill-row">
                      <div className="verify-bill-info">
                        <div className="verify-bill-title">
                          <strong>{b.name}</strong>
                          <span className={'status-chip' + (b.paid ? ' is-paid' : '')}>
                            {b.paid ? (tl ? 'Bayad na' : 'Paid') : tl ? 'Hindi pa bayad' : 'Not paid'}
                          </span>
                        </div>
                        <div className="verify-bill-meta">
                          {b.paid ? (
                            <>
                              {b.paidBy && <span>{b.paidBy}</span>}
                              {b.paymentRef && <span className="mono"> · Ref: {b.paymentRef}</span>}
                            </>
                          ) : (
                            b.dueDay && <span>{tl ? `Due tuwing ika-${b.dueDay}` : `Due day ${b.dueDay}`}</span>
                          )}
                        </div>
                      </div>
                      <span className="mono verify-bill-amt">{php(b.amount)}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <p className="verify-footer-note">
              {tl
                ? 'Galing ito sa taong nagpadala ng link. Hindi ito beripikado ng PadalaPlan o ng anumang bangko.'
                : 'These records come from the person who sent the link. PadalaPlan and banks have not verified them.'}
            </p>
          </>
        )}
      </main>
    </div>
  )
}
