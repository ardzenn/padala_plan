import type { BudgetItem, Notebook } from '../types'
import type { HouseholdUpdate } from './shareLink'
import { php, uid } from './format'

/**
 * Merge rules:
 * - The sender's notebook decides which transfers, bills, amounts and split exist.
 * - Anyone can mark a bill paid or unpaid; the most recent change wins.
 * - Links can be opened twice, or out of order, without harm.
 */
export interface MergeResult {
  notebook: Notebook
  /** Plain-language list of what changes. Empty when there is nothing new. */
  changes: string[]
}

const time = (iso?: string) => (iso ? Date.parse(iso) : 0)

function mergeStatus(local: BudgetItem, incoming: BudgetItem): BudgetItem {
  if (time(incoming.statusAt) <= time(local.statusAt)) return local
  return {
    ...local,
    paid: incoming.paid,
    statusAt: incoming.statusAt,
    paymentRef: incoming.paymentRef,
    paidBy: incoming.paidBy,
    paidAt: incoming.paidAt,
    receiptImage: undefined,
    photoElsewhere: incoming.photoElsewhere,
  }
}

export function mergeUpdate(notebook: Notebook, update: HouseholdUpdate): MergeResult {
  if (notebook.householdId !== update.householdId) throw new Error('This update is for a different household.')
  const changes: string[] = []
  const incoming = new Map(update.items.map((i) => [i.id, i]))
  const local = new Map(notebook.items.map((i) => [i.id, i]))

  const fromSender = update.role === 'sender' && notebook.role === 'family'
  const isNewest = fromSender && time(update.at) > time(notebook.lastSenderAt)

  let next = notebook
  let items: BudgetItem[]
  if (isNewest) {
    items = update.items.map((theirs) => {
      const mine = local.get(theirs.id)
      if (!mine) {
        changes.push(`New: ${theirs.name} (${php(theirs.amount, true)})`)
        return theirs
      }
      if (mine.amount !== theirs.amount) {
        changes.push(`${theirs.name}: ${php(mine.amount, true)} → ${php(theirs.amount, true)}`)
      }
      const { id, bucket, name, amount, dueDay } = theirs
      return mergeStatus({ ...mine, id, bucket, name, amount, dueDay }, theirs)
    })
    for (const mine of notebook.items) if (!incoming.has(mine.id)) changes.push(`Removed: ${mine.name}`)

    const known = new Set(notebook.padalas.map((p) => p.id))
    for (const p of update.padalas) {
      if (!known.has(p.id)) changes.push(`New padala: ${php(p.phpReceived, true)} via ${p.provider}`)
    }
    const kept = new Set(update.padalas.map((p) => p.id))
    for (const p of notebook.padalas) {
      if (p.date >= update.since && !kept.has(p.id)) {
        changes.push(`Removed padala: ${php(p.phpReceived, true)} via ${p.provider}`)
      }
    }
    next = {
      ...notebook,
      familyName: update.familyName,
      currency: update.currency,
      split: update.split,
      padalas: [...update.padalas, ...notebook.padalas.filter((p) => p.date < update.since && !kept.has(p.id))].sort(
        (a, b) => b.date.localeCompare(a.date),
      ),
      lastSenderAt: update.at,
    }
  } else {
    items = notebook.items.map((mine) => {
      const theirs = incoming.get(mine.id)
      return theirs ? mergeStatus(mine, theirs) : mine
    })
  }

  for (const item of items) {
    const before = local.get(item.id)
    if (!before || before.paid === item.paid) continue
    const ref = item.paymentRef ? `, ref ${item.paymentRef}` : ''
    changes.push(
      item.paid
        ? `${item.name}: marked paid${item.paidBy ? ' by ' + item.paidBy : ''}${ref}`
        : `${item.name}: marked not paid`,
    )
  }

  next = { ...next, items }
  if (changes.length) {
    next.activity = [
      {
        id: uid('act'),
        actorName: update.by,
        actorRole: update.role,
        action: 'update_received',
        summary: `Update added: ${changes.slice(0, 3).join('; ')}${changes.length > 3 ? ` and ${changes.length - 3} more` : ''}`.slice(0, 300),
        createdAt: new Date().toISOString(),
      },
      ...(notebook.activity ?? []),
    ].slice(0, 30)
  }
  return { notebook: next, changes }
}

/** Starts a family phone's notebook from the first link the sender shares. */
export function joinFromUpdate(update: HouseholdUpdate, ownerName: string): Notebook {
  return {
    householdId: update.householdId,
    role: 'family',
    ownerName: ownerName.trim().slice(0, 60),
    familyName: update.familyName,
    currency: update.currency,
    view: 'family',
    digestLang: update.lang,
    split: update.split,
    alert: { enabled: false, currency: update.currency, threshold: 0 },
    padalas: update.padalas,
    items: update.items,
    activity: [],
    lastSenderAt: update.at,
  }
}
