import type { BillRow, RemittanceRow } from './db.ts'

const OFFLINE_RATES: Record<string, number> = {
  USD: 58.42,
  AED: 15.91,
  SAR: 15.57,
  SGD: 43.68,
  GBP: 82.11,
  EUR: 68.74,
  CAD: 44.66,
  AUD: 41.68,
  JPY: 0.3974,
  HKD: 8.2,
  QAR: 17.65,
  KWD: 206.23,
  BHD: 170.88,
  OMR: 167.1,
  KRW: 0.0482,
  TWD: 1.94,
  NZD: 34.5,
  CHF: 74.16,
  PHP: 1,
}

const PROVIDER_MODELS: Record<string, { feePct: number; feeFixed: number }> = {
  wise: { feePct: 0.65, feeFixed: 0.8 },
  remitly: { feePct: 0.0, feeFixed: 2.99 },
  'taptap send': { feePct: 0.0, feeFixed: 0.99 },
}

const FEE_SCALE: Record<string, number> = {
  USD: 1,
  AED: 3.67,
  SAR: 3.75,
  SGD: 1.34,
  GBP: 0.78,
  EUR: 0.93,
  CAD: 1.44,
  AUD: 1.54,
  JPY: 161.69,
  HKD: 7.83,
  QAR: 3.64,
  KWD: 0.31,
  BHD: 0.38,
  OMR: 0.38,
  KRW: 1333.08,
  TWD: 33.04,
  NZD: 1.86,
  CHF: 0.87,
}

const PROVIDER_PATTERNS: Array<[string, RegExp]> = [
  ['Wise', /\bwise\b|transferwise/i],
  ['Remitly', /\bremitly\b/i],
  ['Taptap Send', /taptap\s*send/i],
  ['Western Union', /western\s*union|mtcn/i],
  ['GCash', /\bgcash\b/i],
  ['Maya', /\bmaya\b|paymaya/i],
  ['Bank transfer', /\bbdo\b|\bbpi\b|\bmetrobank\b|instapay|pesonet/i],
]

function parseNum(s: string | undefined): number | null {
  if (!s) return null
  const n = Number(s.replace(/,/g, ''))
  return Number.isFinite(n) && n >= 0 ? n : null
}

function fmtPhp(n: number): string {
  return '₱' + Math.round(n).toLocaleString('en-PH')
}

export type ServerCurrency = 'USD' | 'AED' | 'SAR' | 'SGD' | 'GBP' | 'EUR' | 'CAD' | 'AUD' | 'JPY' | 'HKD' | 'QAR' | 'KWD' | 'BHD' | 'OMR' | 'KRW' | 'TWD' | 'NZD' | 'CHF' | 'PHP'

const CUR_CODES = 'USD|AED|SAR|SGD|GBP|EUR|CAD|AUD|JPY|HKD|QAR|KWD|BHD|OMR|KRW|TWD|NZD|CHF'

export interface ServerAnalysisResult {
  mode: 'local' | 'gpt-6.3-astra'
  provider: string
  sourceAmount: number | null
  sourceCurrency: 'USD' | 'AED' | 'SAR' | 'SGD' | 'GBP' | 'EUR' | 'CAD' | 'AUD' | 'JPY' | 'HKD' | 'QAR' | 'KWD' | 'BHD' | 'OMR' | 'KRW' | 'TWD' | 'NZD' | 'CHF' | 'PHP'
  fxRate: number | null
  fee: number
  phpReceived: number | null
  reference: string | null
  category: string
  confidence: 'high' | 'medium' | 'low'
  anomalies: Array<{ kind: 'fee' | 'fx'; title: string; detail: string; pesoLost: number }>
  suggestedSplit: { bills: number; savings: number; allowance: number; note: string }
  summary: string
}

export function analyzeLocalText(
  text: string,
  rates: Record<string, number> = OFFLINE_RATES,
): ServerAnalysisResult {
  const clean = text.trim()
  let provider = 'Other'
  for (const [name, rx] of PROVIDER_PATTERNS) {
    if (rx.test(clean)) {
      provider = name
      break
    }
  }

  let sourceCurrency: 'USD' | 'AED' | 'SAR' | 'SGD' | 'GBP' | 'EUR' | 'CAD' | 'AUD' | 'JPY' | 'HKD' | 'QAR' | 'KWD' | 'BHD' | 'OMR' | 'KRW' | 'TWD' | 'NZD' | 'CHF' | 'PHP' = 'USD'
  let sourceAmount: number | null = null

  const curMatch = clean.match(new RegExp('\\b(' + CUR_CODES + ')\\s*([0-9][0-9,]*(?:\\.[0-9]{1,3})?)', 'i'))
  const curAfter = clean.match(new RegExp('([0-9][0-9,]*(?:\\.[0-9]{1,3})?)\\s*(' + CUR_CODES + ')\\b', 'i'))
  const usdSign = clean.match(/\$\s*([0-9][0-9,]*(?:\.[0-9]{1,3})?)/)
  const symbolMatch = clean.match(/(£|€|¥|₩)\s*([0-9][0-9,]*(?:\.[0-9]{1,3})?)/)
  const SYMBOL_CODES: Record<string, ServerCurrency> = { '£': 'GBP', '€': 'EUR', '¥': 'JPY', '₩': 'KRW' }

  const codeIdx = curMatch ? curMatch.index! : curAfter ? curAfter.index! : Infinity
  if (symbolMatch && symbolMatch.index! < codeIdx) {
    sourceCurrency = SYMBOL_CODES[symbolMatch[1]]
    sourceAmount = parseNum(symbolMatch[2])
  } else if (curMatch) {
    sourceCurrency = curMatch[1].toUpperCase() as ServerCurrency
    sourceAmount = parseNum(curMatch[2])
  } else if (curAfter) {
    sourceCurrency = curAfter[2].toUpperCase() as ServerCurrency
    sourceAmount = parseNum(curAfter[1])
  } else if (usdSign) {
    sourceCurrency = 'USD'
    sourceAmount = parseNum(usdSign[1])
  }

  const receivedLine = clean.match(/(?:received|receives|got|gets|will\s+receive|recipient)[^\n]*/i)?.[0] ?? ''
  const phpFrom = (t: string) =>
    t.match(/(?:PHP|₱|(?<![A-Za-z])P\s?)\s*([0-9][0-9,]*(?:\.[0-9]{1,3})?)/i) ||
    t.match(/([0-9][0-9,]*(?:\.[0-9]{1,3})?)\s*PHP\b/i)
  const phpMatch =
    (receivedLine ? phpFrom(receivedLine) : null) ||
    clean.match(/(?:PHP|₱|(?<![A-Za-z])P\s?)\s*([0-9][0-9,]*(?:\.[0-9]{1,3})?)/i) ||
    clean.match(/([0-9][0-9,]*(?:\.[0-9]{1,3})?)\s*PHP\b/i)
  let phpReceived = parseNum(phpMatch?.[1])

  const rateMatch =
    clean.match(
      new RegExp('(?:rate|fx|@)\\s*(?:of\\s*)?(?:1\\s*(?:' + CUR_CODES + ')\\s*=\\s*)?(?:PHP|₱)?\\s*([0-9]{1,3}\\.[0-9]{1,4})', 'i'),
    ) ||
    clean.match(new RegExp('1\\s*(?:' + CUR_CODES + ')\\s*=\\s*(?:PHP|₱)?\\s*([0-9]{1,3}\\.[0-9]{1,4})', 'i'))
  let fxRate = parseNum(rateMatch?.[1])

  const feeMatch = clean.match(new RegExp('fee[s]?\\s*[:=]?\\s*(?:' + CUR_CODES + '|\\$|£|€|¥|₩)?\\s*([0-9][0-9,]*(?:\\.[0-9]{1,3})?)', 'i'))
  const fee = parseNum(feeMatch?.[1]) ?? 0

  const refMatch = clean.match(/(?:ref(?:erence)?|mtcn|transfer\s*#?)\s*[:#\-]?\s*([A-Z0-9\-]{5,24})/i)
  const reference = refMatch?.[1] ?? null

  if (sourceAmount === null && phpReceived !== null) {
    sourceCurrency = 'PHP'
    sourceAmount = phpReceived
    fxRate = 1
  } else if (sourceAmount !== null && phpReceived === null) {
    const useRate = fxRate ?? rates[sourceCurrency] ?? OFFLINE_RATES[sourceCurrency] ?? 58.42
    fxRate = useRate
    phpReceived = Math.round(Math.max(0, sourceAmount - fee) * useRate * 100) / 100
  } else if (sourceAmount !== null && phpReceived !== null && fxRate === null) {
    fxRate = Math.round((phpReceived / sourceAmount) * 10000) / 10000
  }

  const lower = clean.toLowerCase()
  let category = 'Regular monthly padala'
  if (/tuition|school|enroll|uniform|baon/i.test(lower)) category = 'Tuition & school'
  else if (/hospital|clinic|medicine|gamot|emergency|urgent/i.test(lower)) category = 'Medical / emergency'
  else if (/meralco|maynilad|water|electric|internet|pldt|globe|bill/i.test(lower)) category = 'Utility bills'
  else if (/ipon|saving|uwi|house|lot/i.test(lower)) category = 'Ipon / savings'
  else if (/gcash|maya/i.test(lower) && (phpReceived ?? 0) <= 15000) category = 'Family allowance'

  const anomalies: ServerAnalysisResult['anomalies'] = []
  if (sourceCurrency !== 'PHP' && sourceAmount && sourceAmount > 0 && phpReceived) {
    const mid = rates[sourceCurrency] ?? OFFLINE_RATES[sourceCurrency] ?? 58.42
    const model = PROVIDER_MODELS[provider.toLowerCase()]
    const scale = FEE_SCALE[sourceCurrency] ?? 1
    const typicalFee = model
      ? (sourceAmount * model.feePct) / 100 + model.feeFixed * scale
      : sourceAmount * 0.015 + 1.5 * scale

    if (fee > typicalFee * 1.5 && fee - typicalFee > 0.5) {
      const pesoLost = Math.round((fee - typicalFee) * mid)
      anomalies.push({
        kind: 'fee',
        title: 'Transfer fee looks high',
        detail: `${provider} charged ${fee.toFixed(2)} ${sourceCurrency} vs typical ~${typicalFee.toFixed(2)} ${sourceCurrency} (~${fmtPhp(pesoLost)} extra).`,
        pesoLost,
      })
    }

    const effectiveRate = phpReceived / sourceAmount
    if (effectiveRate < mid * 0.965) {
      const pesoLost = Math.round((mid - effectiveRate) * sourceAmount)
      anomalies.push({
        kind: 'fx',
        title: 'FX rate below mid-market',
        detail: `Effective rate ${effectiveRate.toFixed(2)} PHP/${sourceCurrency} is below reference ${mid.toFixed(2)} (~${fmtPhp(pesoLost)} spread).`,
        pesoLost,
      })
    }
  }

  const suggestedSplit =
    category === 'Utility bills' || category === 'Tuition & school'
      ? { bills: 65, savings: 15, allowance: 20, note: 'Prioritize upcoming bills/tuition first.' }
      : category === 'Ipon / savings'
        ? { bills: 35, savings: 45, allowance: 20, note: 'Direct most of this transfer into ipon.' }
        : { bills: 50, savings: 20, allowance: 30, note: 'Balanced household split across bills, ipon, and allowance.' }

  const confidence: 'high' | 'medium' | 'low' =
    phpReceived && sourceAmount && provider !== 'Other' ? 'high' : phpReceived ? 'medium' : 'low'

  const summary = phpReceived
    ? `Parsed ${provider} transfer (${fmtPhp(phpReceived)}) categorized as ${category}.`
    : 'Could not find a clear peso amount — verify numbers before saving.'

  return {
    mode: 'local',
    provider,
    sourceAmount,
    sourceCurrency,
    fxRate,
    fee,
    phpReceived,
    reference,
    category,
    confidence,
    anomalies,
    suggestedSplit,
    summary,
  }
}

export async function analyzeWithOptionalOpenAI(
  text: string,
  rates: Record<string, number>,
  openaiApiKey: string | null,
): Promise<ServerAnalysisResult> {
  const local = analyzeLocalText(text, rates)
  if (!openaiApiKey) return local

  try {
    const res = await fetch('https://api.openai.com/v1/responses', {
      method: 'POST',
      headers: {
        Authorization: 'Bearer ' + openaiApiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'gpt-6.3-astra',
        input: [
          {
            role: 'system',
            content:
              'You analyze OFW remittance SMS/receipts for Filipino families. Return ONLY a concise 1-sentence plain-language summary covering amount, provider, category, and any fee/FX warning.',
          },
          { role: 'user', content: text.slice(0, 1200) },
        ],
      }),
      signal: AbortSignal.timeout(8000),
    })

    if (!res.ok) return local
    const data = (await res.json()) as { output_text?: string }
    const summary = data.output_text?.trim()
    if (!summary) return local
    return { ...local, mode: 'gpt-6.3-astra', summary }
  } catch {
    return local
  }
}

export function buildServerDigest(
  familyName: string,
  remittances: RemittanceRow[],
  bills: BillRow[],
  lang: 'en' | 'tl',
): { headline: string; body: string; shareText: string; totalPhp: number; paidBills: number; unpaidBills: number } {
  const totalPhp = remittances.reduce((s, r) => s + r.php_received, 0)
  const billItems = bills.filter((b) => b.bucket === 'bills')
  const paidBills = billItems.filter((b) => b.paid === 1).length
  const unpaidBills = billItems.filter((b) => b.paid === 0).length
  const unpaidAmount = billItems.filter((b) => b.paid === 0).reduce((s, b) => s + b.amount, 0)

  if (lang === 'tl') {
    const headline = `PadalaPlan update para sa ${familyName}`
    const body = `Kabuuang padala: ${fmtPhp(totalPhp)} (${remittances.length} transfer). Bayad na ang ${paidBills} sa ${billItems.length} bayarin; ${unpaidBills} pa ang nakabinbin (${fmtPhp(unpaidAmount)}).`
    return { headline, body, shareText: `${headline}\n${body}`, totalPhp, paidBills, unpaidBills }
  }

  const headline = `PadalaPlan weekly update for ${familyName}`
  const body = `Total padala logged: ${fmtPhp(totalPhp)} across ${remittances.length} transfer(s). ${paidBills} of ${billItems.length} bills paid; ${unpaidBills} remaining (${fmtPhp(unpaidAmount)}).`
  return { headline, body, shareText: `${headline}\n${body}`, totalPhp, paidBills, unpaidBills }
}
