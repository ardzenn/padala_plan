import { useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import type { Currency, Padala } from '../types'
import { CURRENCIES } from '../types'
import { CURRENCY_META, PROVIDERS } from '../data/defaults'
import { typicalFee } from '../utils/smartEngine'
import { money, monthKey, monthLabel, num, php, shortDate, todayIso, uid, round2 } from '../utils/format'
import { Card, SectionHead } from './ui'

export function InflowSummary({
  padalas,
  currency,
  rates,
  onAdd,
  onRemove,
}: {
  padalas: Padala[]
  currency: Currency
  rates: Record<string, number>
  onAdd: (p: Padala) => void
  onRemove: (id: string) => void
}) {
  const [open, setOpen] = useState(false)
  const mk = monthKey()
  const monthPadalas = useMemo(
    () => padalas.filter((p) => p.date.startsWith(mk)).sort((a, b) => b.date.localeCompare(a.date)),
    [padalas, mk],
  )
  const list = monthPadalas.length ? monthPadalas : [...padalas].sort((a, b) => b.date.localeCompare(a.date))
  const showingAll = monthPadalas.length === 0

  const totalPhp = list.reduce((s, p) => s + p.phpReceived, 0)
  const rate = rates[currency] ?? 1
  const totalSender = totalPhp / rate
  const feesPhp = list.reduce((s, p) => {
    const feeCur = p.sourceCurrency
    return s + p.fee * (rates[feeCur] ?? 1)
  }, 0)
  const spreadPhp = list.reduce((s, p) => {
    if (p.sourceCurrency === 'PHP' || !p.fxRate) return s
    const mid = rates[p.sourceCurrency] ?? p.fxRate
    const converted = p.sourceAmount - p.fee
    return s + Math.max(0, converted * (mid - p.fxRate))
  }, 0)

  // breakdown by original send currency
  const byCur = new Map<string, number>()
  for (const p of list) byCur.set(p.sourceCurrency, (byCur.get(p.sourceCurrency) ?? 0) + p.sourceAmount)

  return (
    <Card className="inflow" id="inflow">
      <SectionHead
        eyebrow={showingAll ? 'All logged padala' : monthLabel()}
        title="Padala received"
        aside={
          <button className="btn btn-primary" onClick={() => setOpen((v) => !v)} aria-expanded={open} data-testid="log-padala-toggle">
            {open ? 'Close form' : '+ Log new padala'}
          </button>
        }
      />

      <div className="inflow-grid">
        <div className="inflow-main">
          <p className="big-figure" data-testid="inflow-php">
            {php(totalPhp)}
          </p>
          <p className="figure-sub">
            ≈ <span className="mono">{money(totalSender, currency)}</span> at today’s {currency} rate of{' '}
            <span className="mono">₱{num(rate, 3)}</span>
          </p>
          <div className="cur-chips">
            {[...byCur.entries()].map(([c, v]) => (
              <span className="chip" key={c}>
                {money(v, c)} sent
              </span>
            ))}
            <span className="chip">
              {list.length} transfer{list.length === 1 ? '' : 's'}
            </span>
          </div>
        </div>
        <dl className="fee-breakdown">
          <div>
            <dt>Transfer fees</dt>
            <dd className="mono">{php(feesPhp)}</dd>
          </div>
          <div>
            <dt>Est. rate margin vs. mid-market</dt>
            <dd className="mono">{php(spreadPhp)}</dd>
          </div>
          <div className="fee-total">
            <dt>Total cost of sending</dt>
            <dd className="mono">{php(feesPhp + spreadPhp)}</dd>
          </div>
        </dl>
      </div>

      {open && <PadalaForm currency={currency} rates={rates} onAdd={(p) => { onAdd(p); setOpen(false) }} />}

      <ul className="padala-list" aria-label="Logged padala">
        {list.map((p) => (
          <li key={p.id} className="padala-row">
            <span className="padala-date mono">{shortDate(p.date)}</span>
            <span className="padala-provider">
              {p.provider}
              {p.via === 'receipt' && <em className="from-receipt">from receipt</em>}
            </span>
            <span className="padala-src mono">
              {money(p.sourceAmount, p.sourceCurrency)}
              {p.sourceCurrency !== 'PHP' && p.fxRate ? <small> @ ₱{num(p.fxRate, 3)}</small> : null}
            </span>
            <span className="padala-php mono">{php(p.phpReceived)}</span>
            <button className="icon-btn" aria-label={'Remove padala from ' + p.provider} onClick={() => onRemove(p.id)} title="Remove">
              ×
            </button>
          </li>
        ))}
        {list.length === 0 && <li className="empty">No padala logged yet. Add one above or paste a receipt below.</li>}
      </ul>
    </Card>
  )
}

function PadalaForm({
  currency,
  rates,
  onAdd,
}: {
  currency: Currency
  rates: Record<string, number>
  onAdd: (p: Padala) => void
}) {
  const [date, setDate] = useState(todayIso())
  const [provider, setProvider] = useState('Wise')
  const [cur, setCur] = useState<Currency | 'PHP'>(currency)
  const [amount, setAmount] = useState('500')
  const [fee, setFee] = useState(() => typicalFee('Wise', 500, currency).toFixed(2))
  const [fx, setFx] = useState(() => (rates[currency] ?? 58).toFixed(3))
  const [phpOverride, setPhpOverride] = useState('')
  const [error, setError] = useState('')

  const amt = Number(amount) || 0
  const f = Number(fee) || 0
  const r = cur === 'PHP' ? 1 : Number(fx) || 0
  const computed = round2(Math.max(0, amt - f) * r)
  const finalPhp = phpOverride ? Number(phpOverride) || 0 : computed

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (amt <= 0) return setError('Enter the amount you sent.')
    if (r <= 0) return setError('Enter the exchange rate.')
    if (finalPhp <= 0) return setError('Pesos received must be more than zero.')
    onAdd({
      id: uid('p'),
      date,
      provider,
      sourceAmount: amt,
      sourceCurrency: cur,
      fxRate: r,
      fee: f,
      phpReceived: round2(finalPhp),
      via: 'manual',
    })
  }

  return (
    <form className="padala-form" onSubmit={submit} data-testid="padala-form">
      <div className="field">
        <label htmlFor="pf-date">Date</label>
        <input id="pf-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
      </div>
      <div className="field">
        <label htmlFor="pf-provider">Provider</label>
        <select id="pf-provider" value={provider} onChange={(e) => setProvider(e.target.value)}>
          {PROVIDERS.map((p) => (
            <option key={p}>{p}</option>
          ))}
        </select>
      </div>
      <div className="field">
        <label htmlFor="pf-amount">Amount sent</label>
        <div className="input-group">
          <input id="pf-amount" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
          <select
            aria-label="Currency sent"
            value={cur}
            onChange={(e) => {
              const c = e.target.value as Currency | 'PHP'
              setCur(c)
              setFx(c === 'PHP' ? '1' : (rates[c] ?? 1).toFixed(3))
            }}
          >
            {[...CURRENCIES, 'PHP' as const].map((c) => (
              <option key={c} value={c}>{c === 'PHP' ? 'PHP — Philippine Peso' : c + ' — ' + CURRENCY_META[c].name}</option>
            ))}
          </select>
        </div>
      </div>
      <div className="field">
        <label htmlFor="pf-fee">Fee ({cur})</label>
        <input id="pf-fee" inputMode="decimal" value={fee} onChange={(e) => setFee(e.target.value)} />
      </div>
      <div className="field">
        <label htmlFor="pf-fx">Rate (₱ per 1 {cur})</label>
        <input id="pf-fx" inputMode="decimal" value={cur === 'PHP' ? '1' : fx} disabled={cur === 'PHP'} onChange={(e) => setFx(e.target.value)} />
      </div>
      <div className="field">
        <label htmlFor="pf-php">Pesos received</label>
        <input
          id="pf-php"
          inputMode="decimal"
          placeholder={computed.toFixed(2)}
          value={phpOverride}
          onChange={(e) => setPhpOverride(e.target.value)}
        />
      </div>
      <div className="form-foot">
        <p className="form-hint">
          Computed: <span className="mono">({num(amt)} − {num(f)}) × {num(r, 3)} = {php(computed)}</span>
        </p>
        {error && <p className="form-error">{error}</p>}
        <button className="btn btn-primary" type="submit" data-testid="padala-submit">
          Save padala
        </button>
      </div>
    </form>
  )
}
