/**
 * PadalaPlan local smart engine.
 *
 * Deterministic, rule-based analysis that runs entirely in the browser:
 *  - categorizes each padala / wallet SMS,
 *  - suggests a peso split from unpaid bills and their due dates,
 *  - watches transfer fees and FX rates for anomalies,
 *  - writes the weekly digest in English or Tagalog.
 *
 * No network calls and no API keys. An optional local model proxy can be
 * layered on later (see README "Optional local AI proxy").
 */
import type { BudgetItem, BucketId, Padala, Split } from '../types'
import { FEE_SCALE, PROVIDER_COST_MODEL } from '../data/defaults'
import { num, php } from './format'

export type PadalaCategory = 'Regular Monthly Support' | 'Tuition / School' | 'Emergency / Medical' | 'Extra Gift'

export const CATEGORY_TL: Record<PadalaCategory, string> = {
  'Regular Monthly Support': 'Buwanang Sustento',
  'Tuition / School': 'Tuition / Paaralan',
  'Emergency / Medical': 'Emergency / Gamot',
  'Extra Gift': 'Dagdag na Regalo',
}

const CATEGORY_RULES: { category: PadalaCategory; re: RegExp }[] = [
  { category: 'Emergency / Medical', re: /emergenc|hospital|ospital|medic|gamot|clinic|doctor|doktor|surgery|operasyon|confine|maintenance med/i },
  { category: 'Tuition / School', re: /tuition|school|paaralan|enrol|matricula|semester|colegio|unibersidad|university|books|libro|project fee/i },
  { category: 'Extra Gift', re: /gift|regalo|birthday|kaarawan|pamasko|christmas|pasko|pasalubong|bonus|graduation|anniversary|treat/i },
  { category: 'Regular Monthly Support', re: /monthly|buwanang|sustento|allowance|support|baon|groceries|pang-?araw/i },
]

export function categorize(text: string, p?: Pick<Padala, 'note'>): { category: PadalaCategory; reason: string } {
  const hay = (text + ' ' + (p?.note ?? '')).trim()
  for (const rule of CATEGORY_RULES) {
    const m = rule.re.exec(hay)
    if (m) return { category: rule.category, reason: 'Matched the word “' + m[0].toLowerCase() + '” in the message.' }
  }
  return { category: 'Regular Monthly Support', reason: 'No special purpose mentioned, so it counts as regular monthly support.' }
}

/* ---------------- Fee & FX watch ---------------- */

export interface Anomaly {
  level: 'ok' | 'warn'
  kind: 'fee' | 'fx' | 'duplicate'
  title: string
  detail: string
  /** Pesos lost compared with the typical / mid-market outcome */
  pesoLost: number
}

export interface WatchResult {
  anomalies: Anomaly[]
  effectiveRate: number | null
  midRate: number | null
  typicalFee: number | null
  totalLost: number
}

export function typicalFee(provider: string, amount: number, currency: string): number {
  const model = PROVIDER_COST_MODEL.find((m) => m.name.toLowerCase() === provider.toLowerCase())
  const scale = FEE_SCALE[currency] ?? 1
  if (!model) {
    // Generic remittance counter / bank: assume about 1.5% + a small flat fee is typical.
    return amount * 0.015 + 1.5 * scale
  }
  return (amount * model.feePct) / 100 + model.feeFixed * scale
}

export function watchTransfer(
  p: Pick<Padala, 'provider' | 'sourceAmount' | 'sourceCurrency' | 'fxRate' | 'fee' | 'phpReceived'>,
  midRates: Record<string, number>,
  others: Padala[] = [],
): WatchResult {
  const anomalies: Anomaly[] = []
  const cur = p.sourceCurrency
  const mid = cur === 'PHP' ? null : (midRates[cur] ?? null)
  const effectiveRate = cur !== 'PHP' && p.sourceAmount > 0 ? p.phpReceived / p.sourceAmount : null
  let typical: number | null = null
  let totalLost = 0

  if (cur !== 'PHP') {
    typical = typicalFee(p.provider, p.sourceAmount, cur)
    const rateForFee = mid ?? p.fxRate ?? 1
    if (p.fee > typical * 1.5 && p.fee - typical > 0.5) {
      const lost = (p.fee - typical) * rateForFee
      totalLost += lost
      anomalies.push({
        level: 'warn',
        kind: 'fee',
        title: 'Transfer fee looks high',
        detail:
          p.provider +
          ' charged ' +
          num(p.fee) +
          ' ' +
          cur +
          ', but a typical fee for this amount is about ' +
          num(typical) +
          ' ' +
          cur +
          '. That is roughly ' +
          php(lost) +
          ' extra.',
        pesoLost: lost,
      })
    }
  }

  if (mid && p.fxRate) {
    const worsePct = ((mid - p.fxRate) / mid) * 100
    if (worsePct > 1.5) {
      const converted = Math.max(0, p.sourceAmount - p.fee)
      const lost = converted * (mid - p.fxRate)
      totalLost += lost
      anomalies.push({
        level: 'warn',
        kind: 'fx',
        title: 'Exchange rate is below mid-market',
        detail:
          'Rate used: ₱' +
          num(p.fxRate, 3) +
          ' per ' +
          cur +
          ' vs. mid-market ₱' +
          num(mid, 3) +
          ' — ' +
          num(worsePct, 1) +
          '% worse. The family received about ' +
          php(lost) +
          ' less than at mid-market.',
        pesoLost: lost,
      })
    }
  }

  const dup = others.find(
    (o) => o.phpReceived === p.phpReceived && o.provider === p.provider && Math.abs(Date.parse(o.date) - Date.now()) < 1000 * 60 * 60 * 24 * 3,
  )
  if (dup) {
    anomalies.push({
      level: 'warn',
      kind: 'duplicate',
      title: 'Possible duplicate',
      detail: 'A ' + p.provider + ' transfer of ' + php(p.phpReceived) + ' was already logged in the last few days.',
      pesoLost: 0,
    })
  }

  return { anomalies, effectiveRate, midRate: mid, typicalFee: typical, totalLost }
}

/* ---------------- Smart allocation ---------------- */

export interface AllocationLine {
  bucket: BucketId
  label: string
  pesos: number
  pct: number
  reason: string
}

export interface Suggestion {
  lines: AllocationLine[]
  split: Split
  basis: 'padala' | 'month'
  basisAmount: number
  unpaidBills: { name: string; amount: number; dueDay?: number; covered: boolean }[]
}

function dueDistance(dueDay: number | undefined, today: Date): number {
  if (!dueDay) return 99
  const d = today.getDate()
  return dueDay >= d ? dueDay - d : dueDay + 31 - d
}

export function suggestAllocation(
  basisAmount: number,
  basis: 'padala' | 'month',
  items: BudgetItem[],
  today = new Date(),
): Suggestion {
  const amount = Math.max(0, basisAmount)
  const unpaid = items
    .filter((i) => i.bucket === 'bills' && !i.paid)
    .sort((a, b) => dueDistance(a.dueDay, today) - dueDistance(b.dueDay, today))

  const remainingBillNeed = unpaid.reduce((s, i) => s + i.amount, 0)

  const billsPesos = Math.min(amount, remainingBillNeed)
  let rest = amount - billsPesos

  const iponTarget = items.filter((i) => i.bucket === 'savings' && !i.paid).reduce((s, i) => s + i.amount, 0)
  // Keep at least 40% of what's left after bills for ipon, and fully fund the ipon goal if it fits.
  const savingsFinal = Math.min(rest, Math.max(iponTarget, rest * 0.4))
  rest -= savingsFinal
  const allowancePesos = rest

  const round = (n: number) => Math.round(n)
  const pesos: Record<BucketId, number> = { bills: round(billsPesos), savings: round(savingsFinal), allowance: round(allowancePesos) }
  const drift = round(amount) - (pesos.bills + pesos.savings + pesos.allowance)
  pesos.allowance += drift

  const pctOf = (n: number) => (amount > 0 ? (n / amount) * 100 : 0)
  let pb = Math.round(pctOf(pesos.bills))
  let ps = Math.round(pctOf(pesos.savings))
  let pa = 100 - pb - ps
  if (pa < 0) {
    ps += pa
    pa = 0
  }
  if (amount === 0) {
    pb = 50
    ps = 20
    pa = 30
  }
  const split: Split = { bills: pb, savings: ps, allowance: pa }

  let coveredSoFar = 0
  const unpaidBills = unpaid.map((i) => {
    coveredSoFar += i.amount
    return { name: i.name, amount: i.amount, dueDay: i.dueDay, covered: coveredSoFar <= billsPesos + 0.5 }
  })

  const soonest = unpaid[0]
  const lines: AllocationLine[] = [
    {
      bucket: 'bills',
      label: 'Bills',
      pesos: pesos.bills,
      pct: split.bills,
      reason: unpaid.length
        ? 'Covers ' +
          unpaidBills.filter((b) => b.covered).length +
          ' of ' +
          unpaid.length +
          ' unpaid bill' +
          (unpaid.length === 1 ? '' : 's') +
          ' (' +
          php(remainingBillNeed, true) +
          ')' +
          (soonest?.dueDay ? ', starting with ' + soonest.name + ' due on the ' + ordinal(soonest.dueDay) : '') +
          '.'
        : 'All bills are paid, so nothing is reserved for bills.',
    },
    {
      bucket: 'savings',
      label: 'Savings / Ipon',
      pesos: pesos.savings,
      pct: split.savings,
      reason: iponTarget > 0 ? 'Puts money toward the ipon goal of ' + php(iponTarget, true) + ' after bills.' : 'No ipon goal set; keeps a small cushion.',
    },
    {
      bucket: 'allowance',
      label: 'Family Allowance',
      pesos: pesos.allowance,
      pct: split.allowance,
      reason: 'Whatever remains goes to the family’s day-to-day allowance.',
    },
  ]

  return { lines, split, basis, basisAmount: amount, unpaidBills }
}

export function ordinal(n: number): string {
  const s = ['th', 'st', 'nd', 'rd']
  const v = n % 100
  return n + (s[(v - 20) % 10] ?? s[v] ?? s[0])
}

/* ---------------- Weekly digest ---------------- */

export type DigestLang = 'en' | 'tl'

export interface DigestInput {
  padalas: Padala[]
  items: BudgetItem[]
  split: Split
  monthTotalPhp: number
  midRates: Record<string, number>
  familyName: string
  now?: Date
  /** True when signed into a synced household; false/undefined for local demo mode. */
  synced?: boolean
}

function isoDay(d: Date) {
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0')
}

export function buildDigest(input: DigestInput, lang: DigestLang): string {
  const now = input.now ?? new Date()
  const start = new Date(now)
  start.setDate(now.getDate() - 6)
  const from = isoDay(start)
  const to = isoDay(now)
  const week = input.padalas.filter((p) => p.date >= from && p.date <= to)
  const weekTotal = week.reduce((s, p) => s + p.phpReceived, 0)

  const bills = input.items.filter((i) => i.bucket === 'bills')
  const paidBills = bills.filter((i) => i.paid)
  const unpaidBills = bills.filter((i) => !i.paid).sort((a, b) => dueDistance(a.dueDay, now) - dueDistance(b.dueDay, now))
  const unpaidTotal = unpaidBills.reduce((s, i) => s + i.amount, 0)

  const ipon = input.items.filter((i) => i.bucket === 'savings')
  const iponGoal = ipon.reduce((s, i) => s + i.amount, 0)
  const iponSaved = ipon.filter((i) => i.paid).reduce((s, i) => s + i.amount, 0)
  const iponBudget = (input.monthTotalPhp * input.split.savings) / 100

  const alerts: string[] = []
  for (const p of input.padalas.filter((x) => x.date.startsWith(to.slice(0, 7)))) {
    const w = watchTransfer(p, input.midRates)
    for (const a of w.anomalies) {
      if (a.kind === 'duplicate') continue
      alerts.push(
        lang === 'en'
          ? p.provider + ' (' + p.date.slice(5).replace('-', '/') + '): ' + (a.kind === 'fee' ? 'high fee' : 'weak exchange rate') + ', about ' + php(a.pesoLost) + ' lost.'
          : p.provider + ' (' + p.date.slice(5).replace('-', '/') + '): ' + (a.kind === 'fee' ? 'mataas na fee' : 'mababang palitan') + ', mga ' + php(a.pesoLost) + ' ang nawala.',
      )
    }
  }

  const range =
    start.toLocaleDateString(lang === 'en' ? 'en-PH' : 'fil-PH', { month: 'short', day: 'numeric' }) +
    ' – ' +
    now.toLocaleDateString(lang === 'en' ? 'en-PH' : 'fil-PH', { month: 'short', day: 'numeric' })

  const lines: string[] = []
  if (lang === 'en') {
    lines.push('PadalaPlan weekly digest · ' + range)
    lines.push('')
    lines.push(
      week.length
        ? 'Padala this week: ' + php(weekTotal) + ' from ' + week.length + ' transfer' + (week.length === 1 ? '' : 's') + ' (' + [...new Set(week.map((p) => p.provider))].join(', ') + ').'
        : 'No padala was logged in the last 7 days.',
    )
    lines.push('Padala this month so far: ' + php(input.monthTotalPhp) + '.')
    lines.push('')
    lines.push('Bills: ' + paidBills.length + ' of ' + bills.length + ' paid.')
    if (unpaidBills.length) {
      lines.push(
        'Still due: ' +
          unpaidBills.map((b) => b.name + ' ' + php(b.amount, true) + (b.dueDay ? ' (due ' + ordinal(b.dueDay) + ')' : '')).join(', ') +
          ' — ' +
          php(unpaidTotal, true) +
          ' total.',
      )
    } else {
      lines.push('All bills are paid. Salamat!')
    }
    lines.push('')
    lines.push(
      'Ipon: ' +
        php(iponSaved, true) +
        ' set aside of the ' +
        php(iponGoal, true) +
        ' goal. This month’s ipon share is ' +
        php(iponBudget, true) +
        ' (' +
        input.split.savings +
        '%).',
    )
    lines.push('')
    lines.push(alerts.length ? 'Fee / FX watch:' : 'Fee / FX watch: no unusual fees or rates this month.')
    alerts.forEach((a) => lines.push('• ' + a))
    lines.push('')
    lines.push(
      input.synced
        ? '— Synced with your PadalaPlan household · Verified by ZENYX'
        : '— Kept privately on this device (local demo)',
    )
  } else {
    lines.push('PadalaPlan lingguhang buod · ' + range)
    lines.push('')
    lines.push(
      week.length
        ? 'Padala ngayong linggo: ' + php(weekTotal) + ' mula sa ' + week.length + ' padala (' + [...new Set(week.map((p) => p.provider))].join(', ') + ').'
        : 'Walang naitalang padala sa nakaraang 7 araw.',
    )
    lines.push('Padala ngayong buwan: ' + php(input.monthTotalPhp) + '.')
    lines.push('')
    lines.push('Mga bayarin: ' + paidBills.length + ' sa ' + bills.length + ' ang bayad na.')
    if (unpaidBills.length) {
      lines.push(
        'Hindi pa bayad: ' +
          unpaidBills.map((b) => b.name + ' ' + php(b.amount, true) + (b.dueDay ? ' (due tuwing ika-' + b.dueDay + ')' : '')).join(', ') +
          ' — ' +
          php(unpaidTotal, true) +
          ' lahat.',
      )
    } else {
      lines.push('Bayad na ang lahat ng bayarin. Salamat!')
    }
    lines.push('')
    lines.push(
      'Ipon: ' +
        php(iponSaved, true) +
        ' ang naitabi sa ' +
        php(iponGoal, true) +
        ' na target. Ang hati para sa ipon ngayong buwan ay ' +
        php(iponBudget, true) +
        ' (' +
        input.split.savings +
        '%).',
    )
    lines.push('')
    lines.push(alerts.length ? 'Babala sa fee / palitan:' : 'Babala sa fee / palitan: walang kakaibang fee o palitan ngayong buwan.')
    alerts.forEach((a) => lines.push('• ' + a))
    lines.push('')
    lines.push(
      input.synced
        ? '— Naka-sync sa inyong PadalaPlan household · Verified ng ZENYX'
        : '— Naka-save lang sa device na ito (local demo)',
    )
  }
  return lines.join('\n')
}

/** Label placed before a verify link inside the copied Messenger / Viber text. */
export function verifyLinkLabel(lang: DigestLang, synced: boolean): string {
  if (!synced) return 'Local Preview Link (device-only until hosted):'
  return lang === 'tl' ? 'I-verify ang buong ulat at mga resibo:' : 'Verify numbers & receipts:'
}

/** Builds the full shareable digest text, appending the verify link with an honest label. */
export function appendVerifyLink(digest: string, url: string | null, lang: DigestLang, synced: boolean): string {
  if (!url) return digest
  return digest + '\n\n' + verifyLinkLabel(lang, synced) + ' ' + url
}
