import { describe, it, before, after } from 'node:test'
import assert from 'node:assert/strict'
import type { AddressInfo } from 'node:net'
import type { Server } from 'node:http'
import { createApp } from './app.ts'

function extractCookie(res: Response): string {
  const raw = res.headers.get('set-cookie')
  assert.ok(raw, 'Expected Set-Cookie header')
  assert.ok(raw.includes('HttpOnly'), 'Cookie must be HttpOnly')
  assert.ok(raw.includes('SameSite=Lax'), 'Cookie must be SameSite=Lax')
  return raw.split(';')[0]
}

describe('PadalaPlan Secure Backend API', () => {
  let server: Server
  let baseUrl: string
  let dbClose: () => void

  before(async () => {
    const { app, db } = createApp({
      dbPath: ':memory:',
      sessionSecret: 'test-session-secret-0123456789abcdef',
      nodeEnv: 'test',
      authRateLimitMax: 16,
      authRateLimitWindowMs: 60_000,
    })
    dbClose = () => db.close()
    await new Promise<void>((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const addr = server.address() as AddressInfo
        baseUrl = `http://127.0.0.1:${addr.port}`
        resolve()
      })
    })
  })

  after(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()))
    dbClose()
  })

  it('registers OFW sender, sets HTTP-only cookie, logs padala, updates split, and supports login/logout', async () => {
    const regRes = await fetch(baseUrl + '/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'marco.sender@example.com',
        password: 'StrongPassword123!',
        displayName: 'Marco',
        familyName: 'Santos Family',
        currency: 'USD',
      }),
    })
    assert.equal(regRes.status, 201)
    assert.equal(regRes.headers.get('x-content-type-options'), 'nosniff')
    assert.equal(regRes.headers.get('x-frame-options'), 'DENY')
    const senderCookie = extractCookie(regRes)
    const regData = (await regRes.json()) as {
      user: { id: string; householdId: string; role: string }
      state: { items: Array<{ id: string }>; household: { name: string } }
    }
    assert.equal(regData.user.role, 'sender')
    assert.equal(regData.state.household.name, 'Santos Family')
    assert.ok(regData.state.items.length >= 5)

    // Log a remittance
    const remRes = await fetch(baseUrl + '/api/remittances', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: senderCookie },
      body: JSON.stringify({
        date: '2026-12-22',
        provider: 'Wise',
        sourceAmount: 500,
        sourceCurrency: 'USD',
        fxRate: 58.42,
        fee: 4.05,
        phpReceived: 28973.4,
        reference: 'WISE-99102',
      }),
    })
    assert.equal(remRes.status, 201)
    const remData = (await remRes.json()) as { remittance: { id: string }; state: { padalas: unknown[] } }
    assert.equal(remData.state.padalas.length, 1)

    // Update budget split
    const splitRes = await fetch(baseUrl + '/api/split', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: senderCookie },
      body: JSON.stringify({ bills: 55, savings: 25, allowance: 20 }),
    })
    assert.equal(splitRes.status, 200)

    // Invalid split rejected
    const badSplitRes = await fetch(baseUrl + '/api/split', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: senderCookie },
      body: JSON.stringify({ bills: 50, savings: 50, allowance: 10 }),
    })
    assert.equal(badSplitRes.status, 400)

    // Login with wrong password fails, right password succeeds
    const badLogin = await fetch(baseUrl + '/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'marco.sender@example.com', password: 'WrongPassword!' }),
    })
    assert.equal(badLogin.status, 401)

    const goodLogin = await fetch(baseUrl + '/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'marco.sender@example.com', password: 'StrongPassword123!' }),
    })
    assert.equal(goodLogin.status, 200)
    extractCookie(goodLogin)
  })

  it('enforces invite-code family join, role permissions, and strict cross-household isolation', async () => {
    const login1 = await fetch(baseUrl + '/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'marco.sender@example.com', password: 'StrongPassword123!' }),
    })
    const sender1Cookie = extractCookie(login1)
    const sender1Body = (await login1.json()) as {
      user: { householdId: string }
      state: { items: Array<{ id: string; paid: boolean }>; padalas: Array<{ id: string }> }
    }
    const hh1Id = sender1Body.user.householdId
    const hh1BillId = sender1Body.state.items[0].id
    const hh1PadalaId = sender1Body.state.padalas[0].id

    // Generate Family Invite Code
    const invRes = await fetch(baseUrl + '/api/household/invite', {
      method: 'POST',
      headers: { Cookie: sender1Cookie },
    })
    assert.equal(invRes.status, 201)
    const { code } = (await invRes.json()) as { code: string }
    assert.match(code, /^PADALA-[A-Z0-9]{4}$/)

    // Join as Family member
    const joinRes = await fetch(baseUrl + '/api/auth/join-family', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        inviteCode: code,
        email: 'nanay.family@example.com',
        password: 'FamilyPassword123!',
        displayName: 'Nanay',
      }),
    })
    assert.equal(joinRes.status, 201)
    const familyCookie = extractCookie(joinRes)
    const familyBody = (await joinRes.json()) as {
      user: { role: string; householdId: string }
      state: { padalas: Array<{ phpReceived: number }> }
    }
    assert.equal(familyBody.user.role, 'family')
    assert.equal(familyBody.user.householdId, hh1Id)
    assert.equal(familyBody.state.padalas.length, 1)

    // Reusing the one-time invite code fails
    const reuseRes = await fetch(baseUrl + '/api/auth/join-family', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        inviteCode: code,
        email: 'second.family@example.com',
        password: 'FamilyPassword123!',
        displayName: 'Kuya',
      }),
    })
    assert.equal(reuseRes.status, 400)

    // Family member CAN toggle bill paid
    const toggleRes = await fetch(baseUrl + '/api/bills/' + hh1BillId, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: familyCookie },
      body: JSON.stringify({ paid: true }),
    })
    assert.equal(toggleRes.status, 200)

    // Family member CANNOT alter bill amount or sender-only alerts/invites/billing
    const forbiddenBillEdit = await fetch(baseUrl + '/api/bills/' + hh1BillId, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: familyCookie },
      body: JSON.stringify({ amount: 99999 }),
    })
    assert.equal(forbiddenBillEdit.status, 403)

    const forbiddenAlert = await fetch(baseUrl + '/api/alerts', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: familyCookie },
      body: JSON.stringify({ threshold: 60 }),
    })
    assert.equal(forbiddenAlert.status, 403)

    const forbiddenCheckout = await fetch(baseUrl + '/api/billing/checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: familyCookie },
      body: JSON.stringify({ planId: 'family_monthly', provider: 'paymongo' }),
    })
    assert.equal(forbiddenCheckout.status, 403)

    // Register a second unrelated household
    const reg2 = await fetch(baseUrl + '/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'other.sender@example.com',
        password: 'OtherPassword123!',
        displayName: 'Marco',
        familyName: 'Santos Family',
      }),
    })
    assert.equal(reg2.status, 201)
    const sender2Cookie = extractCookie(reg2)

    // Cross-household access must be blocked (403 / 404)
    const crossState = await fetch(baseUrl + '/api/households/' + hh1Id + '/state', {
      headers: { Cookie: sender2Cookie },
    })
    assert.equal(crossState.status, 403)

    const crossBillPatch = await fetch(baseUrl + '/api/bills/' + hh1BillId, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: sender2Cookie },
      body: JSON.stringify({ paid: false }),
    })
    assert.equal(crossBillPatch.status, 404)

    const crossRemDelete = await fetch(baseUrl + '/api/remittances/' + hh1PadalaId, {
      method: 'DELETE',
      headers: { Cookie: sender2Cookie },
    })
    assert.equal(crossRemDelete.status, 404)

    // Digest works for family member
    const digestRes = await fetch(baseUrl + '/api/digest?lang=tl', {
      headers: { Cookie: familyCookie },
    })
    assert.equal(digestRes.status, 200)
    const digestData = (await digestRes.json()) as { lang: string; headline: string }
    assert.equal(digestData.lang, 'tl')
    assert.ok(digestData.headline.includes('Santos Family'))
  })

  it('stores bill receipt proof, records activity log, and verifies public tamper-proof digest snapshots', async () => {
    const famLogin = await fetch(baseUrl + '/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'nanay.family@example.com', password: 'FamilyPassword123!' }),
    })
    assert.equal(famLogin.status, 200)
    const famCookie = extractCookie(famLogin)
    const famData = (await famLogin.json()) as {
      state: { items: Array<{ id: string; name: string }>; activity: Array<{ action: string }> }
    }
    const targetBill = famData.state.items[1]
    assert.ok(targetBill)

    const tinyPng =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='

    // Family member marks bill paid with reference # and receipt photo
    const proofRes = await fetch(baseUrl + '/api/bills/' + targetBill.id, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: famCookie },
      body: JSON.stringify({
        paid: true,
        paymentRef: 'GCash Ref #884129',
        receiptImage: tinyPng,
      }),
    })
    assert.equal(proofRes.status, 200)
    const proofData = (await proofRes.json()) as {
      bill: { paid: boolean; paymentRef: string; receiptImage: string; paidBy: string; paidAt: string }
      state: { activity: Array<{ actorName: string; action: string; summary: string }> }
    }
    assert.equal(proofData.bill.paid, true)
    assert.equal(proofData.bill.paymentRef, 'GCash Ref #884129')
    assert.equal(proofData.bill.receiptImage, tinyPng)
    assert.equal(proofData.bill.paidBy, 'Nanay')
    assert.ok(proofData.bill.paidAt)
    assert.ok(proofData.state.activity.some((a) => a.action === 'bill_paid' && a.summary.includes('GCash Ref #884129')))

    // Reject non-image receipt payload
    const badReceipt = await fetch(baseUrl + '/api/bills/' + targetBill.id, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: famCookie },
      body: JSON.stringify({ paid: true, receiptImage: 'javascript:alert(1)' }),
    })
    assert.equal(badReceipt.status, 400)

    // Create tamper-proof verified digest snapshot
    const snapRes = await fetch(baseUrl + '/api/digest/snapshot', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: famCookie },
      body: JSON.stringify({ lang: 'en' }),
    })
    assert.equal(snapRes.status, 201)
    const snap = (await snapRes.json()) as { id: string; verifyUrl: string; hash: string; shortHash: string; createdAt: string }
    assert.match(snap.id, /^vrf-[a-f0-9]{12}$/)
    assert.equal(snap.verifyUrl, '/verify/' + snap.id)
    assert.equal(snap.hash.length, 64)

    // Public GET /api/verify/:id works WITHOUT any auth cookie
    const verifyRes = await fetch(baseUrl + '/api/verify/' + snap.id)
    assert.equal(verifyRes.status, 200)
    const verified = (await verifyRes.json()) as {
      id: string
      verified: boolean
      hash: string
      createdBy: string
      payload: {
        familyName: string
        items: Array<{ id: string; paymentRef?: string; paidBy?: string; receiptImage?: string }>
        activity: Array<{ action: string }>
      }
    }
    assert.equal(verified.verified, true)
    assert.equal(verified.hash, snap.hash)
    assert.equal(verified.createdBy, 'Nanay')
    assert.equal(verified.payload.familyName, 'Santos Family')
    const verifiedBill = verified.payload.items.find((i) => i.id === targetBill.id)
    assert.equal(verifiedBill?.paymentRef, 'GCash Ref #884129')
    assert.equal(verifiedBill?.paidBy, 'Nanay')
    assert.equal(verifiedBill?.receiptImage, tinyPng)

    // Non-existent snapshot returns 404
    const missingRes = await fetch(baseUrl + '/api/verify/vrf-000000000000')
    assert.equal(missingRes.status, 404)
  })

  it('analyzes SMS/receipt server-side and returns billing plans with webhook protection', async () => {
    const aiRes = await fetch(baseUrl + '/api/ai/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: 'Wise: You sent 500.00 USD (fee 4.05 USD). Rate 1 USD = 58.40 PHP. Recipient gets 28,963.50 PHP. Ref: WISE-8821.',
        rates: { USD: 58.42 },
      }),
    })
    assert.equal(aiRes.status, 200)
    const aiData = (await aiRes.json()) as { mode: string; category: string; summary: string }
    assert.ok(aiData.mode)
    assert.ok(aiData.summary.length > 0)

    const plansRes = await fetch(baseUrl + '/api/billing/plans')
    assert.equal(plansRes.status, 200)
    const plansData = (await plansRes.json()) as { plans: unknown[] }
    assert.equal(plansData.plans.length, 3)

    const webhookRes = await fetch(baseUrl + '/api/billing/webhook', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ event: 'payment.paid' }),
    })
    assert.equal(webhookRes.status, 503)
  })

  it('carries over local/demo initialState on register instead of seeding sample bills', async () => {
    const initialState = {
      remittances: [
        {
          id: 'p-seed-1',
          date: '2026-12-20',
          provider: 'Taptap Send',
          sourceAmount: 300,
          sourceCurrency: 'SGD',
          fxRate: 43.5,
          fee: 1.5,
          phpReceived: 12984.75,
          reference: 'TTS-CUSTOM-1',
        },
      ],
      bills: [
        { bucket: 'bills', name: 'Custom Condo Dues', amount: 2750, paid: true, dueDay: 5, paymentRef: 'GCash Ref #123456', paidBy: 'Ate Joy', paidAt: '2026-12-06T02:00:00.000Z' },
        { bucket: 'savings', name: 'Custom "Laptop", fund', amount: 5000, paid: false },
      ],
      split: { bills: 60, savings: 25, allowance: 15 },
      alerts: { enabled: false, currency: 'SGD', threshold: 44.2 },
      digestLang: 'tl',
    }
    const res = await fetch(baseUrl + '/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'carry.over@example.com',
        password: 'StrongPassword123!',
        displayName: 'Carry',
        familyName: 'Carry Family',
        currency: 'SGD',
        initialState,
      }),
    })
    assert.equal(res.status, 201)
    const cookie = extractCookie(res)
    const data = (await res.json()) as {
      state: {
        padalas: Array<{ provider: string; reference?: string; phpReceived: number }>
        items: Array<{ name: string; paid: boolean; paymentRef?: string; paidBy?: string; paidAt?: string }>
        split: { bills: number; savings: number; allowance: number }
        alert: { enabled: boolean; currency: string; threshold: number }
        household: { digestLang: string }
        activity: Array<{ action: string }>
      }
    }
    assert.equal(data.state.padalas.length, 1)
    assert.equal(data.state.padalas[0].provider, 'Taptap Send')
    assert.equal(data.state.padalas[0].reference, 'TTS-CUSTOM-1')
    assert.deepEqual(
      data.state.items.map((i) => i.name).sort(),
      ['Custom "Laptop", fund', 'Custom Condo Dues'],
    )
    assert.ok(!data.state.items.some((i) => i.name === 'Meralco Electricity'), 'sample bills must not be seeded')
    const condo = data.state.items.find((i) => i.name === 'Custom Condo Dues')!
    assert.equal(condo.paid, true)
    assert.equal(condo.paymentRef, 'GCash Ref #123456')
    assert.equal(condo.paidBy, 'Ate Joy')
    assert.equal(condo.paidAt, '2026-12-06T02:00:00.000Z')
    assert.deepEqual(data.state.split, { bills: 60, savings: 25, allowance: 15 })
    assert.equal(data.state.alert.enabled, false)
    assert.equal(data.state.alert.threshold, 44.2)
    assert.equal(data.state.household.digestLang, 'tl')
    assert.ok(data.state.activity.some((a) => a.action === 'local_data_carried_over'))

    // Empty local state is still honoured (no sample bills injected)
    const emptyRes = await fetch(baseUrl + '/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'carry.empty@example.com',
        password: 'StrongPassword123!',
        displayName: 'Empty',
        familyName: 'Empty Family',
        currency: 'USD',
        initialState: { remittances: [], bills: [] },
      }),
    })
    assert.equal(emptyRes.status, 201)
    const emptyData = (await emptyRes.json()) as { state: { items: unknown[]; padalas: unknown[] } }
    assert.equal(emptyData.state.items.length, 0)
    assert.equal(emptyData.state.padalas.length, 0)

    // Without initialState the clean starter bills are still seeded
    const plainRes = await fetch(baseUrl + '/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'carry.plain@example.com',
        password: 'StrongPassword123!',
        displayName: 'Plain',
        familyName: 'Plain Family',
        currency: 'USD',
      }),
    })
    assert.equal(plainRes.status, 201)
    const plainData = (await plainRes.json()) as { state: { items: Array<{ name: string }> } }
    assert.ok(plainData.state.items.some((i) => i.name === 'Meralco Electricity'))

    // Invalid initialState is rejected
    const badRes = await fetch(baseUrl + '/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'carry.bad@example.com',
        password: 'StrongPassword123!',
        displayName: 'Bad',
        familyName: 'Bad Family',
        currency: 'USD',
        initialState: { bills: [{ bucket: 'nope', name: 'x', amount: 1 }] },
      }),
    })
    assert.equal(badRes.status, 400)

    // CSV export for the carried-over household
    const csvRes = await fetch(baseUrl + '/api/household/export.csv', { headers: { Cookie: cookie } })
    assert.equal(csvRes.status, 200)
    assert.equal(csvRes.headers.get('content-type'), 'text/csv; charset=utf-8')
    assert.match(csvRes.headers.get('content-disposition') ?? '', /attachment; filename="padalaplan-export\.csv"/)
    const csv = await csvRes.text()
    assert.ok(csv.includes('Remittances'))
    assert.ok(csv.includes('Bills & Budget Items'))
    assert.ok(csv.includes('Monthly Split'))
    assert.ok(csv.includes('TTS-CUSTOM-1'))
    assert.ok(csv.includes('GCash Ref #123456'))
    assert.ok(csv.includes('Ate Joy'))
    assert.ok(csv.includes('"Custom ""Laptop"", fund"'), 'commas and quotes must be escaped')
    assert.ok(csv.includes('Carry Family'))
    assert.ok(!csv.includes('Meralco'))
  })

  it('requires authentication for CSV export and scopes it to the caller household', async () => {
    const anon = await fetch(baseUrl + '/api/household/export.csv')
    assert.equal(anon.status, 401)

    const other = await fetch(baseUrl + '/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'carry.plain@example.com', password: 'StrongPassword123!' }),
    })
    assert.equal(other.status, 200)
    const otherCookie = extractCookie(other)
    const csvRes = await fetch(baseUrl + '/api/household/export.csv', { headers: { Cookie: otherCookie } })
    assert.equal(csvRes.status, 200)
    const csv = await csvRes.text()
    assert.ok(csv.includes('Plain Family'))
    assert.ok(csv.includes('Meralco Electricity'))
    assert.ok(!csv.includes('TTS-CUSTOM-1'), 'other households must not leak into export')
    assert.ok(!csv.includes('Carry Family'))
  })

  it('accepts newly added OFW corridors (GBP, JPY) end-to-end for register, alerts, and remittances', async () => {
    const regRes = await fetch(baseUrl + '/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'gbp.sender@example.com',
        password: 'StrongPassword123!',
        displayName: 'Sender',
        familyName: 'Household',
        currency: 'GBP',
      }),
    })
    assert.equal(regRes.status, 201, 'GBP should be accepted at registration')
    const cookie = extractCookie(regRes)
    const regData = (await regRes.json()) as { state: { household: { currency: string } } }
    assert.equal(regData.state.household.currency, 'GBP')

    const gbpRes = await fetch(baseUrl + '/api/remittances', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        date: '2026-12-20',
        provider: 'Wise',
        sourceAmount: 500,
        sourceCurrency: 'GBP',
        fxRate: 82.11,
        fee: 3.2,
        phpReceived: 40792.25,
        reference: 'WISE-GBP-1',
      }),
    })
    assert.equal(gbpRes.status, 201, 'GBP remittance should be accepted')

    const jpyRes = await fetch(baseUrl + '/api/remittances', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        date: '2026-12-21',
        provider: 'Remitly',
        sourceAmount: 80000,
        sourceCurrency: 'JPY',
        fxRate: 0.3974,
        fee: 500,
        phpReceived: 31593.3,
        reference: 'RMT-JPY-1',
      }),
    })
    assert.equal(jpyRes.status, 201, 'JPY remittance should be accepted')

    const alertRes = await fetch(baseUrl + '/api/alerts', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ enabled: true, currency: 'JPY', threshold: 0.4, senderCurrency: 'CHF' }),
    })
    assert.ok(alertRes.status < 300, 'JPY alert + CHF sender currency should be accepted, got ' + alertRes.status)

    const stateRes = await fetch(baseUrl + '/api/household/state', { headers: { Cookie: cookie } })
    assert.equal(stateRes.status, 200)
    const stateText = await stateRes.text()
    assert.ok(stateText.includes('WISE-GBP-1'))
    assert.ok(stateText.includes('RMT-JPY-1'))

    const badRes = await fetch(baseUrl + '/api/remittances', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        date: '2026-12-21',
        provider: 'Wise',
        sourceAmount: 10,
        sourceCurrency: 'XYZ',
        fxRate: 1,
        fee: 0,
        phpReceived: 10,
      }),
    })
    assert.equal(badRes.status, 400, 'unknown currency codes are still rejected')

    const aiRes = await fetch(baseUrl + '/api/ai/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: 'Wise: You sent 60,000 JPY (fee 450 JPY). Rate 1 JPY = 0.3974 PHP. Recipient gets 23,665.17 PHP. Ref: WISE-JP-77.',
      }),
    })
    assert.equal(aiRes.status, 200)
    const aiData = (await aiRes.json()) as { sourceCurrency: string; sourceAmount: number | null }
    assert.equal(aiData.sourceCurrency, 'JPY')
    assert.equal(aiData.sourceAmount, 60000)
  })

  it('rate limits brute-force auth requests', async () => {
    let saw429 = false
    for (let i = 0; i < 20; i++) {
      const res = await fetch(baseUrl + '/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'marco.sender@example.com', password: 'WrongPassword!' }),
      })
      if (res.status === 429) {
        saw429 = true
        break
      }
    }
    assert.equal(saw429, true, 'Expected 429 rate limit on repeated auth attempts')
  })
})

describe('Capacitor / cross-site session cookies and CORS', () => {
  let server: Server
  let baseUrl: string
  let dbClose: () => void
  const email = 'webview.sender@example.com'
  const password = 'StrongPassword123!'

  before(async () => {
    const { app, db } = createApp({
      dbPath: ':memory:',
      sessionSecret: 'test-session-secret-0123456789abcdef',
      nodeEnv: 'test',
      authRateLimitMax: 100,
      authRateLimitWindowMs: 60_000,
    })
    dbClose = () => db.close()
    await new Promise<void>((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const addr = server.address() as AddressInfo
        baseUrl = 'http://127.0.0.1:' + addr.port
        resolve()
      })
    })
  })

  after(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()))
    dbClose()
  })

  it('keeps SameSite=Lax without Secure for plain HTTP local dev', async () => {
    const res = await fetch(baseUrl + '/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: 'http://localhost:5173' },
      body: JSON.stringify({ email, password, displayName: 'Webview', familyName: 'Reyes Family', currency: 'USD' }),
    })
    assert.equal(res.status, 201)
    const cookie = res.headers.get('set-cookie') ?? ''
    assert.ok(cookie.includes('SameSite=Lax'), cookie)
    assert.ok(!cookie.includes('Secure'), cookie)
    assert.equal(res.headers.get('access-control-allow-origin'), 'http://localhost:5173')
  })

  for (const origin of ['https://localhost', 'capacitor://localhost']) {
    it('issues SameSite=None; Secure cookie and CORS headers for ' + origin + ' behind HTTPS proxy', async () => {
      const res = await fetch(baseUrl + '/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: origin, 'X-Forwarded-Proto': 'https' },
        body: JSON.stringify({ email, password }),
      })
      assert.equal(res.status, 200)
      const cookie = res.headers.get('set-cookie') ?? ''
      assert.ok(cookie.includes('padala_session='), cookie)
      assert.ok(cookie.includes('SameSite=None'), cookie)
      assert.ok(cookie.includes('Secure'), cookie)
      assert.ok(cookie.includes('HttpOnly'), cookie)
      assert.ok(cookie.includes('Path=/'), cookie)
      assert.equal(res.headers.get('access-control-allow-origin'), origin)
      assert.equal(res.headers.get('access-control-allow-credentials'), 'true')

      // The session cookie must authenticate a follow-up request from the native shell.
      const sessionCookie = cookie.split(';')[0]
      const me = await fetch(baseUrl + '/api/auth/me', {
        headers: { Cookie: sessionCookie, Origin: origin, 'X-Forwarded-Proto': 'https' },
      })
      const meData = (await me.json()) as { user: { email: string } | null }
      assert.equal(meData.user?.email, email)

      // Logout must clear with matching SameSite=None; Secure attributes.
      const out = await fetch(baseUrl + '/api/auth/logout', {
        method: 'POST',
        headers: { Cookie: sessionCookie, Origin: origin, 'X-Forwarded-Proto': 'https' },
      })
      const cleared = out.headers.get('set-cookie') ?? ''
      assert.ok(cleared.includes('SameSite=None'), cleared)
      assert.ok(cleared.includes('Secure'), cleared)
      assert.ok(cleared.includes('Max-Age=0'), cleared)
    })

    it('answers CORS preflight from ' + origin, async () => {
      const res = await fetch(baseUrl + '/api/auth/login', {
        method: 'OPTIONS',
        headers: {
          Origin: origin,
          'Access-Control-Request-Method': 'POST',
          'Access-Control-Request-Headers': 'content-type',
        },
      })
      assert.equal(res.status, 204)
      assert.equal(res.headers.get('access-control-allow-origin'), origin)
      assert.equal(res.headers.get('access-control-allow-credentials'), 'true')
    })
  }

  it('allows the hosted Railway web origin in CORS preflight', async () => {
    const res = await fetch(baseUrl + '/api/auth/login', {
      method: 'OPTIONS',
      headers: { Origin: 'https://padalaplan-production.up.railway.app', 'Access-Control-Request-Method': 'POST' },
    })
    assert.equal(res.status, 204)
    assert.equal(res.headers.get('access-control-allow-origin'), 'https://padalaplan-production.up.railway.app')
    assert.equal(res.headers.get('access-control-allow-credentials'), 'true')
  })

  it('uses SameSite=None; Secure when X-Forwarded-Proto is https even without an Origin header', async () => {
    const res = await fetch(baseUrl + '/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Forwarded-Proto': 'https' },
      body: JSON.stringify({ email, password }),
    })
    assert.equal(res.status, 200)
    const cookie = res.headers.get('set-cookie') ?? ''
    assert.ok(cookie.includes('SameSite=None'), cookie)
    assert.ok(cookie.includes('Secure'), cookie)
  })
})
