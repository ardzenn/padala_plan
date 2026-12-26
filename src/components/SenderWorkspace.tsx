import { useEffect, useMemo, useState } from 'react'
import type { BucketId, BudgetItem, Currency, Notebook, Padala, RateAlert, SenderSubTab, Split } from '../types'
import { CURRENCIES } from '../types'
import { CURRENCY_META, FEE_SCALE, OFFLINE_RATES_AS_OF, PROVIDER_COST_MODEL } from '../data/defaults'
import type { FxState } from '../hooks/useFxRates'
import { money, monthKey, monthLabel, num, php, rateDigits, round2, shortDate, todayIso, uid } from '../utils/format'
import { parseReceipt, SAMPLE_RECEIPTS } from '../utils/receiptParser'
import { ordinal, watchTransfer } from '../utils/smartEngine'
import { buildHouseholdCsv, downloadCsv } from '../utils/csvExport'
import type { DigestLang } from '../utils/smartEngine'
import { MarkPaidModal, ReceiptLightbox } from './MarkPaidModal'
import { ShareUpdate } from './ShareUpdate'

function formatTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    })
  } catch {
    return iso
  }
}

export function SenderWorkspace({
  subTab,
  onSubTab,
  notebook,
  demo,
  onCurrency,
  monthTotalPhp,
  fx,
  onAlert,
  onDigestLang,
  onAddPadala,
  onRemovePadala,
  onSplit,
  onMarkBillPaid,
  onUnmarkBill,
  onAddBill,
  onRemoveBill,
  onStartMonth,
  onShared,
  onReceive,
  onOpenNotebook,
  prefillText,
  prefillNonce,
}: {
  subTab: SenderSubTab
  onSubTab: (t: SenderSubTab) => void
  notebook: Notebook
  demo: boolean
  onCurrency: (c: Currency) => void
  monthTotalPhp: number
  fx: FxState
  onAlert: (a: RateAlert) => void
  onDigestLang: (l: DigestLang) => void
  onAddPadala: (p: Padala) => void
  onRemovePadala: (id: string) => void
  onSplit: (s: Split) => void
  onMarkBillPaid: (item: BudgetItem, proof: { paymentRef?: string; receiptImage?: string }) => void
  onUnmarkBill: (item: BudgetItem) => void
  onAddBill: (item: Omit<BudgetItem, 'id'>) => void
  onRemoveBill: (id: string) => void
  onStartMonth: () => void
  onShared: () => void
  onReceive: () => void
  onOpenNotebook: () => void
  prefillText: string | null
  prefillNonce: number
}) {
  const { familyName, currency, padalas, items, split, alert } = notebook
  const activity = notebook.activity ?? []

  // Overview state
  const [logOpen, setLogOpen] = useState(false)
  const [historyOpen, setHistoryOpen] = useState(false)
  const [splitOpen, setSplitOpen] = useState(false)
  const [addBillOpen, setAddBillOpen] = useState(false)

  // Log padala form
  const [sendAmt, setSendAmt] = useState('500')
  const [provider, setProvider] = useState('Wise')
  const [feeStr, setFeeStr] = useState('4.05')
  const [refStr, setRefStr] = useState('')

  // Add bill form
  const [newBillName, setNewBillName] = useState('')
  const [newBillAmt, setNewBillAmt] = useState('')
  const [newBillDue, setNewBillDue] = useState('')

  // Proof modals
  const [markingItem, setMarkingItem] = useState<BudgetItem | null>(null)
  const [viewingProof, setViewingProof] = useState<BudgetItem | null>(null)

  // Rates & SMS tab state
  const [fxAmount, setFxAmount] = useState(500)
  const [smsText, setSmsText] = useState('')
  const [smsLoggedNotice, setSmsLoggedNotice] = useState<string | null>(null)

  useEffect(() => {
    if (prefillText && prefillNonce > 0) {
      setSmsText(prefillText)
      onSubTab('rates')
    }
  }, [prefillText, prefillNonce, onSubTab])

  const bills = useMemo(() => items.filter((i) => i.bucket === 'bills'), [items])
  const paidBillsCount = bills.filter((b) => b.paid).length

  const billsBudget = Math.round((monthTotalPhp * split.bills) / 100)
  const savingsBudget = Math.round((monthTotalPhp * split.savings) / 100)
  const allowanceBudget = Math.round((monthTotalPhp * split.allowance) / 100)

  const currentRate = fx.rates[currency] ?? 58.42
  const alertOn = alert.enabled && alert.currency === currency
  const alertThreshold = alert.currency === currency && alert.threshold > 0 ? alert.threshold : round2(currentRate)
  const alertRate = fx.rates[alert.currency] ?? 0
  const alertReached = alert.enabled && fx.status === 'live' && alert.threshold > 0 && alertRate >= alert.threshold
  const hasLastMonthBills = items.some((i) => i.paid && i.paidAt && monthKey(new Date(i.paidAt)) < monthKey())
  const previewPhp = Math.max(0, round2((Number(sendAmt) - Number(feeStr || 0)) * currentRate))

  function handleSavePadala(e: React.FormEvent) {
    e.preventDefault()
    const amt = Number(sendAmt)
    const fee = Math.max(0, Number(feeStr) || 0)
    if (!Number.isFinite(amt) || amt <= 0) return
    const phpReceived = round2(Math.max(amt - fee, 0) * currentRate)
    onAddPadala({
      id: uid('p'),
      date: todayIso(),
      provider,
      sourceAmount: amt,
      sourceCurrency: currency,
      fxRate: round2(currentRate),
      fee,
      phpReceived,
      reference: refStr.trim() || undefined,
      via: 'manual',
    })
    setRefStr('')
    setLogOpen(false)
  }

  function handleSaveBill(e: React.FormEvent) {
    e.preventDefault()
    const amt = Number(newBillAmt)
    if (!newBillName.trim() || !Number.isFinite(amt) || amt <= 0) return
    const dueNum = Number(newBillDue)
    onAddBill({
      bucket: 'bills',
      name: newBillName.trim(),
      amount: amt,
      paid: false,
      dueDay: Number.isInteger(dueNum) && dueNum >= 1 && dueNum <= 31 ? dueNum : undefined,
    })
    setNewBillName('')
    setNewBillAmt('')
    setNewBillDue('')
    setAddBillOpen(false)
  }

  function adjustSplit(bucket: BucketId, rawVal: number) {
    const val = Math.max(0, Math.min(100, Math.round(rawVal)))
    const others = (['bills', 'savings', 'allowance'] as BucketId[]).filter((b) => b !== bucket)
    const remaining = 100 - val
    const sumOthers = split[others[0]] + split[others[1]]
    let a = 0
    let b = 0
    if (sumOthers === 0) {
      a = Math.round(remaining / 2)
      b = remaining - a
    } else {
      a = Math.round((split[others[0]] / sumOthers) * remaining)
      b = remaining - a
    }
    onSplit({ ...split, [bucket]: val, [others[0]]: a, [others[1]]: b })
  }

  // Provider comparison for Rates & SMS
  const providerQuotes = useMemo(() => {
    const scale = FEE_SCALE[currency] ?? 1
    return PROVIDER_COST_MODEL.map((p) => {
      const fee = round2(p.feeFixed * scale + (fxAmount * p.feePct) / 100)
      const rate = round2(currentRate * (1 - p.marginPct / 100))
      const netPhp = round2(Math.max(0, fxAmount - fee) * rate)
      return { ...p, fee, rate, netPhp }
    }).sort((a, b) => b.netPhp - a.netPhp)
  }, [currency, currentRate, fxAmount])

  const parsedSms = useMemo(() => (smsText.trim().length >= 8 ? parseReceipt(smsText) : null), [smsText])
  const feeWatch = useMemo(() => {
    if (!parsedSms || !parsedSms.netPhp) return null
    return watchTransfer(
      {
        provider: parsedSms.provider,
        sourceAmount: parsedSms.sourceAmount ?? 0,
        sourceCurrency: ((CURRENCIES as string[]).includes(parsedSms.sourceCurrency ?? '') || parsedSms.sourceCurrency === 'PHP' ? parsedSms.sourceCurrency : 'PHP') as Currency | 'PHP',
        fxRate: parsedSms.fxRate ?? 1,
        fee: parsedSms.fee ?? 0,
        phpReceived: parsedSms.netPhp,
      },
      fx.rates,
    )
  }, [parsedSms, fx.rates])

  function handleApplySms() {
    if (!parsedSms || !parsedSms.netPhp) return
    onAddPadala({
      id: uid('p'),
      date: todayIso(),
      provider: parsedSms.provider === 'Unknown' ? 'Transfer' : parsedSms.provider,
      sourceAmount: parsedSms.sourceAmount ?? parsedSms.netPhp,
      sourceCurrency: ((CURRENCIES as string[]).includes(parsedSms.sourceCurrency ?? '') || parsedSms.sourceCurrency === 'PHP' ? parsedSms.sourceCurrency : 'PHP') as Currency | 'PHP',
      fxRate: parsedSms.fxRate ?? 1,
      fee: parsedSms.fee ?? 0,
      phpReceived: parsedSms.netPhp,
      reference: parsedSms.reference ?? undefined,
      via: 'receipt',
    })
    setSmsLoggedNotice(`Logged ${php(parsedSms.netPhp, true)} from ${parsedSms.provider}.`)
    setSmsText('')
    window.setTimeout(() => setSmsLoggedNotice(null), 4000)
  }

  function handleExportCsv() {
    downloadCsv(buildHouseholdCsv({ householdName: familyName, currency, remittances: padalas, bills: items, split }))
  }

  return (
    <main className="calm-shell" data-testid="sender-workspace">
      <div className="subtabs-bar" role="tablist" aria-label="Workspace sections">
        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'overview'}
          className={'subtab-btn' + (subTab === 'overview' ? ' is-active' : '')}
          onClick={() => onSubTab('overview')}
          data-testid="subtab-overview"
        >
          Overview
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'rates'}
          className={'subtab-btn' + (subTab === 'rates' ? ' is-active' : '')}
          onClick={() => onSubTab('rates')}
          data-testid="subtab-rates"
        >
          Rates &amp; SMS
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'proof'}
          className={'subtab-btn' + (subTab === 'proof' ? ' is-active' : '')}
          onClick={() => onSubTab('proof')}
          data-testid="subtab-proof"
        >
          Share
        </button>
      </div>

      {alertReached && (
        <p className="sync-banner" role="status">
          1 {alert.currency} is now ₱{num(alertRate, rateDigits(alertRate))}, at or above your target of ₱
          {num(alert.threshold, rateDigits(alert.threshold))}.
        </p>
      )}

      {/* ==================== TAB 1: OVERVIEW ==================== */}
      {subTab === 'overview' && (
        <div className="calm-stack" data-testid="panel-overview">
          <section className="card hero-card">
            <div className="hero-card-top">
              <div>
                <p className="eyebrow">{familyName} · {monthLabel()}</p>
                <h1 className="hero-title">This Month&apos;s Padala</h1>
              </div>
              <button
                type="button"
                className="btn-primary"
                onClick={() => setLogOpen((v) => !v)}
                data-testid="toggle-log-padala"
              >
                {logOpen ? 'Close' : '+ Log Padala'}
              </button>
            </div>

            <div className="hero-total mono" data-testid="month-total">
              {php(monthTotalPhp, true)}
            </div>

            <div className="hero-buckets">
              <div className="hero-bucket">
                <span className="bucket-dot dot-bills" />
                <div>
                  <span className="muted">Bills ({split.bills}%)</span>
                  <strong className="mono">{php(billsBudget, true)}</strong>
                </div>
              </div>
              <div className="hero-bucket">
                <span className="bucket-dot dot-savings" />
                <div>
                  <span className="muted">Savings ({split.savings}%)</span>
                  <strong className="mono">{php(savingsBudget, true)}</strong>
                </div>
              </div>
              <div className="hero-bucket">
                <span className="bucket-dot dot-allowance" />
                <div>
                  <span className="muted">Family Allowance ({split.allowance}%)</span>
                  <strong className="mono">{php(allowanceBudget, true)}</strong>
                </div>
              </div>
            </div>

            {logOpen && (
              <form className="inline-drawer" onSubmit={handleSavePadala} data-testid="log-padala-form">
                <div className="drawer-grid">
                  <label className="field-block">
                    <span>Amount sent ({currency})</span>
                    <input
                      type="number"
                      step="0.01"
                      min="1"
                      value={sendAmt}
                      onChange={(e) => setSendAmt(e.target.value)}
                      required
                    />
                  </label>
                  <label className="field-block">
                    <span>Provider</span>
                    <select value={provider} onChange={(e) => setProvider(e.target.value)}>
                      <option value="Wise">Wise</option>
                      <option value="Remitly">Remitly</option>
                      <option value="Taptap Send">Taptap Send</option>
                      <option value="GCash">GCash</option>
                      <option value="Bank transfer">Bank transfer</option>
                    </select>
                  </label>
                  <label className="field-block">
                    <span>Fee ({currency})</span>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={feeStr}
                      onChange={(e) => setFeeStr(e.target.value)}
                    />
                  </label>
                  <label className="field-block">
                    <span>Reference # (optional)</span>
                    <input
                      type="text"
                      value={refStr}
                      onChange={(e) => setRefStr(e.target.value)}
                      placeholder="e.g. WISE-4471902"
                    />
                  </label>
                </div>
                <div className="drawer-foot">
                  <span className="muted">
                    Estimated received: <strong className="mono">{php(previewPhp)}</strong> (at 1 {currency} = ₱{num(currentRate, rateDigits(currentRate))})
                  </span>
                  <button type="submit" className="btn-primary">
                    Save Padala
                  </button>
                </div>
              </form>
            )}

            <div className="hero-card-foot">
              <button
                type="button"
                className="btn-link-subtle"
                onClick={() => setHistoryOpen((v) => !v)}
              >
                {historyOpen ? 'Hide transfer history' : `Transfer history (${padalas.length})`}
              </button>
              <span className="muted">
                {demo ? (
                  'Demo. Nothing here is saved.'
                ) : (
                  <button type="button" className="btn-link-subtle" onClick={onOpenNotebook} data-testid="backup-status">
                    {notebook.lastBackupAt ? `Backed up ${shortDate(notebook.lastBackupAt)}` : 'Only on this phone. Save a backup'}
                  </button>
                )}
              </span>
            </div>

            {historyOpen && (
              <ul className="simple-history">
                {padalas.length === 0 ? (
                  <li className="muted">No transfers logged yet.</li>
                ) : (
                  padalas.map((p) => (
                    <li key={p.id}>
                      <div>
                        <strong>{p.provider}</strong>
                        <span className="muted">
                          {' '}· {shortDate(p.date)} · {money(p.sourceAmount, p.sourceCurrency)}
                          {p.reference ? ` · ${p.reference}` : ''}
                        </span>
                      </div>
                      <div className="history-right">
                        <strong className="mono">{php(p.phpReceived, true)}</strong>
                        <button
                          type="button"
                          className="btn-link-subtle"
                          onClick={() => onRemovePadala(p.id)}
                          aria-label={`Remove ${p.provider} transfer`}
                        >
                          Remove
                        </button>
                      </div>
                    </li>
                  ))
                )}
              </ul>
            )}
          </section>

          <section className="card checklist-card">
            {hasLastMonthBills && (
              <div className="inline-drawer" data-testid="new-month">
                <p style={{ margin: 0 }}>
                  Some bills were paid last month. Start {monthLabel()} to mark every item unpaid again. This removes their
                  payment references and receipt photos, so save a backup first if you want to keep them.
                </p>
                <div className="drawer-foot">
                  <button type="button" className="btn-ghost btn-sm" onClick={onOpenNotebook}>
                    Save a backup
                  </button>
                  <button type="button" className="btn-primary btn-sm" onClick={onStartMonth} data-testid="start-month">
                    Start new month
                  </button>
                </div>
              </div>
            )}
            <div className="section-head">
              <div>
                <p className="eyebrow">Bills Checklist</p>
                <h2>
                  {paidBillsCount} of {bills.length} bills paid
                </h2>
              </div>
              <button
                type="button"
                className="btn-ghost btn-sm"
                onClick={() => setAddBillOpen((v) => !v)}
              >
                {addBillOpen ? 'Cancel' : '+ Add bill'}
              </button>
            </div>

            {addBillOpen && (
              <form className="inline-drawer" onSubmit={handleSaveBill}>
                <div className="drawer-grid drawer-grid-3">
                  <label className="field-block">
                    <span>Bill name</span>
                    <input
                      type="text"
                      value={newBillName}
                      onChange={(e) => setNewBillName(e.target.value)}
                      placeholder="e.g. Meralco Electricity"
                      required
                    />
                  </label>
                  <label className="field-block">
                    <span>Amount (PHP)</span>
                    <input
                      type="number"
                      min="1"
                      value={newBillAmt}
                      onChange={(e) => setNewBillAmt(e.target.value)}
                      placeholder="4350"
                      required
                    />
                  </label>
                  <label className="field-block">
                    <span>Due day (optional)</span>
                    <input
                      type="number"
                      min="1"
                      max="31"
                      value={newBillDue}
                      onChange={(e) => setNewBillDue(e.target.value)}
                      placeholder="15"
                    />
                  </label>
                </div>
                <div className="drawer-foot">
                  <span />
                  <button type="submit" className="btn-primary btn-sm">
                    Add to Checklist
                  </button>
                </div>
              </form>
            )}

            {bills.length === 0 && <p className="muted">No bills yet. Add electricity, water, tuition, or rent.</p>}
            <ul className="calm-bill-list">
              {bills.map((b) => (
                <li key={b.id} className={'calm-bill-row' + (b.paid ? ' is-paid' : '')}>
                  <div className="calm-bill-left">
                    <strong>{b.name}</strong>
                    <span className="muted">
                      {b.paid ? (
                        <>
                          {b.paymentRef ? `Ref: ${b.paymentRef}` : 'Paid'}
                          {b.paidBy ? ` · by ${b.paidBy}` : ''}
                          {b.receiptImage ? ' · Receipt attached' : ''}
                        </>
                      ) : b.dueDay ? (
                        `Due ${ordinal(b.dueDay)} of month`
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
                          data-testid={'verified-pill-' + b.id}
                        >
                          ✓ Paid{b.receiptImage ? ' 📎' : ''}
                        </button>
                        <button
                          type="button"
                          className="btn-link-subtle"
                          onClick={() => onUnmarkBill(b)}
                        >
                          Undo
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        className="btn-secondary btn-sm"
                        onClick={() => setMarkingItem(b)}
                        data-testid={'mark-paid-' + b.id}
                      >
                        Mark Paid
                      </button>
                    )}
                    <button
                      type="button"
                      className="icon-btn-quiet"
                      onClick={() => onRemoveBill(b.id)}
                      aria-label={`Remove ${b.name}`}
                      title="Remove bill"
                    >
                      ×
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          <section className="card split-compact-card">
            <div className="section-head">
              <div>
                <p className="eyebrow">Monthly Split</p>
                <p className="split-summary-line">
                  <strong>{split.bills}%</strong> Bills · <strong>{split.savings}%</strong> Savings ·{' '}
                  <strong>{split.allowance}%</strong> Family Allowance
                </p>
              </div>
              <button
                type="button"
                className="btn-ghost btn-sm"
                onClick={() => setSplitOpen((v) => !v)}
                data-testid="toggle-adjust-split"
              >
                {splitOpen ? 'Done' : 'Adjust split'}
              </button>
            </div>

            <div className="split-bar" aria-hidden="true">
              <div className="split-seg seg-bills" style={{ width: `${split.bills}%` }} />
              <div className="split-seg seg-savings" style={{ width: `${split.savings}%` }} />
              <div className="split-seg seg-allowance" style={{ width: `${split.allowance}%` }} />
            </div>

            {splitOpen && (
              <div className="split-sliders" data-testid="split-sliders">
                <label className="slider-row">
                  <span>Bills ({split.bills}%)</span>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={split.bills}
                    onChange={(e) => adjustSplit('bills', Number(e.target.value))}
                  />
                </label>
                <label className="slider-row">
                  <span>Savings ({split.savings}%)</span>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={split.savings}
                    onChange={(e) => adjustSplit('savings', Number(e.target.value))}
                  />
                </label>
                <label className="slider-row">
                  <span>Family Allowance ({split.allowance}%)</span>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={split.allowance}
                    onChange={(e) => adjustSplit('allowance', Number(e.target.value))}
                  />
                </label>
              </div>
            )}
          </section>
        </div>
      )}

      {/* ==================== TAB 2: RATES & SMS ==================== */}
      {subTab === 'rates' && (
        <div className="calm-stack" data-testid="panel-rates">
          <section className="card">
            <div className="section-head">
              <div>
                <p className="eyebrow">Today&apos;s Rate &amp; Best Way to Send</p>
                <h2>
                  1 {currency} = <span className="mono">₱{num(currentRate, rateDigits(currentRate))}</span>
                </h2>
              </div>
              <div className="rates-controls">
                <select
                  className="currency-select"
                  value={currency}
                  onChange={(e) => onCurrency(e.target.value as Currency)}
                  aria-label="Send currency"
                >
                  {CURRENCIES.map((c) => (
                    <option key={c} value={c}>
                      {c} — {CURRENCY_META[c].name}
                    </option>
                  ))}
                </select>
                <label className="inline-amount">
                  <span className="muted">Send</span>
                  <input
                    type="number"
                    min="10"
                    step="50"
                    value={fxAmount}
                    onChange={(e) => setFxAmount(Math.max(10, Number(e.target.value) || 0))}
                  />
                </label>
              </div>
            </div>

            <div className="provider-grid">
              {providerQuotes.map((q, idx) => (
                <div key={q.name} className={'provider-card' + (idx === 0 ? ' is-best' : '')}>
                  <div className="provider-head">
                    <strong>{q.name}</strong>
                    {idx === 0 && <span className="verified-pill">Best estimate</span>}
                  </div>
                  <div className="provider-net mono">{php(q.netPhp, true)}</div>
                  <p className="muted">
                    Fee: {money(q.fee, currency)} · Rate: ₱{num(q.rate, rateDigits(q.rate))}
                  </p>
                </div>
              ))}
            </div>

            <p className="muted" style={{ marginTop: 10 }}>
              Provider amounts are estimates from typical fees, not live quotes. Check the provider before sending.{' '}
              {fx.status === 'live' ? 'Rates are updated once a day.' : `Offline: using ${fx.updatedAt ? 'saved' : OFFLINE_RATES_AS_OF} rates.`}{' '}
              <a href="https://www.exchangerate-api.com" target="_blank" rel="noreferrer">
                Rates By Exchange Rate API
              </a>
            </p>

            <div className="alert-strip">
              <label className="alert-toggle">
                <input
                  type="checkbox"
                  checked={alertOn}
                  onChange={(e) => onAlert({ enabled: e.target.checked, currency, threshold: alertThreshold })}
                />
                <span>Show a notice in the app when 1 {currency} reaches</span>
              </label>
              <input
                type="number"
                step="0.1"
                className="alert-input mono"
                aria-label="Target rate in pesos"
                value={alertThreshold}
                onChange={(e) => onAlert({ enabled: alertOn, currency, threshold: Number(e.target.value) || round2(currentRate) })}
              />
              <span className="muted">PHP</span>
            </div>
          </section>

          <section className="card">
            <div className="section-head">
              <div>
                <p className="eyebrow">Paste SMS or Receipt</p>
                <h2>Fill in a transfer automatically</h2>
              </div>
            </div>
            <p className="muted" style={{ marginTop: 4, marginBottom: 12 }}>
              Paste a Wise, Remitly, or GCash message and we&apos;ll fill in the numbers and check the fees for you.
            </p>

            <div className="sample-chips">
              {SAMPLE_RECEIPTS.slice(0, 3).map((s) => (
                <button
                  key={s.label}
                  type="button"
                  className="chip-btn"
                  onClick={() => setSmsText(s.text)}
                >
                  Try {s.label}
                </button>
              ))}
            </div>

            <textarea
              className="sms-textarea"
              rows={4}
              value={smsText}
              onChange={(e) => setSmsText(e.target.value)}
              placeholder="Paste your Wise, Remitly, Taptap Send, or GCash confirmation message here…"
              data-testid="sms-textarea"
            />

            {smsLoggedNotice && <p className="notice-success">{smsLoggedNotice}</p>}

            {parsedSms && parsedSms.netPhp && (
              <div className="sms-preview" data-testid="sms-preview">
                <div className="sms-preview-row">
                  <div>
                    <strong>{parsedSms.provider}</strong>
                    <span className="muted">
                      {parsedSms.sourceAmount ? ` · Sent ${money(parsedSms.sourceAmount, parsedSms.sourceCurrency ?? 'PHP')}` : ''}
                      {parsedSms.reference ? ` · Ref ${parsedSms.reference}` : ''}
                    </span>
                  </div>
                  <strong className="mono">{php(parsedSms.netPhp)}</strong>
                </div>

                {feeWatch && feeWatch.anomalies.length > 0 ? (
                  <div className="fee-heads-up">
                    {feeWatch.anomalies.map((a, idx) => (
                      <p key={idx}>
                        <strong>Heads up:</strong> {a.detail}
                      </p>
                    ))}
                  </div>
                ) : (
                  <p className="fee-ok">✓ Fees and exchange rate look fair for this transfer.</p>
                )}

                <div style={{ marginTop: 12 }}>
                  <button type="button" className="btn-primary" onClick={handleApplySms} data-testid="apply-sms-btn">
                    Log This Transfer
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>
      )}

      {/* ==================== TAB 3: SHARE ==================== */}
      {subTab === 'proof' && (
        <div className="calm-stack" data-testid="panel-proof">
          <ShareUpdate
            notebook={notebook}
            demo={demo}
            monthTotalPhp={monthTotalPhp}
            rates={fx.rates}
            onLang={onDigestLang}
            onShared={onShared}
            onReceive={onReceive}
          />

          <section className="card">
            <p className="eyebrow">Spreadsheet</p>
            <h2>Export your records</h2>
            <div className="proof-actions">
              <button type="button" className="btn-secondary" onClick={handleExportCsv} data-testid="export-csv-btn">
                Export CSV
              </button>
            </div>
          </section>

          <section className="card">
            <p className="eyebrow">History on this phone</p>
            <h2>Recent Activity</h2>
            {activity.length === 0 ? (
              <p className="muted" style={{ marginTop: 8 }}>
                Activity will appear here as you log remittances, adjust your split, or mark bills paid.
              </p>
            ) : (
              <ul className="activity-list">
                {activity.slice(0, 12).map((a) => (
                  <li key={a.id} className="activity-row">
                    <div>
                      <strong>{a.actorName}</strong>
                      <span className="activity-role">{a.actorRole === 'sender' ? 'OFW Sender' : 'Family'}</span>
                      <p>{a.summary}</p>
                    </div>
                    <span className="muted activity-time">{formatTime(a.createdAt)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}

      {markingItem && (
        <MarkPaidModal
          item={markingItem}
          lang="en"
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
          photoElsewhere={viewingProof.photoElsewhere}
          onClose={() => setViewingProof(null)}
        />
      )}
    </main>
  )
}
