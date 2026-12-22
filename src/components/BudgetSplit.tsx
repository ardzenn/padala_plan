import { useState } from 'react'
import type { BudgetItem, BucketId, Split } from '../types'
import { BUCKETS } from '../types'
import { clamp, php, round2, uid } from '../utils/format'
import { Card, Progress, SectionHead } from './ui'

/** Change one bucket's share and rescale the other two so the total stays 100. */
export function rebalance(split: Split, id: BucketId, next: number): Split {
  const v = clamp(Math.round(next), 0, 100)
  const others = BUCKETS.map((b) => b.id).filter((b) => b !== id)
  const rest = 100 - v
  const otherSum = others.reduce((s, b) => s + split[b], 0)
  const out: Split = { ...split, [id]: v }
  if (otherSum <= 0) {
    out[others[0]] = Math.round(rest / 2)
    out[others[1]] = rest - out[others[0]]
  } else {
    out[others[0]] = Math.round((split[others[0]] / otherSum) * rest)
    out[others[1]] = rest - out[others[0]]
  }
  return out
}

export function budgetFor(totalPhp: number, split: Split, id: BucketId) {
  return round2((totalPhp * split[id]) / 100)
}

const TONE: Record<BucketId, 'terra' | 'emerald' | 'ink'> = { bills: 'terra', savings: 'emerald', allowance: 'ink' }

export function BudgetSplit({
  totalPhp,
  split,
  items,
  onSplit,
  onItems,
}: {
  totalPhp: number
  split: Split
  items: BudgetItem[]
  onSplit: (s: Split) => void
  onItems: (items: BudgetItem[]) => void
}) {
  const planned = items.reduce((s, i) => s + i.amount, 0)
  const paid = items.filter((i) => i.paid).reduce((s, i) => s + i.amount, 0)

  const update = (id: string, patch: Partial<BudgetItem>) => onItems(items.map((i) => (i.id === id ? { ...i, ...patch } : i)))
  const remove = (id: string) => onItems(items.filter((i) => i.id !== id))
  const add = (bucket: BucketId, name: string, amount: number) =>
    onItems([...items, { id: uid('i'), bucket, name, amount, paid: false }])

  return (
    <Card className="budget" id="budget">
      <SectionHead
        eyebrow="Hati ng padala"
        title="Budget split"
        aside={
          <p className="aside-note">
            <span className="mono">{php(paid, true)}</span> paid of <span className="mono">{php(planned, true)}</span> planned
          </p>
        }
      />

      <div className="split-bar" aria-hidden="true">
        {BUCKETS.map((b) => (
          <div key={b.id} className={'split-seg seg-' + b.id} style={{ width: split[b.id] + '%' }}>
            {split[b.id] >= 12 && <span>{split[b.id]}%</span>}
          </div>
        ))}
      </div>

      <div className="bucket-grid">
        {BUCKETS.map((b) => (
          <BucketColumn
            key={b.id}
            id={b.id}
            label={b.label}
            hint={b.hint}
            pct={split[b.id]}
            budget={budgetFor(totalPhp, split, b.id)}
            totalPhp={totalPhp}
            items={items.filter((i) => i.bucket === b.id)}
            onPct={(v) => onSplit(rebalance(split, b.id, v))}
            onPeso={(pesos) => totalPhp > 0 && onSplit(rebalance(split, b.id, (pesos / totalPhp) * 100))}
            onUpdate={update}
            onRemove={remove}
            onAdd={add}
          />
        ))}
      </div>
    </Card>
  )
}

function BucketColumn({
  id,
  label,
  hint,
  pct,
  budget,
  totalPhp,
  items,
  onPct,
  onPeso,
  onUpdate,
  onRemove,
  onAdd,
}: {
  id: BucketId
  label: string
  hint: string
  pct: number
  budget: number
  totalPhp: number
  items: BudgetItem[]
  onPct: (v: number) => void
  onPeso: (v: number) => void
  onUpdate: (id: string, patch: Partial<BudgetItem>) => void
  onRemove: (id: string) => void
  onAdd: (bucket: BucketId, name: string, amount: number) => void
}) {
  const [adding, setAdding] = useState(false)
  const [name, setName] = useState('')
  const [amt, setAmt] = useState('')
  const [pesoDraft, setPesoDraft] = useState<string | null>(null)
  const planned = items.reduce((s, i) => s + i.amount, 0)
  const done = items.filter((i) => i.paid).reduce((s, i) => s + i.amount, 0)
  const left = budget - planned
  const progress = planned > 0 ? (done / planned) * 100 : 0

  return (
    <div className={'bucket bucket-' + id} data-testid={'bucket-' + id}>
      <div className="bucket-head">
        <h3>{label}</h3>
        <span className="bucket-pct mono">{pct}%</span>
      </div>
      <p className="bucket-hint">{hint}</p>
      <p className="bucket-amount mono" data-testid={'bucket-amount-' + id}>
        {php(budget)}
      </p>

      <div className="bucket-controls">
        <input
          type="range"
          min={0}
          max={100}
          step={1}
          value={pct}
          onChange={(e) => onPct(Number(e.target.value))}
          aria-label={label + ' share percent'}
          className={'range range-' + id}
          style={{ ['--fill' as string]: pct + '%' }}
        />
        <label className="peso-edit">
          <span>₱</span>
          <input
            inputMode="decimal"
            aria-label={label + ' share in pesos'}
            value={pesoDraft ?? String(Math.round(budget))}
            onChange={(e) => setPesoDraft(e.target.value)}
            onBlur={() => {
              if (pesoDraft !== null && totalPhp > 0) onPeso(Number(pesoDraft) || 0)
              setPesoDraft(null)
            }}
            onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
          />
        </label>
      </div>

      <ul className="item-list">
        {items.map((it) => (
          <li key={it.id} className={'item' + (it.paid ? ' is-paid' : '')}>
            <button
              className="check"
              role="checkbox"
              aria-checked={it.paid}
              aria-label={(it.paid ? 'Mark unpaid: ' : id === 'bills' ? 'Mark bill paid: ' : 'Mark done: ') + it.name}
              onClick={() => onUpdate(it.id, { paid: !it.paid })}
            >
              {it.paid && (
                <svg viewBox="0 0 16 16" aria-hidden="true">
                  <path d="M3.5 8.5l3 3 6-6.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              )}
            </button>
            <textarea
              className="item-name"
              rows={1}
              value={it.name}
              aria-label="Item name"
              ref={(el) => {
                if (el) {
                  el.style.height = 'auto'
                  el.style.height = el.scrollHeight + 'px'
                }
              }}
              onChange={(e) => onUpdate(it.id, { name: e.target.value })}
              onKeyDown={(e) => {
                if (e.key === 'Enter') e.preventDefault()
              }}
            />
            {it.dueDay && (
              <span className={'due-day' + (!it.paid && it.dueDay < new Date().getDate() ? ' is-late' : '')}>due {it.dueDay}</span>
            )}
            <label className="item-amt">
              <span>₱</span>
              <input
                inputMode="decimal"
                value={String(it.amount)}
                aria-label={it.name + ' amount'}
                onChange={(e) => onUpdate(it.id, { amount: Math.max(0, Number(e.target.value.replace(/[^0-9.]/g, '')) || 0) })}
              />
            </label>
            <button className="icon-btn" aria-label={'Remove ' + it.name} onClick={() => onRemove(it.id)}>
              ×
            </button>
          </li>
        ))}
      </ul>

      {adding ? (
        <form
          className="add-item"
          onSubmit={(e) => {
            e.preventDefault()
            if (!name.trim()) return
            onAdd(id, name.trim(), Math.max(0, Number(amt) || 0))
            setName('')
            setAmt('')
            setAdding(false)
          }}
        >
          <input placeholder="Item name" value={name} onChange={(e) => setName(e.target.value)} aria-label="New item name" autoFocus />
          <input placeholder="₱ amount" inputMode="decimal" value={amt} onChange={(e) => setAmt(e.target.value)} aria-label="New item amount" />
          <button className="btn btn-small" type="submit">
            Add
          </button>
        </form>
      ) : (
        <button className="link-btn" onClick={() => setAdding(true)}>
          + Add item
        </button>
      )}

      <div className="bucket-foot">
        <div className="bucket-foot-row">
          <span>{id === 'savings' ? 'Set aside' : 'Paid'}</span>
          <span className="mono">
            {php(done, true)} / {php(planned, true)}
          </span>
        </div>
        <Progress value={progress} tone={TONE[id]} />
        <p className={'bucket-left' + (left < 0 ? ' is-over' : '')}>
          {left < 0 ? (
            <>
              Planned items exceed this share by <span className="mono">{php(-left, true)}</span>
            </>
          ) : (
            <>
              <span className="mono">{php(left, true)}</span> of this share not yet assigned
            </>
          )}
        </p>
      </div>
    </div>
  )
}
