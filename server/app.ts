import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import express from 'express'
import type { NextFunction, Request, Response } from 'express'
import { z } from 'zod'
import { loadConfig } from './config.ts'
import type { ServerConfig } from './config.ts'
import { initDatabase, isProofLinkExpired, logActivity, proofLinkExpiresAt, seedDefaultBills } from './db.ts'
import type {
  ActivityLogRow,
  BillRow,
  DigestSnapshotRow,
  HouseholdRow,
  RemittanceRow,
  UserRow,
} from './db.ts'
import {
  AdmissionError,
  assertAccountCapacity,
  assertAdmissionOpen,
  assertPairCapacity,
  consumeAdmissionInvite,
  consumeFamilyInvite,
  familyInviteHashExists,
  insertFamilyInvite,
  listActiveFamilyInvites,
  requireRedeemableAdmissionInvite,
  requireRedeemableFamilyInvite,
  withImmediateTransaction,
} from './admission.ts'
import {
  SESSION_COOKIE_NAME,
  clearSessionCookie,
  createCorsMiddleware,
  createRateLimiter,
  generateInviteCode,
  hashPassword,
  parseCookies,
  securityHeaders,
  setSessionCookie,
  signSessionToken,
  verifyPassword,
  verifySessionToken,
  verifyWebhookSignature,
} from './security.ts'
import { analyzeWithOptionalOpenAI, buildServerDigest } from './smartAnalyzer.ts'
import { buildHouseholdCsv } from './csvExport.ts'
import { deleteAccountNow } from './accountDeletion.ts'
import { LEGAL_PATHS } from './legalConfig.ts'
import { renderLegalHtml } from './legalHtml.ts'

export interface AuthedUser {
  id: string
  householdId: string
  email: string
  displayName: string
  role: 'sender' | 'family'
}

interface AuthedRequest extends Request {
  user?: AuthedUser
  rawBody?: string
}

const loginSchema = z.object({
  email: z.string().trim().email().max(160),
  password: z.string().min(1).max(128),
})

const joinFamilySchema = z.object({
  inviteCode: z.string().trim().min(6).max(32),
  email: z.string().trim().email().max(160),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
  displayName: z.string().trim().min(1).max(80),
})

const remittanceSchema = z.object({
  id: z.string().trim().min(1).max(64).optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  provider: z.string().trim().min(1).max(60),
  sourceAmount: z.number().nonnegative().max(10_000_000),
  sourceCurrency: z.enum(['USD', 'AED', 'SAR', 'SGD', 'GBP', 'EUR', 'CAD', 'AUD', 'JPY', 'HKD', 'QAR', 'KWD', 'BHD', 'OMR', 'KRW', 'TWD', 'NZD', 'CHF', 'PHP']),
  fxRate: z.number().positive().max(10_000),
  fee: z.number().nonnegative().max(1_000_000).default(0),
  phpReceived: z.number().positive().max(100_000_000),
  reference: z.string().trim().max(80).optional(),
  note: z.string().trim().max(240).optional(),
  via: z.enum(['manual', 'receipt']).default('manual'),
  category: z.string().trim().max(80).optional(),
})

const splitSchema = z
  .object({
    bills: z.number().int().min(0).max(100),
    savings: z.number().int().min(0).max(100),
    allowance: z.number().int().min(0).max(100),
  })
  .refine((v) => v.bills + v.savings + v.allowance === 100, {
    message: 'Budget split percentages must sum to 100',
  })

const receiptImageSchema = z
  .string()
  .max(420_000, 'Receipt photo is too large (max ~300KB)')
  .refine((v) => v === '' || v.startsWith('data:image/'), {
    message: 'Receipt photo must be a valid image',
  })

const createBillSchema = z.object({
  bucket: z.enum(['bills', 'savings', 'allowance']),
  name: z.string().trim().min(1).max(100),
  amount: z.number().positive().max(50_000_000),
  paid: z.boolean().default(false),
  dueDay: z.number().int().min(1).max(31).nullable().optional(),
  paymentRef: z.string().trim().max(80).nullable().optional(),
  receiptImage: receiptImageSchema.nullable().optional(),
})

const patchBillSchema = z.object({
  bucket: z.enum(['bills', 'savings', 'allowance']).optional(),
  name: z.string().trim().min(1).max(100).optional(),
  amount: z.number().positive().max(50_000_000).optional(),
  paid: z.boolean().optional(),
  dueDay: z.number().int().min(1).max(31).nullable().optional(),
  paymentRef: z.string().trim().max(80).nullable().optional(),
  receiptImage: receiptImageSchema.nullable().optional(),
})

const alertsSchema = z.object({
  enabled: z.boolean().optional(),
  currency: z.enum(['USD', 'AED', 'SAR', 'SGD', 'GBP', 'EUR', 'CAD', 'AUD', 'JPY', 'HKD', 'QAR', 'KWD', 'BHD', 'OMR', 'KRW', 'TWD', 'NZD', 'CHF']).optional(),
  threshold: z.number().positive().max(500).optional(),
  senderCurrency: z.enum(['USD', 'AED', 'SAR', 'SGD', 'GBP', 'EUR', 'CAD', 'AUD', 'JPY', 'HKD', 'QAR', 'KWD', 'BHD', 'OMR', 'KRW', 'TWD', 'NZD', 'CHF']).optional(),
  digestLang: z.enum(['en', 'tl']).optional(),
  familyName: z.string().trim().min(1).max(80).optional(),
})

const initialBillSchema = z.object({
  id: z.string().trim().max(64).optional(),
  bucket: z.enum(['bills', 'savings', 'allowance']),
  name: z.string().trim().min(1).max(100),
  amount: z.number().nonnegative().max(50_000_000),
  paid: z.boolean().default(false),
  dueDay: z.number().int().min(1).max(31).nullable().optional(),
  paymentRef: z.string().trim().max(80).nullable().optional(),
  receiptImage: receiptImageSchema.nullable().optional(),
  paidBy: z.string().trim().max(80).nullable().optional(),
  paidAt: z.string().trim().max(40).nullable().optional(),
})

/** Local/demo data carried over from the device when a new OFW Sender signs up. */
const initialStateSchema = z.object({
  remittances: z.array(remittanceSchema).max(2000).default([]),
  bills: z.array(initialBillSchema).max(500).default([]),
  split: splitSchema.optional(),
  alerts: z
    .object({
      enabled: z.boolean().optional(),
      currency: z.enum(['USD', 'AED', 'SAR', 'SGD', 'GBP', 'EUR', 'CAD', 'AUD', 'JPY', 'HKD', 'QAR', 'KWD', 'BHD', 'OMR', 'KRW', 'TWD', 'NZD', 'CHF']).optional(),
      threshold: z.number().positive().max(500).optional(),
    })
    .optional(),
  digestLang: z.enum(['en', 'tl']).optional(),
})

const registerSchema = z.object({
  email: z.string().trim().email().max(160),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
  displayName: z.string().trim().min(1).max(80),
  familyName: z.string().trim().min(1).max(80).default('My Family'),
  currency: z.enum(['USD', 'AED', 'SAR', 'SGD', 'GBP', 'EUR', 'CAD', 'AUD', 'JPY', 'HKD', 'QAR', 'KWD', 'BHD', 'OMR', 'KRW', 'TWD', 'NZD', 'CHF']).default('USD'),
  admissionInviteCode: z.string().trim().min(6).max(64).optional(),
  initialState: initialStateSchema.optional(),
})

const snapshotSchema = z.object({
  lang: z.enum(['en', 'tl']).default('en'),
})

const analyzeSchema = z.object({
  text: z.string().trim().min(3).max(4000),
  rates: z.record(z.string(), z.number().positive()).optional(),
})

const checkoutSchema = z.object({
  planId: z.enum(['family_monthly', 'family_yearly']),
  provider: z.enum(['paymongo', 'stripe']).default('paymongo'),
})

const deleteAccountSchema = z.object({
  password: z.string().min(1).max(128),
  confirm: z.literal('DELETE'),
  acknowledgeHouseholdCascade: z.boolean().optional(),
})

export const BILLING_PLANS = [
  {
    id: 'free',
    name: 'Free Personal',
    pricePhp: 0,
    interval: 'forever',
    tagline: 'Everything one OFW sender needs privately on one device or synced with family.',
    features: [
      'Works on any phone or computer, even offline',
      'SMS & receipt reader with automatic fee check',
      'Bills, Savings & Family Allowance split',
      'Verified weekly summary links with receipt proof',
      'CSV export of padala, bills & monthly split',
      'Adjustable text size (85% to 150%)',
    ],
  },
  {
    id: 'family_monthly',
    name: 'OFW Family Plan (Monthly)',
    pricePhp: 199,
    interval: 'month',
    tagline: 'Planned paid tier to support PadalaPlan. Every feature below is free during the beta.',
    features: [
      'Everything in Free Personal',
      'Family invite codes for multi-device sync',
      'Multi-currency rate alerts (18 OFW corridors to PHP)',
      'Activity history of who logged or paid what',
      'CSV export of padala, bills & monthly split',
    ],
  },
  {
    id: 'family_yearly',
    name: 'OFW Family Plan (Yearly)',
    pricePhp: 1990,
    interval: 'year',
    savingsLabel: 'Save ₱398/yr (2 months free)',
    tagline: 'Planned yearly billing for the OFW Family Plan. Free during the beta.',
    features: [
      'Everything in OFW Family Plan (Monthly)',
      '2 months free compared to monthly billing',
      'CSV export of padala, bills & monthly split (any time range)',
    ],
  },
] as const

function formatPhpSimple(n: number): string {
  return '₱' + Math.round(n).toLocaleString('en-PH')
}

export function createApp(overrides: Partial<ServerConfig> = {}) {
  const config = loadConfig(overrides)
  const db = initDatabase(config.dbPath, config.inviteCodePepper)
  const app = express()
  const isProd = config.nodeEnv === 'production'

  // Railway terminates TLS at its edge; trust the first proxy hop so req.secure / req.ip are accurate.
  app.set('trust proxy', 1)
  app.disable('x-powered-by')
  app.use(securityHeaders)
  app.use(createCorsMiddleware(config.corsOrigins))
  app.use(
    express.json({
      limit: '8mb',
      verify: (req, _res, buf) => {
        ;(req as AuthedRequest).rawBody = buf.toString('utf8')
      },
    }),
  )

  const authRateLimit = createRateLimiter({
    windowMs: config.authRateLimitWindowMs,
    max: config.authRateLimitMax,
  })

  function loadAuthedUser(req: Request): AuthedUser | null {
    const cookies = parseCookies(req.headers.cookie)
    const token = cookies[SESSION_COOKIE_NAME]
    if (!token) return null
    const payload = verifySessionToken(token, config.sessionSecret)
    if (!payload) return null

    const row = db
      .prepare('SELECT id, household_id, email, display_name, role FROM users WHERE id = ? AND household_id = ?')
      .get(payload.uid, payload.hid) as
      | Pick<UserRow, 'id' | 'household_id' | 'email' | 'display_name' | 'role'>
      | undefined
    if (!row) return null
    return {
      id: row.id,
      householdId: row.household_id,
      email: row.email,
      displayName: row.display_name,
      role: row.role,
    }
  }

  function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
    const user = loadAuthedUser(req)
    if (!user) {
      res.status(401).json({ error: 'Authentication required' })
      return
    }
    req.user = user
    next()
  }

  function requireSender(req: AuthedRequest, res: Response, next: NextFunction): void {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required' })
      return
    }
    if (req.user.role !== 'sender') {
      res.status(403).json({ error: 'Only the OFW sender can perform this action' })
      return
    }
    next()
  }

  function mapBillRow(b: BillRow) {
    return {
      id: b.id,
      bucket: b.bucket,
      name: b.name,
      amount: b.amount,
      paid: b.paid === 1,
      dueDay: b.due_day ?? undefined,
      paymentRef: b.payment_ref ?? undefined,
      receiptImage: b.receipt_image ?? undefined,
      paidBy: b.paid_by ?? undefined,
      paidAt: b.paid_at ?? undefined,
    }
  }

  function formatHouseholdState(householdId: string, role: 'sender' | 'family') {
    const hh = db.prepare('SELECT * FROM households WHERE id = ?').get(householdId) as HouseholdRow | undefined
    if (!hh) return null

    const padalas = (
      db
        .prepare('SELECT * FROM remittances WHERE household_id = ? ORDER BY date DESC, created_at DESC')
        .all(householdId) as unknown as RemittanceRow[]
    ).map((r) => ({
      id: r.id,
      date: r.date,
      provider: r.provider,
      sourceAmount: r.source_amount,
      sourceCurrency: r.source_currency,
      fxRate: r.fx_rate,
      fee: r.fee,
      phpReceived: r.php_received,
      reference: r.reference ?? undefined,
      note: r.note ?? undefined,
      via: (r.via === 'receipt' ? 'receipt' : 'manual') as 'manual' | 'receipt',
      category: r.category ?? undefined,
    }))

    const items = (
      db
        .prepare('SELECT * FROM bills WHERE household_id = ? ORDER BY sort_order ASC, id ASC')
        .all(householdId) as unknown as BillRow[]
    ).map(mapBillRow)

    const members = db
      .prepare('SELECT id, display_name, role, created_at FROM users WHERE household_id = ? ORDER BY created_at ASC')
      .all(householdId) as Array<{ id: string; display_name: string; role: string; created_at: string }>

    const activeInvites = role === 'sender' ? listActiveFamilyInvites(db, householdId, new Date().toISOString()) : []

    const activity = (
      db
        .prepare('SELECT * FROM activity_log WHERE household_id = ? ORDER BY created_at DESC LIMIT 30')
        .all(householdId) as unknown as ActivityLogRow[]
    ).map((a) => ({
      id: a.id,
      actorName: a.actor_name,
      actorRole: a.actor_role,
      action: a.action,
      summary: a.summary,
      createdAt: a.created_at,
    }))

    return {
      household: {
        id: hh.id,
        name: hh.name,
        currency: hh.currency,
        digestLang: hh.digest_lang,
        plan: hh.plan,
      },
      split: {
        bills: hh.split_bills,
        savings: hh.split_savings,
        allowance: hh.split_allowance,
      },
      alert: {
        enabled: hh.alert_enabled === 1,
        currency: hh.alert_currency,
        threshold: hh.alert_threshold,
      },
      padalas,
      items,
      members: members.map((m) => ({
        id: m.id,
        displayName: m.display_name,
        role: m.role,
      })),
      activeInvites,
      activity,
    }
  }

  /* ---------------- Health ---------------- */
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'padalaplan-server', aiMode: config.openaiApiKey ? 'gpt-6.3-astra' : 'local' })
  })

  app.get('/api/admission', (_req, res) => {
    res.json({
      open: config.admissionOpen,
      inviteRequired: true,
    })
  })

  /* ---------------- Auth ---------------- */
  app.post('/api/auth/register', authRateLimit, (req, res) => {
    const parsed = registerSchema.safeParse(req.body)
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid input' })
      return
    }
    const { email, password, displayName, familyName, currency, initialState, admissionInviteCode } = parsed.data
    const normalizedEmail = email.toLowerCase()

    try {
      assertAdmissionOpen(config.admissionOpen)
    } catch (err) {
      if (err instanceof AdmissionError) {
        res.status(err.status).json({ error: err.message })
        return
      }
      throw err
    }

    const householdId = 'hh-' + crypto.randomUUID()
    const userId = 'u-' + crypto.randomUUID()
    const now = new Date().toISOString()
    const { hash, salt } = hashPassword(password)

    try {
      withImmediateTransaction(db, () => {
        assertAdmissionOpen(config.admissionOpen)
        const invite = requireRedeemableAdmissionInvite(db, admissionInviteCode, config.inviteCodePepper, now)
        const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(normalizedEmail)
        if (existing) {
          throw new AdmissionError(409, 'An account with that email already exists')
        }
        assertPairCapacity(db, config.admissionMaxPairs)
        assertAccountCapacity(db, config.admissionMaxAccounts)

        const split = initialState?.split ?? { bills: 50, savings: 20, allowance: 30 }
        const alert = initialState?.alerts
        db.prepare(
          `INSERT INTO households (id, name, currency, split_bills, split_savings, split_allowance, alert_enabled, alert_currency, alert_threshold, digest_lang, plan, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'free', ?)`,
        ).run(
          householdId,
          familyName,
          currency,
          split.bills,
          split.savings,
          split.allowance,
          alert?.enabled === undefined ? 1 : alert.enabled ? 1 : 0,
          alert?.currency ?? currency,
          alert?.threshold ?? 59.5,
          initialState?.digestLang ?? 'en',
          now,
        )

        db.prepare(
          `INSERT INTO users (id, household_id, email, display_name, role, password_hash, password_salt, created_at)
           VALUES (?, ?, ?, ?, 'sender', ?, ?, ?)`,
        ).run(userId, householdId, normalizedEmail, displayName, hash, salt, now)

        consumeAdmissionInvite(db, invite.id, householdId, now)

        if (initialState) {
          // Carry over the exact entries the user made locally instead of seeding sample bills.
          const insertRem = db.prepare(
            `INSERT INTO remittances (id, household_id, date, provider, source_amount, source_currency, fx_rate, fee, php_received, reference, note, via, category, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          )
          initialState.remittances.forEach((rm, idx) => {
            // Fresh server ids: client ids (e.g. demo seeds) could collide across households.
            const createdAt = new Date(Date.parse(now) + idx).toISOString()
            insertRem.run(
              'p-' + crypto.randomUUID().slice(0, 12),
              householdId,
              rm.date,
              rm.provider,
              rm.sourceAmount,
              rm.sourceCurrency,
              rm.fxRate,
              rm.fee,
              rm.phpReceived,
              rm.reference ?? null,
              rm.note ?? null,
              rm.via,
              rm.category ?? null,
              createdAt,
            )
          })
          const insertBill = db.prepare(
            `INSERT INTO bills (id, household_id, bucket, name, amount, paid, due_day, sort_order, payment_ref, receipt_image, paid_by, paid_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          )
          initialState.bills.forEach((b, idx) => {
            insertBill.run(
              'b-' + crypto.randomUUID().slice(0, 12),
              householdId,
              b.bucket,
              b.name,
              b.amount,
              b.paid ? 1 : 0,
              b.dueDay ?? null,
              idx,
              b.paymentRef || null,
              b.receiptImage || null,
              b.paid ? (b.paidBy ?? null) : null,
              b.paid ? (b.paidAt ?? null) : null,
            )
          })
        } else {
          seedDefaultBills(db, householdId)
        }
        logActivity(db, householdId, displayName, 'sender', 'household_created', `Created household "${familyName}"`)
        if (initialState) {
          logActivity(
            db,
            householdId,
            displayName,
            'sender',
            'local_data_carried_over',
            `Carried over ${initialState.remittances.length} padala and ${initialState.bills.length} budget entries from this device`,
          )
        }
      })
    } catch (err) {
      if (err instanceof AdmissionError) {
        res.status(err.status).json({ error: err.message })
        return
      }
      throw err
    }

    const token = signSessionToken({ uid: userId, hid: householdId, role: 'sender' }, config.sessionSecret)
    setSessionCookie(res, token, req, isProd)

    res.status(201).json({
      user: { id: userId, householdId, email: normalizedEmail, displayName, role: 'sender' },
      state: formatHouseholdState(householdId, 'sender'),
    })
  })

  app.post('/api/auth/login', authRateLimit, (req, res) => {
    const parsed = loginSchema.safeParse(req.body)
    if (!parsed.success) {
      res.status(400).json({ error: 'Valid email and password are required' })
      return
    }
    const normalizedEmail = parsed.data.email.toLowerCase()
    const row = db.prepare('SELECT * FROM users WHERE email = ?').get(normalizedEmail) as UserRow | undefined
    if (!row || !verifyPassword(parsed.data.password, row.password_hash, row.password_salt)) {
      res.status(401).json({ error: 'Invalid email or password' })
      return
    }

    const token = signSessionToken({ uid: row.id, hid: row.household_id, role: row.role }, config.sessionSecret)
    setSessionCookie(res, token, req, isProd)

    res.json({
      user: {
        id: row.id,
        householdId: row.household_id,
        email: row.email,
        displayName: row.display_name,
        role: row.role,
      },
      state: formatHouseholdState(row.household_id, row.role),
    })
  })

  app.post('/api/auth/logout', (req, res) => {
    clearSessionCookie(res, req, isProd)
    res.json({ ok: true })
  })

  app.post('/api/account/delete', authRateLimit, requireAuth, (req: AuthedRequest, res) => {
    const parsed = deleteAccountSchema.safeParse(req.body)
    if (!parsed.success) {
      res.status(400).json({ error: 'Password and DELETE confirmation are required' })
      return
    }
    const user = req.user!
    const row = db.prepare('SELECT * FROM users WHERE id = ? AND household_id = ?').get(user.id, user.householdId) as
      | UserRow
      | undefined
    if (!row || !verifyPassword(parsed.data.password, row.password_hash, row.password_salt)) {
      res.status(401).json({ error: 'Invalid password' })
      return
    }
    if (row.role === 'sender' && parsed.data.acknowledgeHouseholdCascade !== true) {
      res.status(400).json({
        error: 'Household owner deletion permanently deletes the entire household. Confirm the cascade warning to continue.',
      })
      return
    }

    const result = deleteAccountNow(db, config.tombstoneSecret, row)
    clearSessionCookie(res, req, isProd)
    res.json({
      ok: true,
      deleted: true,
      mode: result.mode,
      householdDeleted: result.householdDeleted,
      revokedProofLinks: result.revokedProofLinks,
    })
  })

  app.get('/api/auth/me', (req, res) => {
    const user = loadAuthedUser(req)
    if (!user) {
      res.json({ user: null })
      return
    }
    res.json({ user, state: formatHouseholdState(user.householdId, user.role) })
  })

  app.post('/api/auth/join-family', authRateLimit, (req, res) => {
    const parsed = joinFamilySchema.safeParse(req.body)
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid input' })
      return
    }

    const code = parsed.data.inviteCode.toUpperCase()
    const normalizedEmail = parsed.data.email.toLowerCase()
    const now = new Date().toISOString()

    try {
      assertAdmissionOpen(config.admissionOpen)
    } catch (err) {
      if (err instanceof AdmissionError) {
        res.status(err.status).json({ error: err.message })
        return
      }
      throw err
    }

    const userId = 'u-' + crypto.randomUUID()
    const { hash, salt } = hashPassword(parsed.data.password)
    let householdId = ''

    try {
      householdId = withImmediateTransaction(db, () => {
        assertAdmissionOpen(config.admissionOpen)
        const invite = requireRedeemableFamilyInvite(db, code, config.inviteCodePepper, now)
        const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(normalizedEmail)
        if (existing) {
          throw new AdmissionError(409, 'An account with that email already exists')
        }
        assertAccountCapacity(db, config.admissionMaxAccounts)

        db.prepare(
          `INSERT INTO users (id, household_id, email, display_name, role, password_hash, password_salt, created_at)
           VALUES (?, ?, ?, ?, 'family', ?, ?, ?)`,
        ).run(userId, invite.household_id, normalizedEmail, parsed.data.displayName, hash, salt, now)

        consumeFamilyInvite(db, invite.id, userId, now)
        logActivity(
          db,
          invite.household_id,
          parsed.data.displayName,
          'family',
          'member_joined',
          `${parsed.data.displayName} joined the family household`,
        )
        return invite.household_id
      })
    } catch (err) {
      if (err instanceof AdmissionError) {
        res.status(err.status).json({ error: err.message })
        return
      }
      throw err
    }

    const token = signSessionToken({ uid: userId, hid: householdId, role: 'family' }, config.sessionSecret)
    setSessionCookie(res, token, req, isProd)

    res.status(201).json({
      user: {
        id: userId,
        householdId,
        email: normalizedEmail,
        displayName: parsed.data.displayName,
        role: 'family',
      },
      state: formatHouseholdState(householdId, 'family'),
    })
  })

  /* ---------------- Household & Sync ---------------- */
  app.post('/api/household/invite', authRateLimit, requireAuth, requireSender, (req: AuthedRequest, res) => {
    const user = req.user!
    let code = generateInviteCode()
    for (let i = 0; i < 5; i++) {
      if (!familyInviteHashExists(db, config.inviteCodePepper, code)) break
      code = generateInviteCode()
    }
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()
    const inserted = insertFamilyInvite(db, config.inviteCodePepper, {
      householdId: user.householdId,
      createdBy: user.id,
      code,
      expiresAt,
    })
    res.status(201).json({ id: inserted.id, code, expiresAt })
  })

  app.get('/api/household/state', requireAuth, (req: AuthedRequest, res) => {
    const user = req.user!
    const state = formatHouseholdState(user.householdId, user.role)
    if (!state) {
      res.status(404).json({ error: 'Household not found' })
      return
    }
    res.json(state)
  })

  app.get('/api/households/:householdId/state', requireAuth, (req: AuthedRequest, res) => {
    const user = req.user!
    if (req.params.householdId !== user.householdId) {
      res.status(403).json({ error: 'Forbidden: cross-household access denied' })
      return
    }
    res.json(formatHouseholdState(user.householdId, user.role))
  })

  app.post('/api/remittances', requireAuth, requireSender, (req: AuthedRequest, res) => {
    const parsed = remittanceSchema.safeParse(req.body)
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid remittance' })
      return
    }
    const d = parsed.data
    const id = d.id || 'p-' + crypto.randomUUID().slice(0, 8)
    const now = new Date().toISOString()
    db.prepare(
      `INSERT INTO remittances (id, household_id, date, provider, source_amount, source_currency, fx_rate, fee, php_received, reference, note, via, category, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      req.user!.householdId,
      d.date,
      d.provider,
      d.sourceAmount,
      d.sourceCurrency,
      d.fxRate,
      d.fee,
      d.phpReceived,
      d.reference ?? null,
      d.note ?? null,
      d.via,
      d.category ?? null,
      now,
    )
    logActivity(
      db,
      req.user!.householdId,
      req.user!.displayName,
      req.user!.role,
      'remittance_added',
      `Logged ${formatPhpSimple(d.phpReceived)} padala via ${d.provider}`,
    )
    res.status(201).json({
      remittance: { ...d, id },
      state: formatHouseholdState(req.user!.householdId, req.user!.role),
    })
  })

  app.delete('/api/remittances/:id', requireAuth, requireSender, (req: AuthedRequest, res) => {
    const existing = db
      .prepare('SELECT provider, php_received FROM remittances WHERE id = ? AND household_id = ?')
      .get(String(req.params.id), req.user!.householdId) as { provider: string; php_received: number } | undefined
    if (!existing) {
      res.status(404).json({ error: 'Remittance not found' })
      return
    }
    db.prepare('DELETE FROM remittances WHERE id = ? AND household_id = ?').run(
      String(req.params.id),
      req.user!.householdId,
    )
    logActivity(
      db,
      req.user!.householdId,
      req.user!.displayName,
      req.user!.role,
      'remittance_deleted',
      `Removed ${formatPhpSimple(existing.php_received)} (${existing.provider}) entry`,
    )
    res.json({ ok: true, state: formatHouseholdState(req.user!.householdId, req.user!.role) })
  })

  app.put('/api/split', requireAuth, requireSender, (req: AuthedRequest, res) => {
    const parsed = splitSchema.safeParse(req.body)
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid split' })
      return
    }
    const { bills, savings, allowance } = parsed.data
    db.prepare('UPDATE households SET split_bills = ?, split_savings = ?, split_allowance = ? WHERE id = ?').run(
      bills,
      savings,
      allowance,
      req.user!.householdId,
    )
    logActivity(
      db,
      req.user!.householdId,
      req.user!.displayName,
      req.user!.role,
      'split_updated',
      `Updated monthly split to ${bills}% Bills / ${savings}% Savings / ${allowance}% Allowance`,
    )
    res.json({ split: { bills, savings, allowance }, state: formatHouseholdState(req.user!.householdId, req.user!.role) })
  })

  app.post('/api/bills', requireAuth, requireSender, (req: AuthedRequest, res) => {
    const parsed = createBillSchema.safeParse(req.body)
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid bill' })
      return
    }
    const d = parsed.data
    const id = 'b-' + crypto.randomUUID().slice(0, 8)
    const maxSort = db
      .prepare('SELECT COALESCE(MAX(sort_order), 0) AS m FROM bills WHERE household_id = ?')
      .get(req.user!.householdId) as { m: number }
    const paidBy = d.paid ? req.user!.displayName : null
    const paidAt = d.paid ? new Date().toISOString() : null
    db.prepare(
      `INSERT INTO bills (id, household_id, bucket, name, amount, paid, due_day, sort_order, payment_ref, receipt_image, paid_by, paid_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      req.user!.householdId,
      d.bucket,
      d.name,
      d.amount,
      d.paid ? 1 : 0,
      d.dueDay ?? null,
      (maxSort?.m ?? 0) + 1,
      d.paymentRef ?? null,
      d.receiptImage || null,
      paidBy,
      paidAt,
    )
    logActivity(
      db,
      req.user!.householdId,
      req.user!.displayName,
      req.user!.role,
      'bill_added',
      `Added "${d.name}" (${formatPhpSimple(d.amount)})`,
    )

    res.status(201).json({
      bill: {
        id,
        bucket: d.bucket,
        name: d.name,
        amount: d.amount,
        paid: d.paid,
        dueDay: d.dueDay ?? undefined,
        paymentRef: d.paymentRef ?? undefined,
        receiptImage: d.receiptImage || undefined,
        paidBy: paidBy ?? undefined,
        paidAt: paidAt ?? undefined,
      },
      state: formatHouseholdState(req.user!.householdId, req.user!.role),
    })
  })

  app.patch('/api/bills/:id', requireAuth, (req: AuthedRequest, res) => {
    const parsed = patchBillSchema.safeParse(req.body)
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid bill update' })
      return
    }
    const user = req.user!
    const existing = db
      .prepare('SELECT * FROM bills WHERE id = ? AND household_id = ?')
      .get(String(req.params.id), user.householdId) as BillRow | undefined
    if (!existing) {
      res.status(404).json({ error: 'Bill not found' })
      return
    }

    const d = parsed.data
    if (user.role === 'family') {
      if (d.name !== undefined || d.amount !== undefined || d.bucket !== undefined || d.dueDay !== undefined) {
        res.status(403).json({ error: 'Family members can only mark bills paid or attach receipt proof' })
        return
      }
    }

    const nextBucket = d.bucket ?? existing.bucket
    const nextName = d.name ?? existing.name
    const nextAmount = d.amount ?? existing.amount
    const nextPaid = d.paid !== undefined ? (d.paid ? 1 : 0) : existing.paid
    const nextDue = d.dueDay !== undefined ? d.dueDay : existing.due_day

    let nextRef = d.paymentRef !== undefined ? (d.paymentRef || null) : existing.payment_ref
    let nextReceipt = d.receiptImage !== undefined ? (d.receiptImage || null) : existing.receipt_image
    let nextPaidBy = existing.paid_by
    let nextPaidAt = existing.paid_at

    if (d.paid === true) {
      nextPaidBy = user.displayName
      nextPaidAt = new Date().toISOString()
    } else if (d.paid === false) {
      nextPaidBy = null
      nextPaidAt = null
      if (d.paymentRef === undefined) nextRef = null
      if (d.receiptImage === undefined) nextReceipt = null
    }

    db.prepare(
      `UPDATE bills
       SET bucket = ?, name = ?, amount = ?, paid = ?, due_day = ?, payment_ref = ?, receipt_image = ?, paid_by = ?, paid_at = ?
       WHERE id = ? AND household_id = ?`,
    ).run(
      nextBucket,
      nextName,
      nextAmount,
      nextPaid,
      nextDue,
      nextRef,
      nextReceipt,
      nextPaidBy,
      nextPaidAt,
      existing.id,
      user.householdId,
    )

    if (d.paid === true) {
      const refNote = nextRef ? ` (Ref: ${nextRef})` : ''
      const photoNote = nextReceipt ? ' with receipt photo' : ''
      logActivity(
        db,
        user.householdId,
        user.displayName,
        user.role,
        'bill_paid',
        `Marked "${nextName}" (${formatPhpSimple(nextAmount)}) paid${refNote}${photoNote}`,
      )
    } else if (d.paid === false) {
      logActivity(
        db,
        user.householdId,
        user.displayName,
        user.role,
        'bill_unpaid',
        `Marked "${nextName}" as unpaid`,
      )
    }

    res.json({
      bill: {
        id: existing.id,
        bucket: nextBucket,
        name: nextName,
        amount: nextAmount,
        paid: nextPaid === 1,
        dueDay: nextDue ?? undefined,
        paymentRef: nextRef ?? undefined,
        receiptImage: nextReceipt ?? undefined,
        paidBy: nextPaidBy ?? undefined,
        paidAt: nextPaidAt ?? undefined,
      },
      state: formatHouseholdState(user.householdId, user.role),
    })
  })

  app.delete('/api/bills/:id', requireAuth, requireSender, (req: AuthedRequest, res) => {
    const existing = db
      .prepare('SELECT name FROM bills WHERE id = ? AND household_id = ?')
      .get(String(req.params.id), req.user!.householdId) as { name: string } | undefined
    if (!existing) {
      res.status(404).json({ error: 'Bill not found' })
      return
    }
    db.prepare('DELETE FROM bills WHERE id = ? AND household_id = ?').run(String(req.params.id), req.user!.householdId)
    logActivity(
      db,
      req.user!.householdId,
      req.user!.displayName,
      req.user!.role,
      'bill_deleted',
      `Removed "${existing.name}"`,
    )
    res.json({ ok: true, state: formatHouseholdState(req.user!.householdId, req.user!.role) })
  })

  app.put('/api/alerts', requireAuth, requireSender, (req: AuthedRequest, res) => {
    const parsed = alertsSchema.safeParse(req.body)
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid alert settings' })
      return
    }
    const hh = db.prepare('SELECT * FROM households WHERE id = ?').get(req.user!.householdId) as HouseholdRow | undefined
    if (!hh) {
      res.status(404).json({ error: 'Household not found' })
      return
    }
    const d = parsed.data
    db.prepare(
      `UPDATE households
       SET alert_enabled = ?, alert_currency = ?, alert_threshold = ?, currency = ?, digest_lang = ?, name = ?
       WHERE id = ?`,
    ).run(
      d.enabled !== undefined ? (d.enabled ? 1 : 0) : hh.alert_enabled,
      d.currency ?? hh.alert_currency,
      d.threshold ?? hh.alert_threshold,
      d.senderCurrency ?? hh.currency,
      d.digestLang ?? hh.digest_lang,
      d.familyName ?? hh.name,
      hh.id,
    )
    res.json({ ok: true, state: formatHouseholdState(hh.id, req.user!.role) })
  })

  app.get('/api/digest', requireAuth, (req: AuthedRequest, res) => {
    const user = req.user!
    const langParam = req.query.lang === 'tl' ? 'tl' : 'en'
    const hh = db.prepare('SELECT * FROM households WHERE id = ?').get(user.householdId) as HouseholdRow | undefined
    if (!hh) {
      res.status(404).json({ error: 'Household not found' })
      return
    }
    const remittances = db
      .prepare('SELECT * FROM remittances WHERE household_id = ? ORDER BY date DESC')
      .all(user.householdId) as unknown as RemittanceRow[]
    const bills = db
      .prepare('SELECT * FROM bills WHERE household_id = ? ORDER BY sort_order ASC')
      .all(user.householdId) as unknown as BillRow[]

    res.json({
      lang: langParam,
      ...buildServerDigest(hh.name, remittances, bills, langParam),
    })
  })

  /* ---------------- CSV export (scoped to the signed-in household) ---------------- */
  app.get('/api/household/export.csv', requireAuth, (req: AuthedRequest, res) => {
    const user = req.user!
    const hh = db.prepare('SELECT * FROM households WHERE id = ?').get(user.householdId) as HouseholdRow | undefined
    if (!hh) {
      res.status(404).json({ error: 'Household not found' })
      return
    }
    const remittances = db
      .prepare('SELECT * FROM remittances WHERE household_id = ? ORDER BY date DESC, created_at DESC')
      .all(user.householdId) as unknown as RemittanceRow[]
    const bills = db
      .prepare('SELECT * FROM bills WHERE household_id = ? ORDER BY sort_order ASC, id ASC')
      .all(user.householdId) as unknown as BillRow[]

    const csv = buildHouseholdCsv({
      householdName: hh.name,
      currency: hh.currency,
      source: 'synced',
      remittances: remittances.map((r) => ({
        date: r.date,
        provider: r.provider,
        sourceAmount: r.source_amount,
        sourceCurrency: r.source_currency,
        fxRate: r.fx_rate,
        fee: r.fee,
        phpReceived: r.php_received,
        reference: r.reference,
        note: r.note,
        via: r.via,
      })),
      bills: bills.map((b) => ({
        bucket: b.bucket,
        name: b.name,
        amount: b.amount,
        paid: b.paid === 1,
        dueDay: b.due_day,
        paymentRef: b.payment_ref,
        receiptImage: b.receipt_image,
        paidBy: b.paid_by,
        paidAt: b.paid_at,
      })),
      split: { bills: hh.split_bills, savings: hh.split_savings, allowance: hh.split_allowance },
    })

    res.setHeader('Content-Type', 'text/csv; charset=utf-8')
    res.setHeader('Content-Disposition', 'attachment; filename="padalaplan-export.csv"')
    res.setHeader('Cache-Control', 'no-store')
    res.status(200).send(csv)
  })

  /* ---------------- Tamper-Proof Verified Weekly Digest Snapshots ---------------- */
  app.post('/api/digest/snapshot', requireAuth, (req: AuthedRequest, res) => {
    const parsed = snapshotSchema.safeParse(req.body ?? {})
    const lang = parsed.success ? parsed.data.lang : 'en'
    const user = req.user!
    const hh = db.prepare('SELECT * FROM households WHERE id = ?').get(user.householdId) as HouseholdRow | undefined
    if (!hh) {
      res.status(404).json({ error: 'Household not found' })
      return
    }

    const remittances = (
      db
        .prepare('SELECT * FROM remittances WHERE household_id = ? ORDER BY date DESC, created_at DESC')
        .all(user.householdId) as unknown as RemittanceRow[]
    ).map((r) => ({
      id: r.id,
      date: r.date,
      provider: r.provider,
      sourceAmount: r.source_amount,
      sourceCurrency: r.source_currency,
      fxRate: r.fx_rate,
      fee: r.fee,
      phpReceived: r.php_received,
      reference: r.reference ?? undefined,
    }))

    const bills = (
      db
        .prepare('SELECT * FROM bills WHERE household_id = ? ORDER BY sort_order ASC, id ASC')
        .all(user.householdId) as unknown as BillRow[]
    ).map(mapBillRow)

    const recentActivity = (
      db
        .prepare('SELECT * FROM activity_log WHERE household_id = ? ORDER BY created_at DESC LIMIT 15')
        .all(user.householdId) as unknown as ActivityLogRow[]
    ).map((a) => ({
      id: a.id,
      actorName: a.actor_name,
      actorRole: a.actor_role,
      action: a.action,
      summary: a.summary,
      createdAt: a.created_at,
    }))

    const totalReceivedPhp = remittances.reduce((s, r) => s + r.phpReceived, 0)
    const createdAt = new Date().toISOString()

    const payload = {
      version: 1,
      familyName: hh.name,
      currency: hh.currency,
      lang,
      createdBy: user.displayName,
      createdByRole: user.role,
      createdAt,
      totalReceivedPhp,
      split: {
        bills: hh.split_bills,
        savings: hh.split_savings,
        allowance: hh.split_allowance,
      },
      padalas: remittances,
      items: bills,
      activity: recentActivity,
    }

    const payloadJson = JSON.stringify(payload)
    const sha256Hash = crypto.createHash('sha256').update(payloadJson).digest('hex')
    const id = 'vrf-' + crypto.randomBytes(6).toString('hex')

    db.prepare(
      `INSERT INTO digest_snapshots (id, household_id, created_by, created_at, sha256_hash, payload_json, expires_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    ).run(id, user.householdId, user.displayName, createdAt, sha256Hash, payloadJson, proofLinkExpiresAt(createdAt))

    logActivity(
      db,
      user.householdId,
      user.displayName,
      user.role,
      'digest_created',
      `Created verified summary link (${id})`,
    )

    res.status(201).json({
      id,
      verifyUrl: '/verify/' + id,
      hash: sha256Hash,
      shortHash: sha256Hash.slice(0, 12).toUpperCase(),
      createdAt,
    })
  })

  app.get('/api/verify/:snapshotId', (req, res) => {
    const snapshotId = String(req.params.snapshotId || '').trim()
    if (!snapshotId || snapshotId.length > 64) {
      res.status(400).json({ error: 'Invalid verification ID' })
      return
    }
    const row = db
      .prepare('SELECT * FROM digest_snapshots WHERE id = ?')
      .get(snapshotId) as DigestSnapshotRow | undefined
    if (!row || isProofLinkExpired(row)) {
      res.status(404).json({ error: 'Verified summary not found' })
      return
    }
    const computedHash = crypto.createHash('sha256').update(row.payload_json).digest('hex')
    const verified = computedHash === row.sha256_hash
    res.json({
      id: row.id,
      verified,
      hash: row.sha256_hash,
      shortHash: row.sha256_hash.slice(0, 12).toUpperCase(),
      createdBy: row.created_by,
      createdAt: row.created_at,
      payload: JSON.parse(row.payload_json),
    })
  })

  /* ---------------- Server-Side AI Proxy ---------------- */
  app.post('/api/ai/analyze', async (req, res) => {
    const parsed = analyzeSchema.safeParse(req.body)
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid receipt text' })
      return
    }
    const result = await analyzeWithOptionalOpenAI(parsed.data.text, parsed.data.rates ?? {}, config.openaiApiKey)
    res.json(result)
  })

  /* ---------------- Billing Scaffolding ---------------- */
  app.get('/api/billing/plans', (_req, res) => {
    res.json({
      plans: BILLING_PLANS,
      providers: {
        paymongoConfigured: Boolean(config.paymongoSecretKey),
        stripeConfigured: Boolean(config.stripeSecretKey),
      },
    })
  })

  app.post('/api/billing/checkout', requireAuth, requireSender, (req: AuthedRequest, res) => {
    const parsed = checkoutSchema.safeParse(req.body)
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid checkout request' })
      return
    }
    const { planId, provider } = parsed.data
    const plan = BILLING_PLANS.find((p) => p.id === planId)
    if (!plan) {
      res.status(404).json({ error: 'Plan not found' })
      return
    }
    const configured = provider === 'paymongo' ? Boolean(config.paymongoSecretKey) : Boolean(config.stripeSecretKey)
    res.json({
      mode: configured ? 'live-ready' : 'local-preview',
      provider,
      plan,
      householdId: req.user!.householdId,
      message: configured
        ? `Ready to create ${provider} checkout session for ${plan.name}.`
        : `Local preview mode: add ${provider === 'paymongo' ? 'PAYMONGO_SECRET_KEY' : 'STRIPE_SECRET_KEY'} to .env to enable live checkout.`,
    })
  })

  app.post('/api/billing/webhook', (req: AuthedRequest, res) => {
    const provider = String(req.headers['x-billing-provider'] ?? 'paymongo').toLowerCase()
    const secret = provider === 'stripe' ? config.stripeWebhookSecret : config.paymongoWebhookSecret
    const sig = String(
      req.headers['paymongo-signature'] ?? req.headers['stripe-signature'] ?? req.headers['x-webhook-signature'] ?? '',
    )

    if (!secret) {
      res.status(503).json({
        error: 'Webhook secret not configured in server environment',
        hint: 'Set PAYMONGO_WEBHOOK_SECRET or STRIPE_WEBHOOK_SECRET in .env',
      })
      return
    }

    if (!verifyWebhookSignature(req.rawBody ?? '', sig, secret)) {
      res.status(401).json({ error: 'Invalid webhook signature' })
      return
    }

    res.json({ received: true, provider })
  })

  /* ---------------- Public compliance pages (no login; never redirect to landing) ---------------- */
  for (const legalPath of LEGAL_PATHS) {
    app.get(legalPath, (_req, res) => {
      const html = renderLegalHtml(legalPath)
      if (!html) {
        res.status(404).json({ error: 'Not found' })
        return
      }
      res.setHeader('Content-Type', 'text/html; charset=utf-8')
      res.setHeader('Cache-Control', 'no-cache')
      res.status(200).send(html)
    })
  }

  /* ---------------- Static SPA serving (when dist/ exists) ---------------- */
  const distDir = path.resolve(process.cwd(), 'dist')
  if (fs.existsSync(distDir)) {
    app.use(express.static(distDir))
    app.use((req, res, next) => {
      if (req.method !== 'GET' || req.path.startsWith('/api/')) {
        next()
        return
      }
      res.sendFile(path.join(distDir, 'index.html'))
    })
  }

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof AdmissionError) {
      res.status(err.status).json({ error: err.message })
      return
    }
    console.error('[PadalaPlan API error]', err)
    res.status(500).json({ error: 'Internal server error' })
  })

  return { app, db, config }
}
