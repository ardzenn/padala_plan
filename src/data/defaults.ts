import type { Currency, Notebook } from '../types'

export const CURRENCY_META: Record<Currency, { name: string }> = {
  USD: { name: 'US Dollar' },
  AED: { name: 'UAE Dirham' },
  SAR: { name: 'Saudi Riyal' },
  SGD: { name: 'Singapore Dollar' },
  GBP: { name: 'British Pound' },
  EUR: { name: 'Euro' },
  CAD: { name: 'Canadian Dollar' },
  AUD: { name: 'Australian Dollar' },
  JPY: { name: 'Japanese Yen' },
  HKD: { name: 'Hong Kong Dollar' },
  QAR: { name: 'Qatari Riyal' },
  KWD: { name: 'Kuwaiti Dinar' },
  BHD: { name: 'Bahraini Dinar' },
  OMR: { name: 'Omani Rial' },
  KRW: { name: 'South Korean Won' },
  TWD: { name: 'New Taiwan Dollar' },
  NZD: { name: 'New Zealand Dollar' },
  CHF: { name: 'Swiss Franc' },
}

/** PHP per 1 unit of currency. Used when the live FX feed is unavailable. */
export const OFFLINE_RATES: Record<string, number> = {
  USD: 58.2,
  AED: 15.85,
  SAR: 15.52,
  SGD: 43.4,
  GBP: 74.1,
  EUR: 63.2,
  CAD: 41.6,
  AUD: 37.8,
  JPY: 0.38,
  HKD: 7.46,
  QAR: 15.98,
  KWD: 189.4,
  BHD: 154.3,
  OMR: 151.2,
  KRW: 0.041,
  TWD: 1.81,
  NZD: 34.2,
  CHF: 66.4,
  PHP: 1,
}

export const OFFLINE_RATES_AS_OF = '22 Dec 2026'

/** Multiplier for typical fixed provider fees, relative to a USD send. */
export const FEE_SCALE: Record<string, number> = {
  USD: 1,
  AED: 3.67,
  SAR: 3.75,
  SGD: 1.34,
  GBP: 0.79,
  EUR: 0.92,
  CAD: 1.4,
  AUD: 1.54,
  JPY: 153,
  HKD: 7.8,
  QAR: 3.64,
  KWD: 0.31,
  BHD: 0.38,
  OMR: 0.38,
  KRW: 1420,
  TWD: 32.2,
  NZD: 1.7,
  CHF: 0.88,
  PHP: 58.2,
}

export const PROVIDERS = [
  'Wise',
  'Remitly',
  'Taptap Send',
  'GCash',
  'Maya',
  'Western Union',
  'Bank transfer',
] as const

export const PROVIDER_COST_MODEL: {
  name: string
  note: string
  feePct: number
  feeFixed: number
  marginPct: number
}[] = [
  { name: 'Wise', note: 'Transparent fee + mid-market rate', feePct: 0.68, feeFixed: 0.4, marginPct: 0.4 },
  { name: 'Remitly', note: 'Promo rates on first transfers', feePct: 0, feeFixed: 0, marginPct: 1.1 },
  { name: 'Taptap Send', note: 'Low fee, wallet payout', feePct: 0, feeFixed: 0.99, marginPct: 0.8 },
]

/** Made-up records for the interactive demo. Never saved. */
export const DEMO_NOTEBOOK: Notebook = {
  householdId: 'demo',
  role: 'sender',
  ownerName: 'Demo Sender',
  view: 'sender',
  currency: 'USD',
  familyName: 'Dela Cruz Family',
  digestLang: 'en',
  split: { bills: 50, savings: 20, allowance: 30 },
  alert: { enabled: false, currency: 'USD', threshold: 58.5 },
  padalas: [
    {
      id: 'p-demo-1',
      date: '2026-12-12',
      provider: 'Wise',
      sourceAmount: 800,
      sourceCurrency: 'USD',
      fxRate: 58.12,
      fee: 5.46,
      phpReceived: 46180,
      reference: '1849203371',
      note: 'Monthly support',
      via: 'receipt',
      category: 'Regular Monthly Support',
    },
  ],
  items: [
    { id: 'b-meralco', bucket: 'bills', name: 'Meralco Electricity', amount: 4200, paid: true, dueDay: 18, paymentRef: 'GCash Ref #884129' },
    { id: 'b-water', bucket: 'bills', name: 'Water Utility (Maynilad)', amount: 980, paid: true, dueDay: 12, paymentRef: 'Maya #552910' },
    { id: 'b-fiber', bucket: 'bills', name: 'Home Fiber Internet', amount: 1699, paid: false, dueDay: 24 },
    { id: 'b-tuition', bucket: 'bills', name: 'Tuition installment', amount: 8500, paid: false, dueDay: 28 },
    { id: 's-ipon', bucket: 'savings', name: 'Emergency ipon', amount: 6000, paid: false },
    { id: 'a-allowance', bucket: 'allowance', name: 'Family allowance', amount: 9000, paid: false },
  ],
  activity: [],
}
