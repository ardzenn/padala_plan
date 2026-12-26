export type Currency =
  | 'USD'
  | 'AED'
  | 'SAR'
  | 'SGD'
  | 'GBP'
  | 'EUR'
  | 'CAD'
  | 'AUD'
  | 'JPY'
  | 'HKD'
  | 'QAR'
  | 'KWD'
  | 'BHD'
  | 'OMR'
  | 'KRW'
  | 'TWD'
  | 'NZD'
  | 'CHF'
export const CURRENCIES: Currency[] = ['USD', 'AED', 'SAR', 'SGD', 'GBP', 'EUR', 'CAD', 'AUD', 'JPY', 'HKD', 'QAR', 'KWD', 'BHD', 'OMR', 'KRW', 'TWD', 'NZD', 'CHF']

export type BucketId = 'bills' | 'savings' | 'allowance'
export const BUCKETS: { id: BucketId; label: string; taglish: string; hint: string }[] = [
  { id: 'bills', label: 'Bills', taglish: 'Mga Bayarin', hint: 'Electricity, water, internet, tuition' },
  { id: 'savings', label: 'Savings', taglish: 'Ipon', hint: 'Emergency fund, homecoming, goals' },
  { id: 'allowance', label: 'Family Allowance', taglish: 'Allowance', hint: 'Daily household and school allowance' },
]

export type ViewMode = 'sender' | 'family' | 'help'
export type SenderSubTab = 'overview' | 'rates' | 'proof'

export interface Padala {
  id: string
  /** ISO date, yyyy-mm-dd */
  date: string
  provider: string
  sourceAmount: number
  sourceCurrency: Currency | 'PHP'
  /** PHP per 1 unit of source currency (1 for PHP) */
  fxRate: number
  /** Transfer fee in source currency */
  fee: number
  /** Net pesos that reached the family */
  phpReceived: number
  reference?: string
  note?: string
  via?: 'manual' | 'receipt'
  category?: string
}

export interface BudgetItem {
  id: string
  bucket: BucketId
  name: string
  amount: number
  paid: boolean
  /** Day of month the bill is due (bills only) */
  dueDay?: number
  paymentRef?: string
  receiptImage?: string
  paidBy?: string
  paidAt?: string
  /** When paid/unpaid last changed. The newest change wins when two phones are merged. */
  statusAt?: string
  /** A receipt photo exists, but on the phone of the person who marked this paid. */
  photoElsewhere?: boolean
}

export interface ActivityEntry {
  id: string
  actorName: string
  actorRole: 'sender' | 'family'
  action: string
  summary: string
  createdAt: string
}

export type Split = Record<BucketId, number>

export interface RateAlert {
  enabled: boolean
  currency: Currency
  threshold: number
}

export interface AppState {
  view: ViewMode
  currency: Currency
  padalas: Padala[]
  split: Split
  items: BudgetItem[]
  alert: RateAlert
  familyName: string
  digestLang: 'en' | 'tl'
  activity?: ActivityEntry[]
}

export type Role = 'sender' | 'family'

/** One household notebook, stored only on this device. */
export interface Notebook extends AppState {
  /** Shared by every phone that follows the same household. */
  householdId: string
  ownerName: string
  role: Role
  /** Family phones only: time of the newest sender update applied here. */
  lastSenderAt?: string
  lastBackupAt?: string
  /** Last edit made on this phone, and last time an update was sent from it. */
  changedAt?: string
  lastSharedAt?: string
}
