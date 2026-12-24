import { describe, it, before, after } from 'node:test'
import assert from 'node:assert/strict'
import type { AddressInfo } from 'node:net'
import type { Server } from 'node:http'
import type { DatabaseSync } from 'node:sqlite'
import { createApp } from './app.ts'
import { createAdmissionInvite } from './admission.ts'
import {
  DATA_PRIVACY_CONTACT_LINE,
  DPO_EMAIL,
  NO_FINANCIAL_FEATURES_STATEMENT,
  OPERATOR_ADDRESS,
  OPERATOR_LEGAL_NAME,
  OPERATOR_PLACEHOLDERS,
  SUPPORT_EMAIL,
} from './legalConfig.ts'
import { hashTombstoneSubject, tombstoneContainsPii } from './tombstone.ts'
import type { TombstoneRow } from './tombstone.ts'

async function postRegister(
  baseUrl: string,
  db: DatabaseSync,
  pepper: string,
  body: Record<string, unknown>,
): Promise<Response> {
  const invite = createAdmissionInvite(db, pepper)
  return fetch(baseUrl + '/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...body, admissionInviteCode: invite.code }),
  })
}

function extractCookie(res: Response): string {
  const raw = res.headers.get('set-cookie')
  assert.ok(raw, 'Expected Set-Cookie header')
  return raw.split(';')[0]
}

describe('Public compliance routes', () => {
  let server: Server
  let baseUrl: string
  let dbClose: () => void

  before(async () => {
    const { app, db } = createApp({
      dbPath: ':memory:',
      sessionSecret: 'test-session-secret-0123456789abcdef',
      tombstoneSecret: 'test-tombstone-secret-0123456789abcdef',
      nodeEnv: 'test',
      authRateLimitMax: 50,
      authRateLimitWindowMs: 60_000,
      admissionOpen: true,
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

  for (const path of ['/privacy', '/terms', '/account-deletion'] as const) {
    it(`serves ${path} as a dedicated public page without redirecting to landing`, async () => {
      const res = await fetch(baseUrl + path, { redirect: 'manual' })
      assert.equal(res.status, 200)
      assert.equal(res.headers.get('location'), null)
      assert.match(res.headers.get('content-type') ?? '', /text\/html/)
      const html = await res.text()
      assert.match(html, /data-legal-page="/)
      assert.equal(html.includes('Know where every peso of your padala goes.'), false)
      assert.equal(html.includes('Track your padala. Keep your family on the same page.'), false)
      assert.ok(html.includes(OPERATOR_LEGAL_NAME), 'operator legal name must be visible')
      assert.ok(html.includes(OPERATOR_ADDRESS), 'operator address must be visible')
      assert.ok(html.includes(DPO_EMAIL), 'privacy contact email must be visible')
      assert.ok(html.includes(DATA_PRIVACY_CONTACT_LINE), 'founder / data privacy contact must be visible')
      assert.ok(html.includes(SUPPORT_EMAIL), 'support email must be visible')
      assert.equal(
        html.includes('Formal NPC DPO registration check stays flagged for licensed PH attorney review prior to real-user launch.'),
        false,
        `${path} must not render the internal NPC DPO attorney-flag note`,
      )
      assert.equal(html.toLowerCase().includes('licensed ph attorney'), false, `${path} must not render internal attorney-flag wording`)
      assert.equal(html.toLowerCase().includes('npc dpo registration'), false, `${path} must not render internal NPC DPO registration wording`)
      for (const placeholder of OPERATOR_PLACEHOLDERS) {
        assert.equal(html.includes(placeholder), false, `${path} must not contain ${placeholder}`)
      }
      assert.ok(html.includes(NO_FINANCIAL_FEATURES_STATEMENT) || html.includes('does not move money'))
      if (path === '/privacy') {
        assert.ok(html.includes('Privacy Policy'))
        assert.ok(html.includes('id="data-retention"'))
        assert.ok(html.includes(SUPPORT_EMAIL))
      }
      if (path === '/terms') {
        assert.ok(html.includes('Terms of Service'))
        assert.ok(html.includes('not a bank, remittance company, money service business'))
        assert.ok(html.includes('does not provide financial'))
      }
      if (path === '/account-deletion') {
        assert.ok(html.includes('Delete Your PadalaPlan Account and Data'))
        assert.ok(html.includes('Immediate Hard Delete'))
        assert.ok(html.includes('Choice 3A'))
        assert.ok(html.includes('PadalaPlan Account Deletion Request'))
      }
    })
  }
})

describe('Option A deletion, 3A household cascade, and non-PII tombstones', () => {
  let server: Server
  let baseUrl: string
  let db: ReturnType<typeof createApp>['db']
  let pepper: string
  const tombstoneSecret = 'test-tombstone-secret-0123456789abcdef'

  before(async () => {
    const created = createApp({
      dbPath: ':memory:',
      sessionSecret: 'test-session-secret-0123456789abcdef',
      tombstoneSecret,
      nodeEnv: 'test',
      authRateLimitMax: 80,
      authRateLimitWindowMs: 60_000,
      admissionOpen: true,
    })
    pepper = created.config.inviteCodePepper
    db = created.db
    await new Promise<void>((resolve) => {
      server = created.app.listen(0, '127.0.0.1', () => {
        const addr = server.address() as AddressInfo
        baseUrl = `http://127.0.0.1:${addr.port}`
        resolve()
      })
    })
  })

  after(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()))
    db.close()
  })

  it('hashes tombstone subjects without embedding PII', () => {
    const hash = hashTombstoneSubject(tombstoneSecret, 'account', 'u-opaque-id')
    assert.equal(hash.length, 64)
    assert.equal(hash.includes('u-opaque-id'), false)
    assert.equal(hash.includes('@'), false)
    const row: TombstoneRow = {
      id: 'tmb-1',
      subject_kind: 'account',
      subject_hash: hash,
      deleted_at: '2026-12-24T00:00:00.000Z',
      expires_at: '2027-01-23T00:00:00.000Z',
    }
    assert.equal(tombstoneContainsPii(row, ['owner@example.com', 'Maria Santos', '09171234567', '28973.40']), false)
  })

  it('hard-deletes a solo owner, revokes sessions and proof links, and writes a non-PII tombstone', async () => {
    const email = 'delete.owner@example.com'
    const displayName = 'Delete Owner'
    const password = 'StrongPassword123!'
    const reg = await postRegister(baseUrl, db, pepper, {
      email,
      password,
      displayName,
      familyName: 'Delete Family',
      currency: 'USD',
    })
    assert.equal(reg.status, 201)
    const cookie = extractCookie(reg)
    const body = (await reg.json()) as { user: { id: string; householdId: string } }
    const userId = body.user.id
    const householdId = body.user.householdId

    const rem = await fetch(baseUrl + '/api/remittances', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        date: '2026-12-22',
        provider: 'Wise',
        sourceAmount: 200,
        sourceCurrency: 'USD',
        fxRate: 58.1,
        fee: 2,
        phpReceived: 11600,
        note: 'secret-note-should-not-survive',
      }),
    })
    assert.equal(rem.status, 201)

    const snapRes = await fetch(baseUrl + '/api/digest/snapshot', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ lang: 'en' }),
    })
    assert.equal(snapRes.status, 201)
    const snap = (await snapRes.json()) as { id: string }
    const liveVerify = await fetch(baseUrl + '/api/verify/' + snap.id)
    assert.equal(liveVerify.status, 200)

    const unauth = await fetch(baseUrl + '/api/account/delete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password, confirm: 'DELETE', acknowledgeHouseholdCascade: true }),
    })
    assert.equal(unauth.status, 401)

    const missingAck = await fetch(baseUrl + '/api/account/delete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ password, confirm: 'DELETE' }),
    })
    assert.equal(missingAck.status, 400)

    const del = await fetch(baseUrl + '/api/account/delete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ password, confirm: 'DELETE', acknowledgeHouseholdCascade: true }),
    })
    assert.equal(del.status, 200)
    const delBody = (await del.json()) as { deleted: boolean; mode: string; householdDeleted: boolean; revokedProofLinks: number }
    assert.equal(delBody.deleted, true)
    assert.equal(delBody.mode, 'owner-cascade')
    assert.equal(delBody.householdDeleted, true)
    assert.ok(delBody.revokedProofLinks >= 1)
    assert.match(del.headers.get('set-cookie') ?? '', /Max-Age=0/)

    const me = await fetch(baseUrl + '/api/auth/me', { headers: { Cookie: cookie } })
    const meBody = (await me.json()) as { user: unknown }
    assert.equal(meBody.user, null)

    const state = await fetch(baseUrl + '/api/household/state', { headers: { Cookie: cookie } })
    assert.equal(state.status, 401)

    const revoked = await fetch(baseUrl + '/api/verify/' + snap.id)
    assert.equal(revoked.status, 404)

    assert.equal(db.prepare('SELECT id FROM users WHERE id = ?').get(userId), undefined)
    assert.equal(db.prepare('SELECT id FROM households WHERE id = ?').get(householdId), undefined)
    assert.equal(
      (db.prepare('SELECT COUNT(*) AS n FROM remittances WHERE household_id = ?').get(householdId) as { n: number }).n,
      0,
    )

    const tombstones = db.prepare('SELECT * FROM deletion_tombstones').all() as TombstoneRow[]
    assert.ok(tombstones.length >= 2)
    const userHash = hashTombstoneSubject(tombstoneSecret, 'account', userId)
    const householdHash = hashTombstoneSubject(tombstoneSecret, 'household', householdId)
    assert.ok(tombstones.some((row) => row.subject_kind === 'account' && row.subject_hash === userHash))
    assert.ok(tombstones.some((row) => row.subject_kind === 'household' && row.subject_hash === householdHash))

    const dump = JSON.stringify(tombstones)
    for (const pii of [email, displayName, 'Delete Family', 'secret-note-should-not-survive', '11600', userId, householdId]) {
      assert.equal(dump.includes(pii), false, 'tombstone dump must not contain ' + pii)
    }
    const columns = db.prepare('PRAGMA table_info(deletion_tombstones)').all() as Array<{ name: string }>
    assert.deepEqual(
      columns.map((c) => c.name).sort(),
      ['deleted_at', 'expires_at', 'id', 'subject_hash', 'subject_kind'],
    )
  })

  it('cascades the full household when the owner deletes, and scrubs a non-owner member without deleting the household', async () => {
    const ownerEmail = 'cascade.owner@example.com'
    const memberEmail = 'cascade.member@example.com'
    const ownerName = 'Cascade Owner'
    const memberName = 'Cascade Member'
    const password = 'StrongPassword123!'

    const ownerReg = await postRegister(baseUrl, db, pepper, {
      email: ownerEmail,
      password,
      displayName: ownerName,
      familyName: 'Cascade Family',
      currency: 'USD',
    })
    assert.equal(ownerReg.status, 201)
    const ownerCookie = extractCookie(ownerReg)
    const ownerBody = (await ownerReg.json()) as {
      user: { householdId: string }
      state: { items: Array<{ id: string }> }
    }
    const householdId = ownerBody.user.householdId
    const billId = ownerBody.state.items[0]?.id
    assert.ok(billId)

    const inviteRes = await fetch(baseUrl + '/api/household/invite', {
      method: 'POST',
      headers: { Cookie: ownerCookie },
    })
    assert.equal(inviteRes.status, 201)
    const { code } = (await inviteRes.json()) as { code: string }

    const joinRes = await fetch(baseUrl + '/api/auth/join-family', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        inviteCode: code,
        email: memberEmail,
        password,
        displayName: memberName,
      }),
    })
    assert.equal(joinRes.status, 201)
    const memberCookie = extractCookie(joinRes)
    const memberBody = (await joinRes.json()) as { user: { id: string } }
    const memberId = memberBody.user.id

    const paid = await fetch(baseUrl + '/api/bills/' + billId, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: memberCookie },
      body: JSON.stringify({ paid: true }),
    })
    assert.equal(paid.status, 200)

    const memberDel = await fetch(baseUrl + '/api/account/delete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: memberCookie },
      body: JSON.stringify({ password, confirm: 'DELETE' }),
    })
    assert.equal(memberDel.status, 200)
    const memberDelBody = (await memberDel.json()) as { mode: string; householdDeleted: boolean }
    assert.equal(memberDelBody.mode, 'member-only')
    assert.equal(memberDelBody.householdDeleted, false)

    const memberMe = await fetch(baseUrl + '/api/auth/me', { headers: { Cookie: memberCookie } })
    assert.equal(((await memberMe.json()) as { user: unknown }).user, null)
    assert.equal(db.prepare('SELECT id FROM users WHERE id = ?').get(memberId), undefined)
    assert.ok(db.prepare('SELECT id FROM households WHERE id = ?').get(householdId))

    const remainingBill = db.prepare('SELECT paid_by FROM bills WHERE id = ?').get(billId) as { paid_by: string | null }
    assert.equal(remainingBill.paid_by, 'Deleted member')
    const leftoverName = db
      .prepare('SELECT COUNT(*) AS n FROM activity_log WHERE household_id = ? AND actor_name = ?')
      .get(householdId, memberName) as { n: number }
    assert.equal(leftoverName.n, 0)

    const ownerState = await fetch(baseUrl + '/api/household/state', { headers: { Cookie: ownerCookie } })
    assert.equal(ownerState.status, 200)
    const ownerStateBody = (await ownerState.json()) as { members: Array<{ displayName: string }> }
    assert.equal(ownerStateBody.members.some((m) => m.displayName === memberName), false)

    const snapRes = await fetch(baseUrl + '/api/digest/snapshot', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: ownerCookie },
      body: JSON.stringify({ lang: 'en' }),
    })
    assert.equal(snapRes.status, 201)
    const snap = (await snapRes.json()) as { id: string }

    const rejoinInvite = await fetch(baseUrl + '/api/household/invite', {
      method: 'POST',
      headers: { Cookie: ownerCookie },
    })
    const rejoinCode = ((await rejoinInvite.json()) as { code: string }).code
    const rejoin = await fetch(baseUrl + '/api/auth/join-family', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        inviteCode: rejoinCode,
        email: 'cascade.member2@example.com',
        password,
        displayName: 'Second Member',
      }),
    })
    assert.equal(rejoin.status, 201)
    const secondCookie = extractCookie(rejoin)

    const ownerDel = await fetch(baseUrl + '/api/account/delete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: ownerCookie },
      body: JSON.stringify({ password, confirm: 'DELETE', acknowledgeHouseholdCascade: true }),
    })
    assert.equal(ownerDel.status, 200)
    const ownerDelBody = (await ownerDel.json()) as { mode: string; householdDeleted: boolean }
    assert.equal(ownerDelBody.mode, 'owner-cascade')
    assert.equal(ownerDelBody.householdDeleted, true)

    assert.equal(db.prepare('SELECT id FROM households WHERE id = ?').get(householdId), undefined)
    assert.equal(
      (db.prepare('SELECT COUNT(*) AS n FROM users WHERE household_id = ?').get(householdId) as { n: number }).n,
      0,
    )
    const secondMe = await fetch(baseUrl + '/api/auth/me', { headers: { Cookie: secondCookie } })
    assert.equal(((await secondMe.json()) as { user: unknown }).user, null)
    const ownerMe = await fetch(baseUrl + '/api/auth/me', { headers: { Cookie: ownerCookie } })
    assert.equal(((await ownerMe.json()) as { user: unknown }).user, null)
    const goneSnap = await fetch(baseUrl + '/api/verify/' + snap.id)
    assert.equal(goneSnap.status, 404)

    const tombstones = db.prepare('SELECT * FROM deletion_tombstones').all() as TombstoneRow[]
    const dump = JSON.stringify(tombstones).toLowerCase()
    for (const pii of [ownerEmail, memberEmail, ownerName, memberName, 'cascade family', 'second member']) {
      assert.equal(dump.includes(pii.toLowerCase()), false, 'tombstone dump must not contain ' + pii)
    }
  })
})
