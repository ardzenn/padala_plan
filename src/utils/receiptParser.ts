/**
 * Receipt / SMS parser for Wise, Remitly, Taptap Send, GCash and Maya messages.
 * Pure TypeScript, no network. Works on pasted emails, app receipts and SMS text.
 */

export type ParsedProvider = 'Wise' | 'Remitly' | 'Taptap Send' | 'GCash' | 'Maya' | 'Western Union' | 'Bank transfer' | 'Unknown'

export interface ParsedReceipt {
  provider: ParsedProvider
  kind: 'remittance' | 'wallet'
  sourceAmount: number | null
  sourceCurrency: string | null
  /** PHP per 1 unit of source currency */
  fxRate: number | null
  fee: number | null
  feeCurrency: string | null
  netPhp: number | null
  date: string | null
  reference: string | null
  recipient: string | null
  /** Human readable list of fields that could not be found */
  missing: string[]
}

export interface SampleReceipt {
  id: string
  label: string
  text: string
}

export const SAMPLE_RECEIPTS: SampleReceipt[] = [
  {
    id: 'wise-usd',
    label: 'Wise · USD → PHP',
    text: `Wise — Transfer receipt
Transfer #1849203371
Sent on 12 Dec 2026

You sent: 800.00 USD
Wise fee: 5.46 USD
Amount converted: 794.54 USD
Exchange rate: 1 USD = 64.1200 PHP
Maria Dela Cruz received: 50,945.91 PHP
Purpose: monthly support for Mama`,
  },
  {
    id: 'remitly-aed',
    label: 'Remitly · AED → PHP',
    text: `Remitly: Your transfer R3 9921 4470 22 is complete.
Amount sent: 1,500.00 AED
Transfer fee: 0.00 AED
Exchange rate: 1 AED = 17.4500 PHP
Jose Dela Cruz got 26,175.00 PHP via GCash.
Purpose: tuition for Ate Bea
Date: 09/12/2026`,
  },
  {
    id: 'gcash-cashin',
    label: 'GCash · Cash-In SMS',
    text: `You have received PHP 12,500.00 of GCash from Western Union (via remittance partner). Your new balance is PHP 14,230.75. Ref. No. 7021884531. 12/18/26 3:42 PM Message: pang-ospital ni Tatay`,
  },
  {
    id: 'maya-receive',
    label: 'Maya · Receive SMS',
    text: `Maya: You received PHP 8,000.00 from JUAN D. via Instapay on Dec 20, 2026 10:05 AM. Ref ID: MYA-5520193847. Your Maya wallet balance is PHP 9,410.00. Note: birthday gift`,
  },
  {
    id: 'high-fee-usd',
    label: 'High-fee transfer · USD → PHP',
    text: `Western Union — Transfer confirmation
MTCN: 4821 9930 17
Date: 21 Dec 2026

Amount sent: 600.00 USD
Transfer fee: 34.90 USD
Exchange rate: 1 USD = 62.4100 PHP
Lorna Dela Cruz received: 35,267.91 PHP
Purpose: monthly support`,
  },
]

const CUR = '(USD|AED|SAR|SGD|GBP|EUR|CAD|AUD|JPY|HKD|QAR|KWD|BHD|OMR|KRW|TWD|NZD|CHF|PHP|₱|£|€|¥|₩)'
const NUM = '([0-9][0-9,]*(?:\\.[0-9]+)?)'

function toNum(s: string | undefined | null): number | null {
  if (!s) return null
  const n = Number(s.replace(/,/g, ''))
  return Number.isFinite(n) ? n : null
}

const SYMBOL_CODES: Record<string, string> = { '₱': 'PHP', '£': 'GBP', '€': 'EUR', '¥': 'JPY', '₩': 'KRW' }

function normCur(c: string | undefined | null): string | null {
  if (!c) return null
  return SYMBOL_CODES[c] ?? c.toUpperCase()
}

function detectProvider(t: string): ParsedProvider {
  if (/\bwise\b|transferwise/i.test(t)) return 'Wise'
  if (/remitly/i.test(t)) return 'Remitly'
  if (/taptap/i.test(t)) return 'Taptap Send'
  if (/gcash/i.test(t)) return 'GCash'
  if (/\bmaya\b|paymaya/i.test(t)) return 'Maya'
  if (/western\s*union/i.test(t)) return 'Western Union'
  if (/bank transfer|instapay|pesonet|bdo|bpi|metrobank|landbank/i.test(t)) return 'Bank transfer'
  return 'Unknown'
}

/** Find "amount CUR" or "CUR amount" after a label. */
function amountAfter(t: string, label: RegExp): { amount: number; currency: string | null } | null {
  const re = new RegExp(label.source + '[^0-9₱]{0,40}?(?:' + CUR + '\\s*)?' + NUM + '(?:\\s*' + CUR + ')?', label.flags.replace('g', '') + 'i')
  const m = re.exec(t)
  if (!m) return null
  const amount = toNum(m[2])
  if (amount === null) return null
  return { amount, currency: normCur(m[1] ?? m[3]) }
}

const MONTHS: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12,
}

function pad(n: number) {
  return String(n).padStart(2, '0')
}

function parseDate(t: string): string | null {
  // 12 Dec 2026 / Dec 20, 2026
  let m = /\b(\d{1,2})\s+([A-Za-z]{3,9})\.?,?\s+(\d{4})\b/.exec(t)
  if (m) {
    const mo = MONTHS[m[2].slice(0, 3).toLowerCase()]
    if (mo) return m[3] + '-' + pad(mo) + '-' + pad(Number(m[1]))
  }
  m = /\b([A-Za-z]{3,9})\.?\s+(\d{1,2}),?\s+(\d{4})\b/.exec(t)
  if (m) {
    const mo = MONTHS[m[1].slice(0, 3).toLowerCase()]
    if (mo) return m[3] + '-' + pad(mo) + '-' + pad(Number(m[2]))
  }
  // ISO 2026-12-18
  m = /\b(\d{4})-(\d{2})-(\d{2})\b/.exec(t)
  if (m) return m[1] + '-' + m[2] + '-' + m[3]
  // dd/mm/yyyy or dd/mm/yy (Philippine SMS convention)
  m = /\b(\d{1,2})\/(\d{1,2})\/(\d{2,4})\b/.exec(t)
  if (m) {
    const y = m[3].length === 2 ? '20' + m[3] : m[3]
    const a = Number(m[1])
    const b = Number(m[2])
    // dd/mm unless the second number can't be a month (e.g. 12/18/26 -> Dec 18)
    const [day, mo] = b > 12 && a <= 12 ? [b, a] : [a, b]
    if (mo < 1 || mo > 12) return null
    return y + '-' + pad(mo) + '-' + pad(day)
  }
  return null
}

function parseReference(t: string): string | null {
  const patterns = [
    /(?:ref(?:erence)?\.?\s*(?:no\.?|id|#|number)?|transfer\s*#|transaction\s*(?:id|no\.?)?|mtcn)\s*[:#-]?\s*([A-Z0-9][A-Z0-9 -]{4,30}[A-Z0-9])/i,
    /\b(R\d\s?\d{4}\s?\d{4}\s?\d{2})\b/i,
  ]
  for (const p of patterns) {
    const m = p.exec(t)
    if (m) return m[1].trim().replace(/\s+/g, ' ')
  }
  return null
}

function parseRecipient(t: string): string | null {
  const name = "([A-Z][A-Za-z.'-]+(?:[ \t]+[A-Z][A-Za-z.'-]+){0,3})"
  let m = new RegExp('(?:^|\n|[.!?]\s)' + name + '[ \t]+(?:received|got|will receive)\\b').exec(t)
  if (m && !/^(You|We|They)$/i.test(m[1])) return m[1].trim()
  m = new RegExp('received[^\\n]*?\\bfrom\\s+' + name).exec(t)
  if (m && !/^(You|We|They)$/i.test(m[1])) return m[1].trim()
  return null
}

export function parseReceipt(input: string): ParsedReceipt {
  const t = input.replace(/\u00a0/g, ' ').trim()
  const provider = detectProvider(t)
  const missing: string[] = []

  // FX rate: "1 USD = 58.27 PHP" or "rate: 58.27"
  let fxRate: number | null = null
  let rateFrom: string | null = null
  const rm = new RegExp('1\\s*' + CUR + '\\s*(?:=|≈|equals|to)\\s*(?:PHP|₱)?\\s*' + NUM, 'i').exec(t)
  if (rm) {
    fxRate = toNum(rm[2])
    rateFrom = normCur(rm[1])
  } else {
    const rm2 = new RegExp('(?:exchange|fx|conversion)\\s*rate\\s*[:\\-]?\\s*' + NUM, 'i').exec(t)
    if (rm2) fxRate = toNum(rm2[1])
  }

  // Source amount sent
  const sent = amountAfter(t, /(?:you\s+sent|amount\s+sent|total\s+sent|sent\s+amount|you\s+paid|transfer\s+amount|sending)/)

  // Fee
  const feeHit = amountAfter(t, /(?:wise\s+fee|transfer\s+fee|service\s+fee|total\s+fees?|fees?)/)

  // Net PHP received
  let netPhp: number | null = null
  const phpHits = [...t.matchAll(new RegExp('(?:PHP|₱)\\s*' + NUM + '|' + NUM + '\\s*PHP', 'gi'))]
  const receivedLine = /(?:received|got|gets|will\s+receive|recipient\s+gets|amount\s+received)[^\n]*/i.exec(t)
  if (receivedLine) {
    const m = new RegExp('(?:PHP|₱)\\s*' + NUM + '|' + NUM + '\\s*PHP', 'i').exec(receivedLine[0])
    if (m) netPhp = toNum(m[1] ?? m[2])
  }
  if (netPhp === null && phpHits.length) {
    // Skip wallet "balance" mentions
    for (const h of phpHits) {
      const before = t.slice(Math.max(0, (h.index ?? 0) - 20), h.index ?? 0)
      if (/balance/i.test(before)) continue
      netPhp = toNum(h[1] ?? h[2])
      break
    }
  }

  let sourceAmount = sent?.amount ?? null
  let sourceCurrency = sent?.currency ?? rateFrom

  const wallet = (provider === 'GCash' || provider === 'Maya') && !sent && fxRate === null

  if (wallet) {
    // Wallet SMS: pesos arrive directly, no FX leg
    sourceAmount = netPhp
    sourceCurrency = 'PHP'
  }

  if (!wallet && sourceAmount === null) {
    // Fallback: first foreign-currency amount in the text
    const fm = new RegExp('(?:(USD|AED|SAR|SGD|GBP|EUR|CAD|AUD|JPY|HKD|QAR|KWD|BHD|OMR|KRW|TWD|NZD|CHF|\\$|£|€|¥|₩)\\s*' + NUM + '|' + NUM + '\\s*(USD|AED|SAR|SGD|GBP|EUR|CAD|AUD|JPY|HKD|QAR|KWD|BHD|OMR|KRW|TWD|NZD|CHF))', 'i').exec(t)
    if (fm) {
      sourceAmount = toNum(fm[2] ?? fm[3])
      sourceCurrency = normCur(fm[1] ?? fm[4]) ?? sourceCurrency
      if (fm[1] === '$') sourceCurrency = 'USD'
      else if (fm[1] && SYMBOL_CODES[fm[1]]) sourceCurrency = SYMBOL_CODES[fm[1]]
    }
  }

  let fee = feeHit?.amount ?? null
  const feeCurrency = feeHit?.currency ?? sourceCurrency
  if (wallet) fee = fee ?? 0
  if (!wallet && fee === null && /no\s+fee|fee[-\s]free/i.test(t)) fee = 0

  if (fxRate === null && !wallet && sourceAmount && netPhp && sourceCurrency !== 'PHP') {
    const converted = sourceAmount - (fee ?? 0)
    if (converted > 0) fxRate = Math.round((netPhp / converted) * 10000) / 10000
  }
  if (wallet) fxRate = 1

  if (netPhp === null && sourceAmount !== null && fxRate !== null) {
    netPhp = Math.round((sourceAmount - (fee ?? 0)) * fxRate * 100) / 100
  }

  const date = parseDate(t)
  const reference = parseReference(t)

  if (sourceAmount === null) missing.push('amount sent')
  if (!wallet && fxRate === null) missing.push('exchange rate')
  if (netPhp === null) missing.push('pesos received')

  return {
    provider,
    kind: wallet ? 'wallet' : 'remittance',
    sourceAmount,
    sourceCurrency,
    fxRate,
    fee,
    feeCurrency,
    netPhp,
    date,
    reference,
    recipient: parseRecipient(t),
    missing,
  }
}
