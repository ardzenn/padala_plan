import crypto from 'node:crypto'
import path from 'node:path'
import {
  ADMISSION_MAX_ACCOUNTS_CEILING,
  ADMISSION_MAX_PAIRS_CEILING,
  DEFAULT_ADMISSION_INVITE_TTL_MS,
  DEFAULT_ADMISSION_MAX_ACCOUNTS,
  DEFAULT_ADMISSION_MAX_PAIRS,
  clampPositiveInt,
  parseAdmissionOpen,
} from './admission.ts'

export interface ServerConfig {
  port: number
  host: string
  dbPath: string
  sessionSecret: string
  tombstoneSecret: string
  isDevSecret: boolean
  nodeEnv: string
  corsOrigins: string[]
  openaiApiKey: string | null
  paymongoSecretKey: string | null
  paymongoWebhookSecret: string | null
  stripeSecretKey: string | null
  stripeWebhookSecret: string | null
  authRateLimitMax: number
  authRateLimitWindowMs: number
  admissionOpen: boolean
  admissionMaxPairs: number
  admissionMaxAccounts: number
  admissionInviteTtlMs: number
  inviteCodePepper: string
}

const DEFAULT_CORS_ORIGINS = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:4331',
  'http://127.0.0.1:4331',
  'http://localhost:4173',
  'http://127.0.0.1:4173',
  'capacitor://localhost',
  'http://localhost',
  'https://localhost',
  'https://padalaplan-production.up.railway.app',
]

export function loadConfig(overrides: Partial<ServerConfig> = {}): ServerConfig {
  const envSecret = process.env.SESSION_SECRET?.trim()
  const isDevSecret = !envSecret
  const sessionSecret = envSecret || crypto.randomBytes(32).toString('hex')

  if (isDevSecret && process.env.NODE_ENV !== 'test') {
    console.warn(
      '[PadalaPlan] SESSION_SECRET is not set — generated an ephemeral local dev secret. Set SESSION_SECRET in .env for persistent sessions.',
    )
  }

  const extraOrigins = (process.env.CORS_ORIGINS ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)

  const config: ServerConfig = {
    port: Number(process.env.PORT ?? 4331),
    host: process.env.HOST ?? (process.env.NODE_ENV === 'production' ? '0.0.0.0' : '127.0.0.1'),
    dbPath: process.env.PADALA_DB_PATH ?? process.env.DB_PATH ?? path.resolve(process.cwd(), 'data', 'padalaplan.db'),
    sessionSecret,
    tombstoneSecret: process.env.TOMBSTONE_SECRET?.trim() || sessionSecret,
    isDevSecret,
    nodeEnv: process.env.NODE_ENV ?? 'development',
    corsOrigins: Array.from(new Set([...DEFAULT_CORS_ORIGINS, ...extraOrigins])),
    openaiApiKey: process.env.OPENAI_API_KEY?.trim() || null,
    paymongoSecretKey: process.env.PAYMONGO_SECRET_KEY?.trim() || null,
    paymongoWebhookSecret: process.env.PAYMONGO_WEBHOOK_SECRET?.trim() || null,
    stripeSecretKey: process.env.STRIPE_SECRET_KEY?.trim() || null,
    stripeWebhookSecret: process.env.STRIPE_WEBHOOK_SECRET?.trim() || null,
    authRateLimitMax: Number(process.env.AUTH_RATE_LIMIT_MAX ?? 20),
    authRateLimitWindowMs: Number(process.env.AUTH_RATE_LIMIT_WINDOW_MS ?? 60_000),
    admissionOpen: parseAdmissionOpen(process.env.ADMISSION_OPEN),
    admissionMaxPairs: clampPositiveInt(
      process.env.ADMISSION_MAX_PAIRS,
      DEFAULT_ADMISSION_MAX_PAIRS,
      1,
      ADMISSION_MAX_PAIRS_CEILING,
    ),
    admissionMaxAccounts: clampPositiveInt(
      process.env.ADMISSION_MAX_ACCOUNTS,
      DEFAULT_ADMISSION_MAX_ACCOUNTS,
      1,
      ADMISSION_MAX_ACCOUNTS_CEILING,
    ),
    admissionInviteTtlMs: clampPositiveInt(
      process.env.ADMISSION_INVITE_TTL_MS,
      DEFAULT_ADMISSION_INVITE_TTL_MS,
      60_000,
      90 * 24 * 60 * 60 * 1000,
    ),
    inviteCodePepper: process.env.INVITE_CODE_PEPPER?.trim() || sessionSecret,
    ...overrides,
  }

  if (overrides.admissionMaxPairs !== undefined) {
    config.admissionMaxPairs = clampPositiveInt(
      overrides.admissionMaxPairs,
      DEFAULT_ADMISSION_MAX_PAIRS,
      1,
      ADMISSION_MAX_PAIRS_CEILING,
    )
  }
  if (overrides.admissionMaxAccounts !== undefined) {
    config.admissionMaxAccounts = clampPositiveInt(
      overrides.admissionMaxAccounts,
      DEFAULT_ADMISSION_MAX_ACCOUNTS,
      1,
      ADMISSION_MAX_ACCOUNTS_CEILING,
    )
  }
  if (overrides.admissionOpen !== undefined) {
    config.admissionOpen = overrides.admissionOpen === true
  }
  if (!overrides.inviteCodePepper) {
    config.inviteCodePepper = process.env.INVITE_CODE_PEPPER?.trim() || config.sessionSecret
  }

  return config
}
