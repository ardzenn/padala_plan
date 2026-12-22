import { useEffect, useState } from 'react'
import { TextSizeControl } from './TextSizeControl'
import { fetchVerifiedSnapshot } from '../utils/api'
import type { VerifiedSnapshotResponse } from '../utils/api'
import { loadDemoSnapshot } from '../utils/imageCompress'
import { php } from '../utils/format'
import { ReceiptLightbox } from './MarkPaidModal'
import type { BudgetItem } from '../types'

function formatDateTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    })
  } catch {
    return iso
  }
}

export function VerifyPage({
  snapshotId,
  onOpenApp,
}: {
  snapshotId: string
  onOpenApp: () => void
}) {
  const [data, setData] = useState<VerifiedSnapshotResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [viewingReceipt, setViewingReceipt] = useState<BudgetItem | null>(null)

  useEffect(() => {
    let active = true
    setLoading(true)
    setError(null)

    if (snapshotId.startsWith('demo-')) {
      const local = loadDemoSnapshot<VerifiedSnapshotResponse>(snapshotId)
      if (local) {
        setData({ ...local, isDemo: true })
        setLoading(false)
      } else {
        setError('This demo preview link has expired or was created on another browser.')
        setLoading(false)
      }
      return
    }

    fetchVerifiedSnapshot(snapshotId)
      .then((res) => {
        if (!active) return
        setData(res)
        setLoading(false)
      })
      .catch((err: unknown) => {
        if (!active) return
        setError(err instanceof Error ? err.message : 'Verified summary not found')
        setLoading(false)
      })

    return () => {
      active = false
    }
  }, [snapshotId])

  const bills = data?.payload.items.filter((i) => i.bucket === 'bills') ?? []
  const otherItems = data?.payload.items.filter((i) => i.bucket !== 'bills') ?? []
  const paidBills = bills.filter((b) => b.paid)
  const unpaidBills = bills.filter((b) => !b.paid)
  const paidTotal = paidBills.reduce((s, b) => s + b.amount, 0)
  const remainingTotal = unpaidBills.reduce((s, b) => s + b.amount, 0)

  return (
    <div className="verify-shell" data-testid="verify-page">
      <header className="landing-nav">
        <div className="landing-nav-inner">
          <a
            className="brand"
            href="/"
            onClick={(e) => {
              e.preventDefault()
              onOpenApp()
            }}
          >
            <svg className="brand-mark" viewBox="0 0 40 40" aria-hidden="true">
              <rect width="40" height="40" rx="11" fill="#0F2922" />
              <circle cx="20" cy="20" r="14" fill="#FAF9F6" />
              <path
                d="M10.2 15.2a11.4 11.4 0 0 1 19.6 0"
                fill="none"
                stroke="#C2592B"
                strokeWidth="2"
                strokeLinecap="round"
              />
              <text
                x="20"
                y="26.5"
                textAnchor="middle"
                fontFamily="Geist, system-ui, sans-serif"
                fontWeight="700"
                fontSize="18"
                fill="#0F2922"
              >
                P
              </text>
            </svg>
            <span className="brand-text">
              <span className="brand-name">PadalaPlan</span>
              <span className="brand-sub">by ZENYX</span>
            </span>
          </a>

          <div className="verify-nav-actions">
            <TextSizeControl variant="compact" />
            <button type="button" className="btn-secondary" onClick={onOpenApp} data-testid="verify-back-app">
              Open PadalaPlan
            </button>
          </div>
        </div>
      </header>

      <main className="verify-main">
        {loading ? (
          <div className="card verify-card">
            <p className="muted">Checking verified record…</p>
          </div>
        ) : error || !data ? (
          <div className="card verify-card">
            <p className="eyebrow">Verification unavailable</p>
            <h1>We couldn&apos;t find that verified summary.</h1>
            <p className="muted">{error || 'Please ask your family member to send a fresh verified link.'}</p>
            <div style={{ marginTop: 18 }}>
              <button type="button" className="btn-primary" onClick={onOpenApp}>
                Go to PadalaPlan
              </button>
            </div>
          </div>
        ) : (
          <>
            <section className={'verify-banner' + (data.isDemo ? ' is-demo' : '')} data-testid="verify-banner">
              <div className="verify-banner-top">
                <span className="verify-badge">
                  {data.isDemo
                    ? 'Demo Preview — sign in to generate a server-verified link'
                    : data.verified
                      ? '✓ Verified by PadalaPlan · ZENYX'
                      : '⚠ Verification mismatch'}
                </span>
                <span className="verify-code mono" data-testid="verify-hash">
                  Code: {data.shortHash}
                </span>
              </div>
              <h1>{data.payload.familyName} — Weekly Summary</h1>
              <p className="verify-meta">
                Locked on {formatDateTime(data.createdAt)} · Shared by <strong>{data.createdBy}</strong>
              </p>
            </section>

            <section className="verify-stats">
              <div className="card verify-stat">
                <span>Total Padala Received</span>
                <strong className="mono">{php(data.payload.totalReceivedPhp)}</strong>
                <small className="muted">{data.payload.padalas.length} remittance(s)</small>
              </div>
              <div className="card verify-stat">
                <span>Bills Paid</span>
                <strong className="mono">{php(paidTotal)}</strong>
                <small className="muted">
                  {paidBills.length} of {bills.length} bills paid
                </small>
              </div>
              <div className="card verify-stat">
                <span>Bills Remaining</span>
                <strong className="mono">{php(remainingTotal)}</strong>
                <small className="muted">{unpaidBills.length} still pending</small>
              </div>
            </section>

            <section className="card verify-section">
              <div className="section-head">
                <div>
                  <p className="eyebrow">Bills &amp; receipt proof</p>
                  <h2>Payment status</h2>
                </div>
              </div>

              <ul className="verify-bill-list">
                {bills.map((b) => (
                  <li key={b.id} className="verify-bill-row">
                    <div className="verify-bill-info">
                      <div className="verify-bill-title">
                        <strong>{b.name}</strong>
                        <span className={'status-chip' + (b.paid ? ' is-paid' : '')}>
                          {b.paid ? 'Verified Paid' : 'Pending'}
                        </span>
                      </div>
                      <div className="verify-bill-meta">
                        {b.paid ? (
                          <>
                            {b.paidBy && <span>Marked paid by {b.paidBy}</span>}
                            {b.paidAt && <span>· {formatDateTime(b.paidAt)}</span>}
                            {b.paymentRef && <span className="mono">· Ref: {b.paymentRef}</span>}
                          </>
                        ) : (
                          <span>{b.dueDay ? `Due day ${b.dueDay}` : 'Not yet marked paid'}</span>
                        )}
                      </div>
                    </div>

                    <div className="verify-bill-right">
                      <span className="mono verify-bill-amt">{php(b.amount)}</span>
                      {b.paid && (b.receiptImage || b.paymentRef) && (
                        <button
                          type="button"
                          className="btn-ghost btn-sm"
                          onClick={() => setViewingReceipt(b)}
                          data-testid={'view-receipt-' + b.id}
                        >
                          {b.receiptImage ? 'View receipt' : 'View proof'}
                        </button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>

              {otherItems.length > 0 && (
                <div className="verify-sub-list">
                  <p className="eyebrow" style={{ marginTop: 20 }}>
                    Savings &amp; Family Allowance
                  </p>
                  <ul className="verify-bill-list">
                    {otherItems.map((item) => (
                      <li key={item.id} className="verify-bill-row">
                        <div className="verify-bill-info">
                          <div className="verify-bill-title">
                            <strong>{item.name}</strong>
                            <span className={'status-chip' + (item.paid ? ' is-paid' : '')}>
                              {item.paid ? 'Set aside' : 'Planned'}
                            </span>
                          </div>
                          {item.paymentRef && (
                            <div className="verify-bill-meta">
                              <span className="mono">Ref: {item.paymentRef}</span>
                            </div>
                          )}
                        </div>
                        <div className="verify-bill-right">
                          <span className="mono verify-bill-amt">{php(item.amount)}</span>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </section>

            {data.payload.activity && data.payload.activity.length > 0 && (
              <section className="card verify-section">
                <p className="eyebrow">Household audit trail</p>
                <h2>Recent activity</h2>
                <ul className="activity-list">
                  {data.payload.activity.slice(0, 10).map((a) => (
                    <li key={a.id} className="activity-row">
                      <div>
                        <strong>{a.actorName}</strong>
                        <span className="activity-role">{a.actorRole === 'sender' ? 'OFW Sender' : 'Family'}</span>
                        <p>{a.summary}</p>
                      </div>
                      <span className="muted activity-time">{formatDateTime(a.createdAt)}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <p className="verify-footer-note">
              This summary is a read-only snapshot locked at creation time. Numbers, timestamps, and attached receipts cannot be edited after the link is generated.
            </p>
          </>
        )}
      </main>

      {viewingReceipt && (
        <ReceiptLightbox
          title={viewingReceipt.name}
          paymentRef={viewingReceipt.paymentRef}
          paidBy={viewingReceipt.paidBy}
          paidAt={viewingReceipt.paidAt}
          image={viewingReceipt.receiptImage}
          onClose={() => setViewingReceipt(null)}
        />
      )}
    </div>
  )
}
