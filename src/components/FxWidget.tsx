import type { Currency, RateAlert } from '../types'
import { CURRENCIES } from '../types'
import { CURRENCY_META, FEE_SCALE, OFFLINE_RATES_AS_OF, PROVIDER_COST_MODEL } from '../data/defaults'
import type { FxState } from '../hooks/useFxRates'
import { money, num, php } from '../utils/format'
import { Card, RateBadge, SectionHead, Toggle } from './ui'

export function compareProviders(amount: number, currency: Currency, midRate: number) {
  const scale = FEE_SCALE[currency] ?? 1
  return PROVIDER_COST_MODEL.map((p) => {
    const fee = (amount * p.feePct) / 100 + p.feeFixed * scale
    const rate = midRate * (1 - p.marginPct / 100)
    const net = Math.max(0, amount - fee) * rate
    return { name: p.name, note: p.note, fee, rate, net }
  })
}

export function FxWidget({
  fx,
  currency,
  onCurrency,
  amount,
  onAmount,
  alert,
  onAlert,
}: {
  fx: FxState
  currency: Currency
  onCurrency: (c: Currency) => void
  amount: number
  onAmount: (n: number) => void
  alert: RateAlert
  onAlert: (a: RateAlert) => void
}) {
  const mid = fx.rates[currency] ?? 0
  const rows = compareProviders(amount, currency, mid)
  const best = rows.reduce((a, b) => (b.net > a.net ? b : a), rows[0])
  const alertRate = fx.rates[alert.currency] ?? 0
  const reached = alertRate >= alert.threshold
  const gap = alert.threshold - alertRate

  const updated = fx.updatedAt
    ? new Date(fx.updatedAt).toLocaleString('en-PH', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
    : OFFLINE_RATES_AS_OF

  return (
    <Card className="fx" id="fx">
      <SectionHead eyebrow="Palitan" title="Exchange rate & providers" aside={<RateBadge status={fx.status} />} />

      <div className="fx-controls">
        <label className="fx-currency-pick">
          <span>From</span>
          <select
            className="currency-select"
            aria-label="Currency to convert from"
            value={currency}
            onChange={(e) => onCurrency(e.target.value as Currency)}
            data-testid="fx-currency-select"
          >
            {CURRENCIES.map((c) => (
              <option key={c} value={c} data-testid={'fx-cur-' + c}>
                {c} — {CURRENCY_META[c].name}
              </option>
            ))}
          </select>
        </label>
        <label className="amount-field">
          <span>Send</span>
          <input
            inputMode="decimal"
            value={String(amount)}
            onChange={(e) => onAmount(Math.max(0, Number(e.target.value.replace(/[^0-9.]/g, '')) || 0))}
            aria-label="Amount to send"
            data-testid="fx-amount"
          />
          <span className="mono">{currency}</span>
        </label>
      </div>

      <div className="fx-rate">
        <p className="fx-pair">
          1 {currency} = <strong className="mono" data-testid="fx-rate">₱{num(mid, 4)}</strong>
        </p>
        <p className="fx-meta">
          {fx.status === 'live' ? 'Mid-market, updated ' + updated : fx.status === 'loading' ? 'Fetching latest rate…' : 'Saved / reference rate · ' + updated}
          {' · '}
          <button className="link-btn inline" onClick={fx.refresh}>
            Refresh
          </button>
        </p>
      </div>

      <table className="compare" data-testid="provider-compare">
        <thead>
          <tr>
            <th>Provider</th>
            <th className="r">Est. fee</th>
            <th className="r">Est. rate</th>
            <th className="r">Net received</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.name} className={r.name === best.name ? 'is-best' : ''}>
              <td>
                <span className="prov-name">{r.name}</span>
                {r.name === best.name && <span className="best-tag">Best estimate</span>}
                <small>{r.note}</small>
              </td>
              <td className="r mono">{money(r.fee, currency)}</td>
              <td className="r mono">₱{num(r.rate, 3)}</td>
              <td className="r mono strong">{php(r.net)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="fineprint">Estimates use typical fees and rate margins for planning. Check the provider’s app for the exact quote.</p>

      <div className="alert-box" data-testid="rate-alert">
        <Toggle
          id="alert-toggle"
          checked={alert.enabled}
          onChange={(v) => onAlert({ ...alert, enabled: v })}
          label="Target rate alert"
        />
        <div className={'alert-rule' + (alert.enabled ? '' : ' is-disabled')}>
          <span>Alert me when 1</span>
          <select
            value={alert.currency}
            disabled={!alert.enabled}
            onChange={(e) => onAlert({ ...alert, currency: e.target.value as Currency })}
            aria-label="Alert currency"
          >
            {CURRENCIES.map((c) => (
              <option key={c} value={c}>{c} — {CURRENCY_META[c].name}</option>
            ))}
          </select>
          <span>≥ ₱</span>
          <input
            inputMode="decimal"
            disabled={!alert.enabled}
            value={String(alert.threshold)}
            onChange={(e) => onAlert({ ...alert, threshold: Number(e.target.value.replace(/[^0-9.]/g, '')) || 0 })}
            aria-label="Target rate in pesos"
          />
        </div>
        {alert.enabled && (
          <p className={'alert-status ' + (reached ? 'is-reached' : '')} data-testid="alert-status">
            {reached ? (
              <>
                Target reached — 1 {alert.currency} is <span className="mono">₱{num(alertRate, 3)}</span>. Good time to send.
              </>
            ) : (
              <>
                Waiting — 1 {alert.currency} is <span className="mono">₱{num(alertRate, 3)}</span>, <span className="mono">₱{num(gap, 3)}</span> below
                your target.
              </>
            )}
          </p>
        )}
      </div>
    </Card>
  )
}
