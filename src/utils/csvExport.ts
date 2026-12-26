/** Household CSV export (Remittances, Bills, Monthly Split). */

export interface CsvRemittance {
  date: string
  provider: string
  sourceAmount: number
  sourceCurrency: string
  fxRate: number
  fee: number
  phpReceived: number
  reference?: string | null
  note?: string | null
  via?: string | null
}

export interface CsvBill {
  bucket: string
  name: string
  amount: number
  paid: boolean
  dueDay?: number | null
  paymentRef?: string | null
  receiptImage?: string | null
  paidBy?: string | null
  paidAt?: string | null
}

export interface CsvSplit {
  bills: number
  savings: number
  allowance: number
}

export interface CsvExportInput {
  householdName: string
  currency: string
  exportedAt?: string
  remittances: CsvRemittance[]
  bills: CsvBill[]
  split: CsvSplit
}

function cell(value: unknown): string {
  if (value === null || value === undefined) return ''
  let s = String(value)
  // Guard against spreadsheet formula injection from user-entered text
  if (/^[=+\-@\t\r]/.test(s) && Number.isNaN(Number(s))) s = "'" + s
  if (/[",\r\n]/.test(s)) s = '"' + s.replace(/"/g, '""') + '"'
  return s
}

function row(values: unknown[]): string {
  return values.map(cell).join(',')
}

function num(n: number, digits = 2): string {
  return Number.isFinite(n) ? n.toFixed(digits) : ''
}

const BUCKET_LABEL: Record<string, string> = {
  bills: 'Bills',
  savings: 'Savings',
  allowance: 'Family Allowance',
}

export function buildHouseholdCsv(input: CsvExportInput): string {
  const lines: string[] = []
  lines.push(row(['PadalaPlan by ZENYX export']))
  lines.push(row(['Household', input.householdName]))
  lines.push(row(['Send currency', input.currency]))
  lines.push(row(['Exported at', input.exportedAt ?? new Date().toISOString()]))
  lines.push('')

  lines.push(row(['Remittances']))
  lines.push(
    row([
      'Date',
      'Provider',
      'Amount Sent',
      'Currency',
      'Exchange Rate (PHP per 1)',
      'Fee',
      'PHP Received',
      'Reference',
      'Note',
      'Entered Via',
    ]),
  )
  for (const r of input.remittances) {
    lines.push(
      row([
        r.date,
        r.provider,
        num(r.sourceAmount),
        r.sourceCurrency,
        num(r.fxRate, 4),
        num(r.fee),
        num(r.phpReceived),
        r.reference ?? '',
        r.note ?? '',
        r.via ?? 'manual',
      ]),
    )
  }
  lines.push(row(['Total PHP Received', '', '', '', '', '', num(input.remittances.reduce((s, r) => s + r.phpReceived, 0))]))
  lines.push('')

  lines.push(row(['Bills & Budget Items']))
  lines.push(
    row(['Group', 'Name', 'Amount (PHP)', 'Status', 'Due Day', 'Payment Ref #', 'Paid By', 'Paid At', 'Receipt Photo']),
  )
  for (const b of input.bills) {
    lines.push(
      row([
        BUCKET_LABEL[b.bucket] ?? b.bucket,
        b.name,
        num(b.amount),
        b.paid ? 'Paid' : 'Not paid',
        b.dueDay ?? '',
        b.paid ? (b.paymentRef ?? '') : '',
        b.paid ? (b.paidBy ?? '') : '',
        b.paid ? (b.paidAt ?? '') : '',
        b.receiptImage ? 'Yes' : 'No',
      ]),
    )
  }
  lines.push('')

  lines.push(row(['Monthly Split']))
  lines.push(row(['Group', 'Percent']))
  lines.push(row(['Bills', input.split.bills]))
  lines.push(row(['Savings', input.split.savings]))
  lines.push(row(['Family Allowance', input.split.allowance]))

  return '\uFEFF' + lines.join('\r\n') + '\r\n'
}

export function downloadCsv(csv: string, filename = 'padalaplan-export.csv'): void {
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.style.display = 'none'
  document.body.appendChild(a)
  a.click()
  a.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 2000)
}
