import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Notebook } from '../src/types.ts'
import { buildBackup, createNotebook, readBackup, readNotebook } from '../src/utils/notebook.ts'
import { MAX_LINK_CHARS, buildUpdateLink, findUpdateCode, readUpdate } from '../src/utils/shareLink.ts'
import { joinFromUpdate, mergeUpdate } from '../src/utils/mergeUpdate.ts'

const BASE = 'https://example.test'
const T = (min: number) => new Date(Date.UTC(2026, 11, 20, 8, min))

function senderBook(): Notebook {
  return {
    ...createNotebook({ ownerName: 'Ana', familyName: 'Santos ñ ₱', currency: 'SGD' }),
    padalas: [
      { id: 'p1', date: '2026-12-15', provider: 'Wise', sourceAmount: 500, sourceCurrency: 'SGD', fxRate: 43, fee: 5, phpReceived: 21285 },
      { id: 'p0', date: '2026-08-01', provider: 'Wise', sourceAmount: 100, sourceCurrency: 'SGD', fxRate: 43, fee: 5, phpReceived: 4085 },
    ],
    items: [
      { id: 'b1', bucket: 'bills', name: 'Meralco', amount: 4200, paid: false, dueDay: 18 },
      { id: 'b2', bucket: 'bills', name: 'Water', amount: 900, paid: false },
    ],
  }
}

async function send(book: Notebook, now = T(0)) {
  const link = await buildUpdateLink(book, BASE, { now })
  return readUpdate(findUpdateCode('Kumusta! ' + link + ' salamat')!)
}

const pay = (book: Notebook, id: string, at: Date, extra = {}): Notebook => ({
  ...book,
  items: book.items.map((i) =>
    i.id === id ? { ...i, paid: true, statusAt: at.toISOString(), paidAt: at.toISOString(), paidBy: book.ownerName, ...extra } : i,
  ),
})

test('a link carries the update in the hash and survives being pasted in a message', async () => {
  const link = await buildUpdateLink(senderBook(), BASE, { now: T(0) })
  assert.equal(new URL(link).pathname + new URL(link).search, '/')
  const u = await send(senderBook())
  assert.equal(u.familyName, 'Santos ñ ₱')
  assert.deepEqual(u.padalas.map((p) => p.id), ['p1'], 'only this month and last month are sent')
  assert.equal(u.items.length, 2)
})

test('round trip: family joins, pays a bill, sender receives it', async () => {
  const sender = senderBook()
  let family = joinFromUpdate(await send(sender), 'Nanay')
  assert.equal(family.role, 'family')
  family = pay(family, 'b1', T(5), { paymentRef: 'GCash 123', receiptImage: 'data:image/jpeg;base64,AAAA' })
  const { notebook, changes } = mergeUpdate(sender, await send(family, T(6)))
  const bill = notebook.items.find((i) => i.id === 'b1')!
  assert.equal(bill.paid, true)
  assert.equal(bill.paidBy, 'Nanay')
  assert.equal(bill.paymentRef, 'GCash 123')
  assert.equal(bill.receiptImage, undefined)
  assert.equal(bill.photoElsewhere, true)
  assert.equal(notebook.padalas.length, 2, 'a family update never touches transfers')
  assert.equal(changes.length, 1)
  assert.equal(mergeUpdate(notebook, await send(family, T(6))).changes.length, 0, 'same link twice changes nothing')
})

test('the newest paid/unpaid change wins, and the family photo is kept', async () => {
  const sender = senderBook()
  const family = pay(joinFromUpdate(await send(sender), 'Nanay'), 'b1', T(5), { receiptImage: 'data:image/jpeg;base64,AAAA' })
  const stale = mergeUpdate(family, await send(sender, T(8))).notebook
  assert.equal(stale.items[0].paid, true, 'an older unpaid status does not undo a payment')
  assert.ok(stale.items[0].receiptImage)

  const synced = mergeUpdate(sender, await send(family, T(6))).notebook
  const echoed = mergeUpdate(family, await send(synced, T(9))).notebook
  assert.ok(echoed.items[0].receiptImage, 'getting our own status back keeps the photo')

  const undone = { ...synced, items: synced.items.map((i) => (i.id === 'b1' ? { ...i, paid: false, statusAt: T(10).toISOString() } : i)) }
  assert.equal(mergeUpdate(family, await send(undone, T(11))).notebook.items[0].paid, false)
})

test('sender edits reach the family; an old link opened late does not roll them back', async () => {
  const sender = senderBook()
  const oldUpdate = await send(sender, T(0))
  const family = { ...joinFromUpdate(oldUpdate, 'Nanay') }
  family.padalas = [...family.padalas, { ...sender.padalas[1], id: 'older' }]
  const edited: Notebook = { ...sender, padalas: [], items: [{ ...sender.items[0], amount: 5000 }] }
  const after = mergeUpdate(family, await send(edited, T(20))).notebook
  assert.deepEqual(after.items.map((i) => [i.id, i.amount]), [['b1', 5000]])
  assert.deepEqual(after.padalas.map((p) => p.id), ['older'], 'history older than the link is kept')
  const late = mergeUpdate(after, oldUpdate)
  assert.equal(late.changes.length, 0)
  assert.equal(late.notebook.items[0].amount, 5000)
})

test('updates for another household are refused', async () => {
  const other = await send(senderBook())
  assert.throws(() => mergeUpdate(senderBook(), other), /different household/)
})

test('long histories are trimmed to fit a chat message', async () => {
  const book = senderBook()
  book.padalas = Array.from({ length: 600 }, (_, i) => ({
    ...book.padalas[0],
    id: 'x' + i + Math.random().toString(36),
    date: `2026-12-${String((i % 19) + 1).padStart(2, '0')}`,
    sourceAmount: 100 + i,
    reference: Math.random().toString(36),
  }))
  const small = book
  const link = await buildUpdateLink(small, BASE, { now: T(0) })
  assert.ok(link.length <= MAX_LINK_CHARS, 'length ' + link.length)
  const u = await readUpdate(findUpdateCode(link)!)
  assert.ok(u.padalas.length > 0 && u.padalas.length < 600)
  assert.equal(u.padalas.length, small.padalas.filter((p) => p.date >= u.since).length)
})

test('damaged or hostile links are rejected or cleaned', async () => {
  const code = findUpdateCode(await buildUpdateLink(senderBook(), BASE, { now: T(0) }))!
  await assert.rejects(readUpdate(code.slice(0, -20)), /incomplete or damaged/)
  await assert.rejects(readUpdate('p!!!'), /incomplete or damaged/)
  const plain = (v: unknown) => 'p' + Buffer.from(JSON.stringify(v)).toString('base64url')
  await assert.rejects(readUpdate(plain({ v: 2 })), /newer PadalaPlan/)
  const u = await readUpdate(
    plain({
      v: 1, householdId: 'abcd1234', role: 'sender', at: '2999-01-01T00:00:00Z', by: 'x'.repeat(500),
      items: [{ id: 'a', bucket: 'bills', name: { evil: 1 }, amount: 5 }, { id: 'b', bucket: 'bills', name: 'ok', amount: -1 }, { id: 'c', bucket: 'bills', name: 'ok', amount: 7, dueDay: 99 }],
      padalas: 'nope', split: { bills: 900, savings: 1, allowance: 1 },
    }),
  )
  assert.deepEqual(u.items.map((i) => i.id), ['c'])
  assert.equal(u.items[0].dueDay, undefined)
  assert.equal(u.by.length, 60)
  assert.ok(Date.parse(u.at) <= Date.now())
  assert.deepEqual(u.split, { bills: 50, savings: 20, allowance: 30 })
})

test('a compressed bomb is refused', async () => {
  const stream = new Blob([new Uint8Array(20_000_000)]).stream().pipeThrough(new CompressionStream('deflate'))
  const code = 'z' + Buffer.from(await new Response(stream).arrayBuffer()).toString('base64url')
  await assert.rejects(readUpdate(code), /incomplete or damaged/)
})

test('backup restores everything, including photos', () => {
  const book = readNotebook(pay(senderBook(), 'b1', T(1), { receiptImage: 'data:image/jpeg;base64,AAAA' }))!
  assert.deepEqual(readBackup(buildBackup(book)), book)
  assert.throws(() => readBackup('{"app":"other"}'), /not a PadalaPlan backup/)
  assert.throws(() => readBackup('hello'), /not a PadalaPlan backup/)
})
