import { useEffect, useMemo, useState } from 'react'
import type { Currency, Padala } from '../types'
import { CURRENCIES } from '../types'
import { parseReceipt, SAMPLE_RECEIPTS } from '../utils/receiptParser'
import { money, num, php, shortDate, todayIso, uid, round2 } from '../utils/format'
import { Card, SectionHead } from './ui'
import { SmartAnalysis } from './SmartAnalysis'
import { categorize } from '../utils/smartEngine'
import type { BudgetItem, Split } from '../types'

export function ReceiptParser({
  rates,
  onApply,
  lastApplied,
  items,
  split,
  onApplySplit,
  prefillText,
  prefillNonce,
}: {
  rates: Record<string, number>
  onApply: (p: Padala) => void
  lastApplied: string | null
  items: BudgetItem[]
  split: Split
  onApplySplit: (s: Split) => void
  prefillText?: string | null
  prefillNonce?: number
}) {
  const [text, setText] = useState('')
  const [activeSample, setActiveSample] = useState<string | null>(null)

  useEffect(() => {
    if (prefillText && prefillNonce) {
      setText(prefillText)
      setActiveSample(null)
      setSplitApplied(false)
    }
  }, [prefillText, prefillNonce])
  const parsed = useMemo(() => (text.trim() ? parseReceipt(text) : null), [text])
  const [splitApplied, setSplitApplied] = useState(false)
  const usable = !!parsed && parsed.netPhp !== null && parsed.netPhp > 0

  const apply = () => {
    if (!parsed || !usable) return
    const cur = (parsed.sourceCurrency ?? 'PHP') as Currency | 'PHP'
    const known = cur === 'PHP' || CURRENCIES.includes(cur as Currency)
    const sourceCurrency = known ? cur : 'PHP'
    const amount = parsed.sourceAmount ?? parsed.netPhp ?? 0
    const fee = parsed.fee ?? 0
    const rate = sourceCurrency === 'PHP' ? 1 : (parsed.fxRate ?? rates[sourceCurrency] ?? 1)
    onApply({
      id: uid('p'),
      date: parsed.date ?? todayIso(),
      provider: parsed.provider === 'Unknown' ? 'Receipt' : parsed.provider,
      sourceAmount: amount,
      sourceCurrency,
      fxRate: rate,
      fee,
      phpReceived: round2(parsed.netPhp ?? 0),
      reference: parsed.reference ?? undefined,
      category: categorize(text).category,
      via: 'receipt',
    })
  }

  return (
    <Card className="parser" id="parser">
      <SectionHead
        eyebrow="Walang typing"
        title="Paste a receipt or SMS"
        aside={<p className="aside-note">Wise, Remitly, Taptap Send, GCash, Maya</p>}
      />
      <p className="lede">
        Copy the confirmation from your remittance app or the cash-in SMS on the family’s phone. PadalaPlan reads the amount, rate, fee and pesos
        received, then you can add it to this month’s split in one tap.
      </p>

      <div className="samples" role="group" aria-label="Sample receipts">
        {SAMPLE_RECEIPTS.map((s) => (
          <button
            key={s.id}
            className={'sample-btn' + (activeSample === s.id ? ' is-active' : '')}
            onClick={() => {
              setText(s.text)
              setActiveSample(s.id)
              setSplitApplied(false)
            }}
            data-testid={'sample-' + s.id}
          >
            {s.label}
          </button>
        ))}
      </div>

      <div className="parser-grid">
        <div className="parser-input">
          <label htmlFor="receipt-text" className="sr-only">
            Receipt or SMS text
          </label>
          <textarea
            id="receipt-text"
            value={text}
            onChange={(e) => {
              setText(e.target.value)
              setActiveSample(null)
            }}
            placeholder="Paste an SMS or receipt here…"
            spellCheck={false}
            data-testid="receipt-text"
          />
          {text && (
            <button
              className="link-btn"
              onClick={() => {
                setText('')
                setActiveSample(null)
              }}
            >
              Clear
            </button>
          )}
        </div>

        <div className={'parsed' + (parsed ? '' : ' is-empty')} data-testid="parsed-card" aria-live="polite">
          {!parsed && (
            <div className="parsed-placeholder">
              <p>The breakdown will appear here.</p>
              <small>Try one of the samples above.</small>
            </div>
          )}
          {parsed && (
            <>
              <div className="parsed-head">
                <span className="parsed-provider">{parsed.provider === 'Unknown' ? 'Unknown provider' : parsed.provider}</span>
                <span className="badge badge-muted">{parsed.kind === 'wallet' ? 'Wallet cash-in' : 'Remittance'}</span>
              </div>
              <dl className="parsed-fields">
                <div>
                  <dt>{parsed.kind === 'wallet' ? 'Amount received' : 'Amount sent'}</dt>
                  <dd className="mono">{parsed.sourceAmount !== null ? money(parsed.sourceAmount, parsed.sourceCurrency ?? '') : '—'}</dd>
                </div>
                <div>
                  <dt>Exchange rate</dt>
                  <dd className="mono">
                    {parsed.kind === 'wallet'
                      ? 'Direct PHP'
                      : parsed.fxRate !== null
                        ? '1 ' + (parsed.sourceCurrency ?? '') + ' = ₱' + num(parsed.fxRate, 4)
                        : '—'}
                  </dd>
                </div>
                <div>
                  <dt>Transfer fee</dt>
                  <dd className="mono">{parsed.fee !== null ? money(parsed.fee, parsed.feeCurrency ?? parsed.sourceCurrency ?? '') : '—'}</dd>
                </div>
                <div>
                  <dt>Date</dt>
                  <dd className="mono">{parsed.date ? shortDate(parsed.date) + ', ' + parsed.date.slice(0, 4) : '—'}</dd>
                </div>
                <div>
                  <dt>Reference</dt>
                  <dd className="mono">{parsed.reference ?? '—'}</dd>
                </div>
                {parsed.recipient && (
                  <div>
                    <dt>{parsed.kind === 'wallet' ? 'From' : 'Recipient'}</dt>
                    <dd>{parsed.recipient}</dd>
                  </div>
                )}
              </dl>
              <div className="parsed-net">
                <span>Net pesos received</span>
                <strong className="mono" data-testid="parsed-net">
                  {parsed.netPhp !== null ? php(parsed.netPhp) : '—'}
                </strong>
              </div>
              {parsed.missing.length > 0 && <p className="form-error">Couldn’t find: {parsed.missing.join(', ')}. Edit the text or log it manually.</p>}
              <button className="btn btn-primary btn-block" disabled={!usable} onClick={apply} data-testid="apply-receipt">
                Apply to monthly split
              </button>
            </>
          )}
          {parsed && (
            <SmartAnalysis
              text={text}
              parsed={parsed}
              rates={rates}
              items={items}
              split={split}
              splitApplied={splitApplied}
              onApplySplit={(s) => {
                onApplySplit(s)
                setSplitApplied(true)
                setTimeout(() => setSplitApplied(false), 2200)
              }}
            />
          )}
          {lastApplied && (
            <p className="applied-note" data-testid="applied-note">
              {lastApplied}
            </p>
          )}
        </div>
      </div>
    </Card>
  )
}
