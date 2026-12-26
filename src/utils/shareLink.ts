import type { BudgetItem, Currency, Notebook, Padala, Role, Split } from '../types'
import { readCurrency, readHouseholdId, readItems, readPadalas, readRole, readSplit, readText, readTime } from './notebook'

/**
 * An update travels inside the link itself, after the "#". Browsers never send that
 * part to a web server, so the site host does not receive household records.
 * Anyone who has the full link can read it.
 */
export const UPDATE_PREFIX = '#u='
/** Keeps links well under the message limits of common chat apps. */
export const MAX_LINK_CHARS = 4_000
const MAX_INPUT_CHARS = 200_000
const MAX_JSON_BYTES = 1_000_000

export interface HouseholdUpdate {
  householdId: string
  role: Role
  by: string
  at: string
  familyName: string
  currency: Currency
  lang: 'en' | 'tl'
  split: Split
  /** Transfers on or after this date are complete; older ones were left out. */
  since: string
  padalas: Padala[]
  items: BudgetItem[]
  demo: boolean
}

function toBase64Url(bytes: Uint8Array): string {
  let bin = ''
  for (const b of bytes) bin += String.fromCharCode(b)
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function fromBase64Url(text: string): Uint8Array<ArrayBuffer> {
  const bin = atob(text.replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(bin, (c) => c.charCodeAt(0))
}

async function readAll(stream: ReadableStream<Uint8Array>, limit: number): Promise<Uint8Array<ArrayBuffer>> {
  const reader = stream.getReader()
  const chunks: Uint8Array[] = []
  let size = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.length
    if (size > limit) {
      await reader.cancel()
      throw new Error('too large')
    }
    chunks.push(value)
  }
  const out = new Uint8Array(size)
  let pos = 0
  for (const c of chunks) {
    out.set(c, pos)
    pos += c.length
  }
  return out
}

/** First character marks the format: "z" compressed, "p" plain (for browsers without compression). */
async function encode(value: unknown): Promise<string> {
  const bytes = new TextEncoder().encode(JSON.stringify(value))
  if (typeof CompressionStream === 'undefined') return 'p' + toBase64Url(bytes)
  const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate'))
  return 'z' + toBase64Url(await readAll(stream, MAX_JSON_BYTES))
}

async function decode(code: string): Promise<unknown> {
  let bytes = fromBase64Url(code.slice(1))
  if (code[0] === 'z') {
    if (typeof DecompressionStream === 'undefined') {
      throw new Error('This browser is too old to open the link. Update it, or open the link in Chrome or Safari.')
    }
    bytes = await readAll(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate')), MAX_JSON_BYTES)
  }
  return JSON.parse(new TextDecoder().decode(bytes))
}

function monthStart(now: Date, monthsBack: number): string {
  const d = new Date(now.getFullYear(), now.getMonth() - monthsBack, 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`
}

/** Receipt photos are far too large for a link, so only the fact that one exists is sent. */
function itemForLink(item: BudgetItem): BudgetItem {
  const { receiptImage, ...rest } = item
  return receiptImage ? { ...rest, photoElsewhere: true } : rest
}

export async function buildUpdateLink(
  notebook: Notebook,
  baseUrl: string,
  options: { demo?: boolean; now?: Date } = {},
): Promise<string> {
  const now = options.now ?? new Date()
  let since = monthStart(now, 1)
  for (;;) {
    const padalas = notebook.padalas.filter((p) => p.date >= since)
    const code = await encode({
      v: 1,
      householdId: notebook.householdId,
      role: notebook.role,
      by: notebook.ownerName,
      at: now.toISOString(),
      familyName: notebook.familyName,
      currency: notebook.currency,
      lang: notebook.digestLang,
      split: notebook.split,
      since,
      padalas,
      items: notebook.items.map(itemForLink),
      demo: options.demo || undefined,
    })
    const link = baseUrl.replace(/\/+$/, '') + '/' + UPDATE_PREFIX + code
    if (link.length <= MAX_LINK_CHARS) return link

    // Too long: drop the earliest day, but never the latest one.
    const dates = [...new Set(padalas.map((p) => p.date))].sort()
    if (dates.length <= 1) return link
    since = dates[1]
  }
}

/** Finds the update code in a hash, a link, or a whole pasted chat message. */
export function findUpdateCode(text: string): string | null {
  return text.match(/#u=([zp][A-Za-z0-9_-]+)/)?.[1] ?? null
}

export async function readUpdate(code: string): Promise<HouseholdUpdate> {
  const broken = 'This link is incomplete or damaged. Ask your family to send it again.'
  if (code.length > MAX_INPUT_CHARS) throw new Error(broken)
  let raw: unknown
  try {
    raw = await decode(code)
  } catch (err) {
    if (err instanceof Error && err.message.startsWith('This browser')) throw err
    throw new Error(broken, { cause: err })
  }
  if (typeof raw !== 'object' || raw === null) throw new Error(broken)
  const r = raw as Record<string, unknown>
  if (r.v !== 1) throw new Error('This link was made by a newer PadalaPlan. Refresh the app and try again.')
  const householdId = readHouseholdId(r.householdId)
  const role = readRole(r.role)
  const at = readTime(r.at)
  if (!householdId || !role || !at) throw new Error(broken)
  return {
    householdId,
    role,
    at,
    by: readText(r.by, 60) ?? 'Family',
    familyName: readText(r.familyName, 60) ?? 'Family',
    currency: readCurrency(r.currency) ?? 'USD',
    lang: r.lang === 'tl' ? 'tl' : 'en',
    split: readSplit(r.split),
    since: typeof r.since === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(r.since) ? r.since : '9999-12-31',
    padalas: readPadalas(r.padalas),
    items: readItems(r.items).map((i) => ({ ...i, receiptImage: undefined })),
    demo: r.demo === true,
  }
}
