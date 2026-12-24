import { describe, it, before, after } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import type { AddressInfo } from 'node:net'
import type { Server } from 'node:http'
import { DatabaseSync } from 'node:sqlite'
import { createApp } from './app.ts'
import { loadConfig } from './config.ts'
import { initDatabase } from './db.ts'
import {
  ADMISSION_ACCOUNT_CAP_MESSAGE,
  ADMISSION_CLOSED_MESSAGE,
  ADMISSION_INVITE_INVALID_MESSAGE,
  ADMISSION_PAIR_CAP_MESSAGE,
  countAccounts,
  countHouseholds,
  createAdmissionInvite,
  hashInviteCode,
  parseAdmissionOpen,
  revokeAdmissionInvite,
  withImmediateTransaction,
} from './admission.ts'
import { hashPassword } from './security.ts'

const SESSION_SECRET = 'test-session-secret-0123456789abcdef'

function extractCookie(res: Response): string {
  const raw = res.headers.get('set-cookie')
  assert.ok(raw, 'Expected Set-Cookie header')
  return raw.split(';')[0]
}

async function listen(app: ReturnType<typeof createApp>['app']): Promise<{ server: Server; baseUrl: string }> {
  const server = await new Promise<Server>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s))
  })
  const addr = server.address() as AddressInfo
  return { server, baseUrl: `http://127.0.0.1:${addr.port}` }
}

async function closeServer(server: Server): Promise<void> {
  await new Promise<void>((resolve) => server.close(() => resolve()))
}

function registerBody(email: string, extra: Record<string, unknown> = {}) {
  return {
    email,
    password: 'StrongPassword123!',
    displayName: 'Sender',
    familyName: 'Admission Family',
    currency: 'USD',
    ...extra,
  }
}

describe('Admission config helpers', () => {
  it('opens admission only when ADMISSION_OPEN is exactly true', () => {
    assert.equal(parseAdmissionOpen(undefined), false)
    assert.equal(parseAdmissionOpen(''), false)
    assert.equal(parseAdmissionOpen('false'), false)
    assert.equal(parseAdmissionOpen('TRUE'), false)
    assert.equal(parseAdmissionOpen('1'), false)
    assert.equal(parseAdmissionOpen('true'), true)
  })

  it('defaults caps to 30 pairs / 60 accounts and clamps unsafe values', () => {
    const defaults = loadConfig({
      sessionSecret: SESSION_SECRET,
      admissionOpen: false,
    })
    assert.equal(defaults.admissionOpen, false)
    assert.equal(defaults.admissionMaxPairs, 30)
    assert.equal(defaults.admissionMaxAccounts, 60)

    const clamped = loadConfig({
      sessionSecret: SESSION_SECRET,
      admissionMaxPairs: 0,
      admissionMaxAccounts: 50_000,
    })
    assert.equal(clamped.admissionMaxPairs, 1)
    assert.equal(clamped.admissionMaxAccounts, 1000)

    const invalid = loadConfig({
      sessionSecret: SESSION_SECRET,
      admissionMaxPairs: Number.NaN,
      admissionMaxAccounts: Number.NaN,
    })
    assert.equal(invalid.admissionMaxPairs, 30)
    assert.equal(invalid.admissionMaxAccounts, 60)
  })

  it('hashes invite codes with HMAC and never needs the plaintext to match later', () => {
    const hash = hashInviteCode('admit-abc123xyz9', SESSION_SECRET)
    assert.equal(hash.length, 64)
    assert.equal(hash, hashInviteCode('ADMIT-ABC123XYZ9', SESSION_SECRET))
    assert.notEqual(hash, hashInviteCode('ADMIT-OTHERCODE1', SESSION_SECRET))
  })
})

describe('Fail-closed admission default', () => {
  let server: Server
  let baseUrl: string
  let dbClose: () => void

  before(async () => {
    const { app, db } = createApp({
      dbPath: ':memory:',
      sessionSecret: SESSION_SECRET,
      nodeEnv: 'test',
      authRateLimitMax: 50,
      admissionOpen: false,
    })
    dbClose = () => db.close()
    ;({ server, baseUrl } = await listen(app))
  })

  after(async () => {
    await closeServer(server)
    dbClose()
  })

  it('rejects household registration and invite redemption with a non-leaky closed response', async () => {
    const status = await fetch(baseUrl + '/api/admission')
    assert.equal(status.status, 200)
    const statusBody = (await status.json()) as { open: boolean; inviteRequired: boolean }
    assert.equal(statusBody.open, false)
    assert.equal(statusBody.inviteRequired, true)
    assert.equal('pairs' in statusBody, false)
    assert.equal('accounts' in statusBody, false)

    const reg = await fetch(baseUrl + '/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(registerBody('closed.sender@example.com', { admissionInviteCode: 'ADMIT-DOESNOTEXIST' })),
    })
    assert.equal(reg.status, 403)
    const regBody = (await reg.json()) as { error: string }
    assert.equal(regBody.error, ADMISSION_CLOSED_MESSAGE)
    assert.equal(reg.headers.get('set-cookie'), null)

    const join = await fetch(baseUrl + '/api/auth/join-family', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        inviteCode: 'PADALA-7X9K',
        email: 'closed.family@example.com',
        password: 'FamilyPassword123!',
        displayName: 'Nanay',
      }),
    })
    assert.equal(join.status, 403)
    const joinBody = (await join.json()) as { error: string }
    assert.equal(joinBody.error, ADMISSION_CLOSED_MESSAGE)

    const health = await fetch(baseUrl + '/api/health')
    assert.equal(health.status, 200)
    const me = await fetch(baseUrl + '/api/auth/me')
    assert.equal(me.status, 200)
    const meBody = (await me.json()) as { user: null }
    assert.equal(meBody.user, null)
  })
})

describe('Existing session survives a closed admission fence', () => {
  let server: Server
  let baseUrl: string
  let dbClose: () => void
  let cookie: string

  before(async () => {
    const dbPath = path.join(os.tmpdir(), `padala-closed-session-${Date.now()}.db`)
    const openApp = createApp({
      dbPath,
      sessionSecret: SESSION_SECRET,
      nodeEnv: 'test',
      admissionOpen: true,
      authRateLimitMax: 50,
    })
    const invite = createAdmissionInvite(openApp.db, openApp.config.inviteCodePepper)
    const { server: openServer, baseUrl: openUrl } = await listen(openApp.app)
    const reg = await fetch(openUrl + '/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(registerBody('still.signed.in@example.com', { admissionInviteCode: invite.code })),
    })
    assert.equal(reg.status, 201)
    cookie = extractCookie(reg)
    await closeServer(openServer)
    openApp.db.close()

    const closed = createApp({
      dbPath,
      sessionSecret: SESSION_SECRET,
      nodeEnv: 'test',
      admissionOpen: false,
      authRateLimitMax: 50,
    })
    dbClose = () => {
      closed.db.close()
      fs.rmSync(dbPath, { force: true })
      fs.rmSync(dbPath + '-wal', { force: true })
      fs.rmSync(dbPath + '-shm', { force: true })
    }
    ;({ server, baseUrl } = await listen(closed.app))
  })

  after(async () => {
    await closeServer(server)
    dbClose()
  })

  it('keeps the existing session and login working while new admission stays closed', async () => {
    const me = await fetch(baseUrl + '/api/auth/me', { headers: { Cookie: cookie } })
    assert.equal(me.status, 200)
    const meBody = (await me.json()) as { user: { email: string } | null }
    assert.equal(meBody.user?.email, 'still.signed.in@example.com')

    const login = await fetch(baseUrl + '/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'still.signed.in@example.com', password: 'StrongPassword123!' }),
    })
    assert.equal(login.status, 200)

    const blocked = await fetch(baseUrl + '/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(registerBody('blocked.after.close@example.com', { admissionInviteCode: 'ADMIT-ABCDEFGHJK' })),
    })
    assert.equal(blocked.status, 403)
  })
})

describe('Hashed admission invites, reuse, revocation, and expiry', () => {
  let server: Server
  let baseUrl: string
  let db: DatabaseSync
  let pepper: string
  let dbClose: () => void

  before(async () => {
    const created = createApp({
      dbPath: ':memory:',
      sessionSecret: SESSION_SECRET,
      nodeEnv: 'test',
      admissionOpen: true,
      authRateLimitMax: 80,
    })
    db = created.db
    pepper = created.config.inviteCodePepper
    dbClose = () => db.close()
    ;({ server, baseUrl } = await listen(created.app))
  })

  after(async () => {
    await closeServer(server)
    dbClose()
  })

  it('stores only invite hashes, redeems once, and rejects reuse/revocation/expiry', async () => {
    const invite = createAdmissionInvite(db, pepper, { note: 'pair-1' })
    const stored = db.prepare('SELECT * FROM admission_invites WHERE id = ?').get(invite.id) as {
      code_hash: string
    }
    assert.equal(stored.code_hash, hashInviteCode(invite.code, pepper))
    const dump = JSON.stringify(db.prepare('SELECT * FROM admission_invites').all())
    assert.equal(dump.includes(invite.code), false, 'plaintext admission invite must not be stored')

    const missing = await fetch(baseUrl + '/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(registerBody('no.invite@example.com')),
    })
    assert.equal(missing.status, 400)

    const first = await fetch(baseUrl + '/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(registerBody('invite.one@example.com', { admissionInviteCode: invite.code })),
    })
    assert.equal(first.status, 201)

    const reuse = await fetch(baseUrl + '/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(registerBody('invite.reuse@example.com', { admissionInviteCode: invite.code })),
    })
    assert.equal(reuse.status, 400)
    assert.equal(((await reuse.json()) as { error: string }).error, ADMISSION_INVITE_INVALID_MESSAGE)

    const revoked = createAdmissionInvite(db, pepper)
    assert.equal(revokeAdmissionInvite(db, pepper, { id: revoked.id }), true)
    const revokedRes = await fetch(baseUrl + '/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(registerBody('invite.revoked@example.com', { admissionInviteCode: revoked.code })),
    })
    assert.equal(revokedRes.status, 400)

    const expired = createAdmissionInvite(db, pepper, { ttlMs: -1000, now: new Date(Date.now() - 5000) })
    const expiredRes = await fetch(baseUrl + '/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(registerBody('invite.expired@example.com', { admissionInviteCode: expired.code })),
    })
    assert.equal(expiredRes.status, 400)
  })

  it('hashes family invite codes at rest and keeps pair-scoped single-use redemption', async () => {
    const invite = createAdmissionInvite(db, pepper)
    const reg = await fetch(baseUrl + '/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(registerBody('family.hash.sender@example.com', { admissionInviteCode: invite.code })),
    })
    assert.equal(reg.status, 201)
    const cookie = extractCookie(reg)
    const sender = (await reg.json()) as { user: { householdId: string } }

    const invRes = await fetch(baseUrl + '/api/household/invite', {
      method: 'POST',
      headers: { Cookie: cookie },
    })
    assert.equal(invRes.status, 201)
    const { code } = (await invRes.json()) as { code: string }
    const familyDump = JSON.stringify(db.prepare('SELECT * FROM invite_codes').all())
    assert.equal(familyDump.includes(code), false, 'plaintext family invite must not be stored')
    const hashRow = db.prepare('SELECT code_hash, household_id FROM invite_codes WHERE household_id = ?').get(
      sender.user.householdId,
    ) as { code_hash: string; household_id: string }
    assert.equal(hashRow.code_hash, hashInviteCode(code, pepper))
    assert.equal(hashRow.household_id, sender.user.householdId)

    const join = await fetch(baseUrl + '/api/auth/join-family', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        inviteCode: code,
        email: 'family.hash.member@example.com',
        password: 'FamilyPassword123!',
        displayName: 'Nanay',
      }),
    })
    assert.equal(join.status, 201)

    const reuse = await fetch(baseUrl + '/api/auth/join-family', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        inviteCode: code,
        email: 'family.hash.other@example.com',
        password: 'FamilyPassword123!',
        displayName: 'Kuya',
      }),
    })
    assert.equal(reuse.status, 400)
  })
})

describe('Atomic household and account caps', () => {
  it('enforces the default 30-pair / 60-account ceiling', async () => {
    const created = createApp({
      dbPath: ':memory:',
      sessionSecret: SESSION_SECRET,
      nodeEnv: 'test',
      admissionOpen: true,
      admissionMaxPairs: 30,
      admissionMaxAccounts: 60,
      authRateLimitMax: 200,
    })
    const { server, baseUrl } = await listen(created.app)
    try {
      for (let i = 0; i < 30; i++) {
        const invite = createAdmissionInvite(created.db, created.config.inviteCodePepper)
        const res = await fetch(baseUrl + '/api/auth/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(
            registerBody(`pair.${i}@example.com`, { admissionInviteCode: invite.code, familyName: 'Pair ' + i }),
          ),
        })
        assert.equal(res.status, 201, 'pair ' + i + ' should register')
      }
      assert.equal(countHouseholds(created.db), 30)
      assert.equal(countAccounts(created.db), 30)

      const extraInvite = createAdmissionInvite(created.db, created.config.inviteCodePepper)
      const blocked = await fetch(baseUrl + '/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(registerBody('pair.overflow@example.com', { admissionInviteCode: extraInvite.code })),
      })
      assert.equal(blocked.status, 403)
      assert.equal(((await blocked.json()) as { error: string }).error, ADMISSION_PAIR_CAP_MESSAGE)
      const unused = created.db.prepare('SELECT used_at FROM admission_invites WHERE id = ?').get(extraInvite.id) as {
        used_at: string | null
      }
      assert.equal(unused.used_at, null, 'failed cap check must not consume the invite')

      const senders = created.db.prepare("SELECT id, household_id FROM users WHERE role = 'sender'").all() as Array<{
        id: string
        household_id: string
      }>
      for (let i = 0; i < 30; i++) {
        const sender = senders[i]!
        const code = 'PADALA-T' + String(i).padStart(3, '0')
        created.db
          .prepare(
            `INSERT INTO invite_codes (id, code_hash, household_id, created_by, expires_at)
             VALUES (?, ?, ?, ?, ?)`,
          )
          .run(
            'inv-cap-' + i,
            hashInviteCode(code, created.config.inviteCodePepper),
            sender.household_id,
            sender.id,
            new Date(Date.now() + 60_000).toISOString(),
          )
        const join = await fetch(baseUrl + '/api/auth/join-family', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            inviteCode: code,
            email: `family.${i}@example.com`,
            password: 'FamilyPassword123!',
            displayName: 'Family ' + i,
          }),
        })
        assert.equal(join.status, 201, 'family join ' + i + ' should succeed')
      }
      assert.equal(countAccounts(created.db), 60)

      const overflowSender = senders[0]!
      created.db
        .prepare(
          `INSERT INTO invite_codes (id, code_hash, household_id, created_by, expires_at)
           VALUES (?, ?, ?, ?, ?)`,
        )
        .run(
          'inv-cap-overflow',
          hashInviteCode('PADALA-ZZZZ', created.config.inviteCodePepper),
          overflowSender.household_id,
          overflowSender.id,
          new Date(Date.now() + 60_000).toISOString(),
        )
      const accountBlocked = await fetch(baseUrl + '/api/auth/join-family', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          inviteCode: 'PADALA-ZZZZ',
          email: 'family.overflow@example.com',
          password: 'FamilyPassword123!',
          displayName: 'Overflow',
        }),
      })
      assert.equal(accountBlocked.status, 403)
      assert.equal(((await accountBlocked.json()) as { error: string }).error, ADMISSION_ACCOUNT_CAP_MESSAGE)
    } finally {
      await closeServer(server)
      created.db.close()
    }
  })

  it('serializes concurrent sign-ups with BEGIN IMMEDIATE so the pair cap cannot be exceeded', async () => {
    const dbPath = path.join(os.tmpdir(), `padala-cap-race-${Date.now()}.db`)
    const created = createApp({
      dbPath,
      sessionSecret: SESSION_SECRET,
      nodeEnv: 'test',
      admissionOpen: true,
      admissionMaxPairs: 1,
      admissionMaxAccounts: 2,
      authRateLimitMax: 50,
    })
    const { server, baseUrl } = await listen(created.app)
    try {
      const invites = Array.from({ length: 6 }, () => createAdmissionInvite(created.db, created.config.inviteCodePepper))
      const results = await Promise.all(
        invites.map((invite, i) =>
          fetch(baseUrl + '/api/auth/register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(registerBody(`race.${i}@example.com`, { admissionInviteCode: invite.code })),
          }),
        ),
      )
      const statuses = results.map((r) => r.status)
      assert.equal(statuses.filter((s) => s === 201).length, 1)
      assert.equal(statuses.filter((s) => s === 403).length, 5)
      assert.equal(countHouseholds(created.db), 1)
      assert.equal(countAccounts(created.db), 1)
    } finally {
      await closeServer(server)
      created.db.close()
      fs.rmSync(dbPath, { force: true })
      fs.rmSync(dbPath + '-wal', { force: true })
      fs.rmSync(dbPath + '-shm', { force: true })
    }
  })

  it('lets only one of two SQLite connections insert the last remaining pair slot', () => {
    const dbPath = path.join(os.tmpdir(), `padala-imm-${Date.now()}.db`)
    const db1 = initDatabase(dbPath, SESSION_SECRET)
    const db2 = new DatabaseSync(dbPath)
    db2.exec('PRAGMA busy_timeout = 5000;')
    db2.exec('PRAGMA foreign_keys = ON;')
    try {
      const insertHousehold = (db: DatabaseSync, id: string) => {
        withImmediateTransaction(db, () => {
          const n = (db.prepare('SELECT COUNT(*) AS n FROM households').get() as { n: number }).n
          if (n >= 1) throw new Error('cap')
          db.prepare(
            `INSERT INTO households (id, name, currency, split_bills, split_savings, split_allowance, alert_enabled, alert_currency, alert_threshold, digest_lang, plan, created_at)
             VALUES (?, 'Race', 'USD', 50, 20, 30, 1, 'USD', 59.5, 'en', 'free', ?)`,
          ).run(id, new Date().toISOString())
        })
      }
      insertHousehold(db1, 'hh-first')
      assert.throws(() => insertHousehold(db2, 'hh-second'))
      assert.equal(countHouseholds(db1), 1)
    } finally {
      db1.close()
      db2.close()
      fs.rmSync(dbPath, { force: true })
      fs.rmSync(dbPath + '-wal', { force: true })
      fs.rmSync(dbPath + '-shm', { force: true })
    }
  })
})

describe('Per-IP admission rate limiting', () => {
  let server: Server
  let baseUrl: string
  let dbClose: () => void

  before(async () => {
    const { app, db } = createApp({
      dbPath: ':memory:',
      sessionSecret: SESSION_SECRET,
      nodeEnv: 'test',
      admissionOpen: true,
      authRateLimitMax: 3,
      authRateLimitWindowMs: 60_000,
    })
    dbClose = () => db.close()
    ;({ server, baseUrl } = await listen(app))
  })

  after(async () => {
    await closeServer(server)
    dbClose()
  })

  it('returns 429 on repeated register, join, and login attempts from the same IP', async () => {
    let registerLimited = false
    for (let i = 0; i < 6; i++) {
      const res = await fetch(baseUrl + '/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(registerBody(`rate.reg.${i}@example.com`, { admissionInviteCode: 'ADMIT-NOTAREALCODE' })),
      })
      if (res.status === 429) {
        registerLimited = true
        assert.ok(res.headers.get('retry-after'))
        break
      }
    }
    assert.equal(registerLimited, true)

    let joinLimited = false
    for (let i = 0; i < 6; i++) {
      const res = await fetch(baseUrl + '/api/auth/join-family', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          inviteCode: 'PADALA-7X9K',
          email: `rate.join.${i}@example.com`,
          password: 'FamilyPassword123!',
          displayName: 'Nanay',
        }),
      })
      if (res.status === 429) {
        joinLimited = true
        break
      }
    }
    assert.equal(joinLimited, true)

    let loginLimited = false
    for (let i = 0; i < 6; i++) {
      const res = await fetch(baseUrl + '/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'nobody@example.com', password: 'WrongPassword!' }),
      })
      if (res.status === 429) {
        loginLimited = true
        break
      }
    }
    assert.equal(loginLimited, true)
  })
})

describe('Proof-link and shared-device session isolation stay intact', () => {
  let server: Server
  let baseUrl: string
  let db: DatabaseSync
  let pepper: string
  let dbClose: () => void

  before(async () => {
    const created = createApp({
      dbPath: ':memory:',
      sessionSecret: SESSION_SECRET,
      nodeEnv: 'test',
      admissionOpen: true,
      authRateLimitMax: 80,
    })
    db = created.db
    pepper = created.config.inviteCodePepper
    dbClose = () => db.close()
    ;({ server, baseUrl } = await listen(created.app))
  })

  after(async () => {
    await closeServer(server)
    dbClose()
  })

  it('keeps two cookies on one device isolated and still serves public verify snapshots', async () => {
    const inviteA = createAdmissionInvite(db, pepper)
    const inviteB = createAdmissionInvite(db, pepper)
    const regA = await fetch(baseUrl + '/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(registerBody('device.a@example.com', { admissionInviteCode: inviteA.code, familyName: 'Family A' })),
    })
    const regB = await fetch(baseUrl + '/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(registerBody('device.b@example.com', { admissionInviteCode: inviteB.code, familyName: 'Family B' })),
    })
    assert.equal(regA.status, 201)
    assert.equal(regB.status, 201)
    const cookieA = extractCookie(regA)
    const cookieB = extractCookie(regB)
    const bodyA = (await regA.json()) as { user: { householdId: string } }
    const bodyB = (await regB.json()) as { user: { householdId: string } }
    assert.notEqual(bodyA.user.householdId, bodyB.user.householdId)

    const meA = (await (await fetch(baseUrl + '/api/auth/me', { headers: { Cookie: cookieA } })).json()) as {
      user: { email: string; householdId: string }
      state: { household: { name: string } }
    }
    const meB = (await (await fetch(baseUrl + '/api/auth/me', { headers: { Cookie: cookieB } })).json()) as {
      user: { email: string; householdId: string }
      state: { household: { name: string } }
    }
    assert.equal(meA.user.email, 'device.a@example.com')
    assert.equal(meB.user.email, 'device.b@example.com')
    assert.equal(meA.state.household.name, 'Family A')
    assert.equal(meB.state.household.name, 'Family B')

    const cross = await fetch(baseUrl + '/api/households/' + bodyA.user.householdId + '/state', {
      headers: { Cookie: cookieB },
    })
    assert.equal(cross.status, 403)

    const rem = await fetch(baseUrl + '/api/remittances', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieA },
      body: JSON.stringify({
        date: '2026-12-22',
        provider: 'Wise',
        sourceAmount: 200,
        sourceCurrency: 'USD',
        fxRate: 58.4,
        fee: 3,
        phpReceived: 11620,
      }),
    })
    assert.equal(rem.status, 201)

    const snapRes = await fetch(baseUrl + '/api/digest/snapshot', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieA },
      body: JSON.stringify({ lang: 'en' }),
    })
    assert.equal(snapRes.status, 201)
    const snap = (await snapRes.json()) as { id: string; verifyUrl: string }
    assert.equal(snap.verifyUrl, '/verify/' + snap.id)

    const verify = await fetch(baseUrl + '/api/verify/' + snap.id)
    assert.equal(verify.status, 200)
    const verified = (await verify.json()) as { verified: boolean; payload: { familyName: string; totalReceivedPhp: number } }
    assert.equal(verified.verified, true)
    assert.equal(verified.payload.familyName, 'Family A')
    assert.equal(verified.payload.totalReceivedPhp, 11620)

    const otherVerifyLeak = await fetch(baseUrl + '/api/household/state', { headers: { Cookie: cookieB } })
    const otherState = (await otherVerifyLeak.json()) as { padalas: unknown[] }
    assert.equal(otherState.padalas.length, 0)
  })
})

describe('Legacy plaintext family invites migrate to hashes', () => {
  it('rehashes existing PADALA codes so previously issued unused invites still redeem', () => {
    const dbPath = path.join(os.tmpdir(), `padala-legacy-invite-${Date.now()}.db`)
    const raw = new DatabaseSync(dbPath)
    raw.exec(`
      CREATE TABLE households (
        id TEXT PRIMARY KEY, name TEXT NOT NULL, currency TEXT NOT NULL DEFAULT 'USD',
        split_bills INTEGER NOT NULL DEFAULT 50, split_savings INTEGER NOT NULL DEFAULT 20,
        split_allowance INTEGER NOT NULL DEFAULT 30, alert_enabled INTEGER NOT NULL DEFAULT 1,
        alert_currency TEXT NOT NULL DEFAULT 'USD', alert_threshold REAL NOT NULL DEFAULT 59.5,
        digest_lang TEXT NOT NULL DEFAULT 'en', plan TEXT NOT NULL DEFAULT 'free', created_at TEXT NOT NULL
      );
      CREATE TABLE users (
        id TEXT PRIMARY KEY, household_id TEXT NOT NULL, email TEXT NOT NULL UNIQUE, display_name TEXT NOT NULL,
        role TEXT NOT NULL, password_hash TEXT NOT NULL, password_salt TEXT NOT NULL, created_at TEXT NOT NULL
      );
      CREATE TABLE invite_codes (
        code TEXT PRIMARY KEY, household_id TEXT NOT NULL, created_by TEXT NOT NULL,
        expires_at TEXT NOT NULL, used_at TEXT, used_by TEXT
      );
    `)
    const now = new Date().toISOString()
    const { hash, salt } = hashPassword('StrongPassword123!')
    raw.prepare(
      `INSERT INTO households (id, name, currency, split_bills, split_savings, split_allowance, alert_enabled, alert_currency, alert_threshold, digest_lang, plan, created_at)
       VALUES ('hh-legacy', 'Legacy', 'USD', 50, 20, 30, 1, 'USD', 59.5, 'en', 'free', ?)`,
    ).run(now)
    raw.prepare(
      `INSERT INTO users (id, household_id, email, display_name, role, password_hash, password_salt, created_at)
       VALUES ('u-legacy', 'hh-legacy', 'legacy.sender@example.com', 'Legacy', 'sender', ?, ?, ?)`,
    ).run(hash, salt, now)
    raw.prepare(
      `INSERT INTO invite_codes (code, household_id, created_by, expires_at) VALUES ('PADALA-LEG1', 'hh-legacy', 'u-legacy', ?)`,
    ).run(new Date(Date.now() + 60_000).toISOString())
    raw.close()

    const migrated = initDatabase(dbPath, SESSION_SECRET)
    try {
      const cols = (migrated.prepare('PRAGMA table_info(invite_codes)').all() as Array<{ name: string }>).map((c) => c.name)
      assert.equal(cols.includes('code'), false)
      assert.equal(cols.includes('code_hash'), true)
      const dump = JSON.stringify(migrated.prepare('SELECT * FROM invite_codes').all())
      assert.equal(dump.includes('PADALA-LEG1'), false)
      const row = migrated.prepare('SELECT code_hash FROM invite_codes').get() as { code_hash: string }
      assert.equal(row.code_hash, hashInviteCode('PADALA-LEG1', SESSION_SECRET))
    } finally {
      migrated.close()
      fs.rmSync(dbPath, { force: true })
      fs.rmSync(dbPath + '-wal', { force: true })
      fs.rmSync(dbPath + '-shm', { force: true })
    }
  })
})
