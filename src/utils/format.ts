const phpFmt = new Intl.NumberFormat('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const phpWhole = new Intl.NumberFormat('en-PH', { maximumFractionDigits: 0 })
const numFmt = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

export const SYMBOLS: Record<string, string> = { PHP: '₱', USD: '$', AED: 'AED ', SAR: 'SAR ', SGD: 'S$', GBP: '£', EUR: '€', CAD: 'C$', AUD: 'A$', JPY: '¥', HKD: 'HK$', QAR: 'QAR ', KWD: 'KWD ', BHD: 'BHD ', OMR: 'OMR ', KRW: '₩', TWD: 'NT$', NZD: 'NZ$', CHF: 'CHF ' }

export function php(n: number, whole = false): string {
  const v = Number.isFinite(n) ? n : 0
  return (v < 0 ? '−₱' : '₱') + (whole ? phpWhole : phpFmt).format(Math.abs(v))
}

export function money(n: number, currency: string): string {
  const v = Number.isFinite(n) ? n : 0
  return (v < 0 ? '−' : '') + (SYMBOLS[currency] ?? currency + ' ') + numFmt.format(Math.abs(v))
}

/** Decimal places for a PHP-per-unit rate: small-value currencies (JPY, KRW) need more precision. */
export function rateDigits(rate: number): number {
  const r = Math.abs(rate)
  if (r > 0 && r < 0.1) return 4
  if (r < 1) return 4
  return 2
}

export function num(n: number, digits = 2): string {
  return new Intl.NumberFormat('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(
    Number.isFinite(n) ? n : 0,
  )
}

export function shortDate(iso: string): string {
  const d = new Date(iso + (iso.length === 10 ? 'T00:00:00' : ''))
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleDateString('en-PH', { month: 'short', day: 'numeric' })
}

export function monthLabel(d = new Date()): string {
  return d.toLocaleDateString('en-PH', { month: 'long', year: 'numeric' })
}

export function monthKey(d = new Date()): string {
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0')
}

export function todayIso(): string {
  const d = new Date()
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0')
}

export function uid(prefix = 'id'): string {
  return prefix + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7)
}

export function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n))
}

export function round2(n: number): number {
  return Math.round(n * 100) / 100
}
