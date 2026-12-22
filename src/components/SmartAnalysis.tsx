import type { BudgetItem, Padala, Split } from '../types'
import type { ParsedReceipt } from '../utils/receiptParser'
import { CATEGORY_TL, categorize, suggestAllocation, watchTransfer } from '../utils/smartEngine'
import { php } from '../utils/format'

export function SmartAnalysis({
  text,
  parsed,
  rates,
  items,
  split,
  onApplySplit,
  splitApplied,
}: {
  text: string
  parsed: ParsedReceipt
  rates: Record<string, number>
  items: BudgetItem[]
  split: Split
  onApplySplit: (s: Split) => void
  splitApplied: boolean
}) {
  const cat = categorize(text)
  const net = parsed.netPhp ?? 0
  const watch = watchTransfer(
    {
      provider: parsed.provider,
      sourceAmount: parsed.sourceAmount ?? 0,
      sourceCurrency: (parsed.sourceCurrency ?? 'PHP') as Padala['sourceCurrency'],
      fxRate: parsed.fxRate ?? 0,
      fee: parsed.fee ?? 0,
      phpReceived: net,
    },
    rates,
  )
  const suggestion = suggestAllocation(net, 'padala', items)
  const warns = watch.anomalies

  return (
    <div className="smart" data-testid="smart-analysis">
      <div className="smart-head">
        <span className="smart-title">Padala analyzer</span>
        <span className="engine-tag" title="Runs on this device with a local rules engine. Works offline.">
          Local smart engine · offline
        </span>
      </div>

      <div className="smart-row">
        <span className="smart-label">Category</span>
        <span className="cat-chip" data-testid="smart-category">
          {cat.category} <small>· {CATEGORY_TL[cat.category]}</small>
        </span>
      </div>
      <p className="smart-reason">{cat.reason}</p>

      <div className={'watch ' + (warns.length ? 'has-warn' : 'is-ok')} data-testid="anomaly-watch">
        <div className="watch-head">
          <span className="smart-label">Fee &amp; FX watch</span>
          <span className={'badge ' + (warns.length ? 'badge-offline' : 'badge-live')} data-testid="watch-status">
            {warns.length ? warns.length + ' alert' + (warns.length === 1 ? '' : 's') : 'Looks normal'}
          </span>
        </div>
        {warns.length === 0 && (
          <p className="watch-ok">
            {parsed.kind === 'wallet'
              ? 'Wallet cash-in in pesos — no exchange rate or transfer fee to check.'
              : 'Fee and exchange rate are within the usual range for ' + parsed.provider + '.'}
          </p>
        )}
        {warns.map((a) => (
          <div className="watch-alert" key={a.kind} data-testid={'anomaly-' + a.kind}>
            <strong>{a.title}</strong>
            <p>{a.detail}</p>
          </div>
        ))}
        {watch.totalLost > 0 && (
          <p className="watch-lost" data-testid="anomaly-lost">
            Estimated total lost vs. typical fee and mid-market rate: <span className="mono">{php(watch.totalLost)}</span>
          </p>
        )}
      </div>

      <div className="suggest" data-testid="smart-suggestion">
        <div className="watch-head">
          <span className="smart-label">Suggested split for this {php(net, true)}</span>
          <span className="aside-note">
            Current: {split.bills}/{split.savings}/{split.allowance}
          </span>
        </div>
        <ul className="suggest-list">
          {suggestion.lines.map((l) => (
            <li key={l.bucket} className={'suggest-line sl-' + l.bucket}>
              <div className="suggest-top">
                <span>{l.label}</span>
                <span className="mono">
                  {php(l.pesos, true)} <small>· {l.pct}%</small>
                </span>
              </div>
              <p>{l.reason}</p>
            </li>
          ))}
        </ul>
        <button
          className="btn btn-block"
          onClick={() => onApplySplit(suggestion.split)}
          data-testid="apply-suggested-split"
          disabled={net <= 0}
        >
          {splitApplied ? 'Suggested split applied ✓' : 'Apply suggested split'}
        </button>
      </div>
    </div>
  )
}
