import { useEffect, useMemo, useState } from 'react'
import type { BudgetItem, Currency, Padala, Split } from '../types'
import { monthLabel, php } from '../utils/format'
import { appendVerifyLink, buildDigest, ordinal } from '../utils/smartEngine'
import type { DigestLang } from '../utils/smartEngine'
import type { CreateSnapshotResponse } from '../utils/api'
import { buildVerifyShareUrl } from '../utils/api'
import { MarkPaidModal, ReceiptLightbox } from './MarkPaidModal'
import { TextSizeControl } from './TextSizeControl'

export function FamilyView({
  familyName,
  padalas,
  split,
  items,
  monthTotalPhp,
  rates,
  lang,
  onLang,
  onMarkBillPaid,
  onUnmarkBill,
  onCreateVerifiedLink,
  onOpenVerify,
  synced = false,
}: {
  familyName: string
  padalas: Padala[]
  split: Split
  items: BudgetItem[]
  monthTotalPhp: number
  rates: Record<Currency, number>
  lang: DigestLang
  onLang: (l: DigestLang) => void
  onMarkBillPaid: (item: BudgetItem, proof: { paymentRef?: string; receiptImage?: string }) => void
  onUnmarkBill: (item: BudgetItem) => void
  onCreateVerifiedLink: (lang: DigestLang) => Promise<CreateSnapshotResponse>
  onOpenVerify: (id: string) => void
  /** True when signed into a synced household. */
  synced?: boolean
}) {
  const tl = lang === 'tl'
  const [markingItem, setMarkingItem] = useState<BudgetItem | null>(null)
  const [viewingProof, setViewingProof] = useState<BudgetItem | null>(null)
  const [snapshot, setSnapshot] = useState<CreateSnapshotResponse | null>(null)
  // A demo preview link must not linger after signing in (and vice versa).
  useEffect(() => {
    setSnapshot(null)
  }, [synced])
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState(false)

  const bills = useMemo(() => items.filter((i) => i.bucket === 'bills'), [items])
  const savingsItems = useMemo(() => items.filter((i) => i.bucket === 'savings'), [items])

  const savingsBudget = Math.round((monthTotalPhp * split.savings) / 100)
  const savingsGoal = savingsItems.reduce((s, i) => s + i.amount, 0) || Math.max(savingsBudget, 1)
  const savingsPct = Math.min(100, Math.round((savingsBudget / savingsGoal) * 100))

  const paidCount = bills.filter((b) => b.paid).length

  async function handleShareVerified() {
    setBusy(true)
    try {
      const snap = snapshot ?? (await onCreateVerifiedLink(lang))
      setSnapshot(snap)
      const url = buildVerifyShareUrl(snap.verifyUrl)
      const text = appendVerifyLink(
        buildDigest({ familyName, monthTotalPhp, padalas, items, split, midRates: rates, synced }, lang),
        url,
        lang,
        synced,
      )
      try {
        await navigator.clipboard.writeText(text)
      } catch {
        // ignore clipboard errors in restricted browsers
      }
      setCopied(true)
      window.setTimeout(() => setCopied(false), 3000)
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="calm-shell family-shell" data-testid="family-view">
      <div className="family-top-bar">
        <div>
          <p className="eyebrow">{familyName} · {monthLabel()}</p>
          <h1 className="hero-title">{tl ? 'Ulat ng Padala ng Pamilya' : 'Family Padala Summary'}</h1>
        </div>
        <div className="family-controls">
          <TextSizeControl variant="labeled" lang={tl ? 'tl' : 'en'} />
          <div className="lang-toggle" role="group" aria-label="Language">
            <button
              type="button"
              className={lang === 'en' ? 'is-active' : ''}
              onClick={() => onLang('en')}
              data-testid="family-lang-en"
            >
              English
            </button>
            <button
              type="button"
              className={lang === 'tl' ? 'is-active' : ''}
              onClick={() => onLang('tl')}
              data-testid="family-lang-tl"
            >
              Tagalog
            </button>
        </div>
        </div>
      </div>

      <div className="calm-stack">
        <section className="card family-hero-card">
          <span className="muted">{tl ? 'Natanggap ngayong buwan' : 'Total Received This Month'}</span>
          <div className="hero-total mono">{php(monthTotalPhp, true)}</div>
          <p className="muted" style={{ margin: 0 }}>
            {tl
              ? `${paidCount} sa ${bills.length} bayarin ang nabayaran na`
              : `${paidCount} of ${bills.length} bills paid this month`}
          </p>
        </section>

        <section className="card">
          <p className="eyebrow">{tl ? 'Mga Bayarin' : 'Bills to Pay'}</p>
          <h2>{tl ? 'Markahan at maglagay ng resibo kapag bayad na' : 'Tap Mark Paid to add a receipt'}</h2>

          <ul className="calm-bill-list">
            {bills.map((b) => (
              <li key={b.id} className={'calm-bill-row' + (b.paid ? ' is-paid' : '')}>
                <div className="calm-bill-left">
                  <strong>{b.name}</strong>
                  <span className="muted">
                    {b.paid ? (
                      <>
                        {b.paymentRef ? `Ref: ${b.paymentRef}` : tl ? 'Bayad na' : 'Paid'}
                        {b.receiptImage ? (tl ? ' · May resibo' : ' · Receipt attached') : ''}
                      </>
                    ) : b.dueDay ? (
                      tl ? `Due tuwing ika-${b.dueDay}` : `Due ${ordinal(b.dueDay)} of month`
                    ) : tl ? (
                      'Hindi pa bayad'
                    ) : (
                      'Pending'
                    )}
                  </span>
                </div>

                <div className="calm-bill-right">
                  <span className="calm-bill-amt mono">{php(b.amount, true)}</span>
                  {b.paid ? (
                    <div className="paid-actions">
                      <button
                        type="button"
                        className="verified-paid-pill"
                        onClick={() => setViewingProof(b)}
                      >
                        ✓ {tl ? 'Bayad' : 'Verified Paid'}{b.receiptImage ? ' 📎' : ''}
                      </button>
                      <button type="button" className="btn-link-subtle" onClick={() => onUnmarkBill(b)}>
                        {tl ? 'Ibalik' : 'Undo'}
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      className="btn-primary btn-sm"
                      onClick={() => setMarkingItem(b)}
                      data-testid={'family-mark-paid-' + b.id}
                    >
                      {tl ? 'Mark Paid + Resibo' : 'Mark Paid + Add Receipt'}
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className="card">
          <p className="eyebrow">{tl ? 'Ipon ng Pamilya' : 'Savings Progress'}</p>
          <div className="savings-row">
            <strong className="mono">{php(savingsBudget, true)}</strong>
            <span className="muted">
              {tl ? `target: ${php(savingsGoal, true)} (${savingsPct}%)` : `of ${php(savingsGoal, true)} monthly goal (${savingsPct}%)`}
            </span>
          </div>
          <div className="savings-track" aria-hidden="true">
            <div className="savings-fill" style={{ width: `${savingsPct}%` }} />
          </div>
        </section>

        <section className="card family-share-card">
          <div>
            <h3>{tl ? 'Magpadala ng Verified Update' : 'Share Verified Update'}</h3>
            <p className="muted" style={{ margin: '4px 0 0' }}>
              {tl
                ? 'Gumawa ng read-only link na may mga resibo para sa Messenger o Viber.'
                : 'Creates a locked link with all paid bills and receipts for Messenger or Viber.'}
            </p>
          </div>
          <div className="proof-actions">
            <button
              type="button"
              className="btn-primary"
              onClick={() => void handleShareVerified()}
              disabled={busy}
              data-testid="family-share-verified"
            >
              {copied
                ? tl ? '✓ Nakopya na!' : '✓ Copied with Verified Link'
                : busy
                  ? tl ? 'Ginagawa…' : 'Creating…'
                  : tl ? 'Share Verified Update' : 'Share Verified Update'}
            </button>
            {snapshot && (
              <button
                type="button"
                className="btn-secondary"
                onClick={() => onOpenVerify(snapshot.id)}
              >
                {tl ? 'Buksan ang Link →' : 'Open Verified Page →'}
              </button>
            )}
          </div>
        </section>
      </div>

      {markingItem && (
        <MarkPaidModal
          item={markingItem}
          lang={lang}
          onClose={() => setMarkingItem(null)}
          onConfirm={(proof) => {
            onMarkBillPaid(markingItem, proof)
            setMarkingItem(null)
          }}
        />
      )}

      {viewingProof && (
        <ReceiptLightbox
          title={viewingProof.name}
          paymentRef={viewingProof.paymentRef}
          paidBy={viewingProof.paidBy}
          paidAt={viewingProof.paidAt}
          image={viewingProof.receiptImage}
          onClose={() => setViewingProof(null)}
        />
      )}
    </main>
  )
}
