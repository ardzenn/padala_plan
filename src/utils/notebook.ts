import type { ActivityEntry, BucketId, BudgetItem, Currency, Notebook, Padala, Role, Split } from '../types'
import { CURRENCIES } from '../types'

/**
 * Everything that enters the app from outside (a shared link, a backup file, or
 * browser storage) goes through these readers, so malformed data never reaches the UI.
 */
type Raw = Record<string, unknown>

const MAX_AMOUNT = 1_000_000_000
const MAX_ROWS = 5_000

function isObject(v: unknown): v is Raw {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

export function readText(v: unknown, max: number): string | undefined {
  if (typeof v !== 'string') return undefined
  const s = v.trim().slice(0, max)
  return s || undefined
}

function readAmount(v: unknown): number | null {
  return typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= MAX_AMOUNT ? v : null
}

/** Reads a timestamp. Future times are pulled back to now so a wrong phone clock cannot win forever. */
export function readTime(v: unknown, now = Date.now()): string | undefined {
  if (typeof v !== 'string') return undefined
  const t = Date.parse(v)
  if (!Number.isFinite(t)) return undefined
  return new Date(Math.min(t, now)).toISOString()
}

export function readCurrency(v: unknown): Currency | null {
  return CURRENCIES.find((c) => c === v) ?? null
}

export function readRole(v: unknown): Role | null {
  return v === 'sender' || v === 'family' ? v : null
}

function readList<T>(v: unknown, read: (x: unknown) => T | null): T[] {
  if (!Array.isArray(v)) return []
  return v.slice(0, MAX_ROWS).map(read).filter((x): x is T => x !== null)
}

function uniqueById<T extends { id: string }>(rows: T[]): T[] {
  return [...new Map(rows.map((r) => [r.id, r])).values()]
}

function readPadala(v: unknown): Padala | null {
  if (!isObject(v)) return null
  const id = readText(v.id, 60)
  const date = typeof v.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v.date) ? v.date : null
  const sourceCurrency = v.sourceCurrency === 'PHP' ? 'PHP' : readCurrency(v.sourceCurrency)
  const sourceAmount = readAmount(v.sourceAmount)
  const phpReceived = readAmount(v.phpReceived)
  if (!id || !date || !sourceCurrency || sourceAmount === null || phpReceived === null) return null
  return {
    id,
    date,
    provider: readText(v.provider, 60) ?? 'Transfer',
    sourceAmount,
    sourceCurrency,
    fxRate: readAmount(v.fxRate) ?? 0,
    fee: readAmount(v.fee) ?? 0,
    phpReceived,
    reference: readText(v.reference, 80),
    note: readText(v.note, 200),
    via: v.via === 'receipt' ? 'receipt' : 'manual',
    category: readText(v.category, 60),
  }
}

const BUCKET_IDS: BucketId[] = ['bills', 'savings', 'allowance']

function readItem(v: unknown): BudgetItem | null {
  if (!isObject(v)) return null
  const id = readText(v.id, 60)
  const name = readText(v.name, 80)
  const bucket = BUCKET_IDS.find((b) => b === v.bucket)
  const amount = readAmount(v.amount)
  if (!id || !name || !bucket || amount === null) return null
  const paid = v.paid === true
  const due = v.dueDay
  const image =
    typeof v.receiptImage === 'string' && /^data:image\/(jpeg|png|webp|gif);base64,/.test(v.receiptImage)
      ? v.receiptImage
      : undefined
  return {
    id,
    bucket,
    name,
    amount,
    paid,
    dueDay: typeof due === 'number' && Number.isInteger(due) && due >= 1 && due <= 31 ? due : undefined,
    statusAt: readTime(v.statusAt),
    paymentRef: paid ? readText(v.paymentRef, 80) : undefined,
    receiptImage: paid ? image : undefined,
    paidBy: paid ? readText(v.paidBy, 60) : undefined,
    paidAt: paid ? readTime(v.paidAt) : undefined,
    photoElsewhere: paid && !image && v.photoElsewhere === true ? true : undefined,
  }
}

function readActivity(v: unknown): ActivityEntry | null {
  if (!isObject(v)) return null
  const id = readText(v.id, 60)
  const summary = readText(v.summary, 300)
  const createdAt = readTime(v.createdAt)
  if (!id || !summary || !createdAt) return null
  return {
    id,
    summary,
    createdAt,
    actorName: readText(v.actorName, 60) ?? 'Family',
    actorRole: readRole(v.actorRole) ?? 'family',
    action: readText(v.action, 40) ?? 'note',
  }
}

export function readSplit(v: unknown): Split {
  const fallback: Split = { bills: 50, savings: 20, allowance: 30 }
  if (!isObject(v)) return fallback
  const parts = BUCKET_IDS.map((b) => readAmount(v[b]))
  if (parts.some((n) => n === null)) return fallback
  const [bills, savings, allowance] = parts as number[]
  return Math.round(bills + savings + allowance) === 100 ? { bills, savings, allowance } : fallback
}

export const readPadalas = (v: unknown) => uniqueById(readList(v, readPadala))
export const readItems = (v: unknown) => uniqueById(readList(v, readItem))

export function readHouseholdId(v: unknown): string | null {
  return typeof v === 'string' && /^[a-z0-9]{4,40}$/.test(v) ? v : null
}

export function newHouseholdId(): string {
  return [...crypto.getRandomValues(new Uint8Array(12))].map((b) => b.toString(16).padStart(2, '0')).join('')
}

/** Returns null when the data is not a usable notebook. */
export function readNotebook(v: unknown): Notebook | null {
  if (!isObject(v)) return null
  const householdId = readHouseholdId(v.householdId)
  const role = readRole(v.role)
  if (!householdId || !role) return null
  const currency = readCurrency(v.currency) ?? 'USD'
  const alert = isObject(v.alert) ? v.alert : {}
  return {
    householdId,
    role,
    ownerName: readText(v.ownerName, 60) ?? (role === 'sender' ? 'OFW Sender' : 'Family'),
    view: v.view === 'help' ? 'help' : role === 'family' || v.view === 'family' ? 'family' : 'sender',
    familyName: readText(v.familyName, 60) ?? 'My Family',
    currency,
    digestLang: v.digestLang === 'tl' ? 'tl' : 'en',
    split: readSplit(v.split),
    alert: {
      enabled: alert.enabled === true,
      currency: readCurrency(alert.currency) ?? currency,
      threshold: readAmount(alert.threshold) ?? 0,
    },
    padalas: readPadalas(v.padalas),
    items: readItems(v.items),
    activity: readList(v.activity, readActivity).slice(0, 30),
    lastSenderAt: readTime(v.lastSenderAt),
    lastBackupAt: readTime(v.lastBackupAt),
    changedAt: readTime(v.changedAt),
    lastSharedAt: readTime(v.lastSharedAt),
  }
}

export function createNotebook(input: { ownerName: string; familyName: string; currency: Currency }): Notebook {
  return {
    householdId: newHouseholdId(),
    role: 'sender',
    ownerName: input.ownerName.trim().slice(0, 60),
    familyName: input.familyName.trim().slice(0, 60),
    currency: input.currency,
    view: 'sender',
    digestLang: 'en',
    split: { bills: 50, savings: 20, allowance: 30 },
    alert: { enabled: false, currency: input.currency, threshold: 0 },
    padalas: [],
    items: [],
    activity: [],
  }
}

/* ---------------- Backup files ---------------- */

export function buildBackup(notebook: Notebook, now = new Date()): string {
  return JSON.stringify({ app: 'padalaplan', version: 1, exportedAt: now.toISOString(), notebook })
}

export function readBackup(text: string): Notebook {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    throw new Error('That file is not a PadalaPlan backup.')
  }
  const notebook = isObject(raw) && raw.app === 'padalaplan' ? readNotebook(raw.notebook) : null
  if (!notebook) throw new Error('That file is not a PadalaPlan backup.')
  return notebook
}
