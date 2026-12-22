import crypto from 'node:crypto'
import type { NextFunction, Request, Response } from 'express'

export const SESSION_COOKIE_NAME = 'padala_session'
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7 // 7 days

export interface SessionPayload {
  uid: string
  hid: string
  role: 'sender' | 'family'
  exp: number
}

export function hashPassword(password: string): { hash: string; salt: string } {
  const salt = crypto.randomBytes(16).toString('hex')
  const derived = crypto.scryptSync(password, salt, 64).toString('hex')
  return { hash: derived, salt }
}

export function verifyPassword(password: string, hash: string, salt: string): boolean {
  const derivedBuf = crypto.scryptSync(password, salt, 64)
  const expectedBuf = Buffer.from(hash, 'hex')
  if (derivedBuf.length !== expectedBuf.length) return false
  return crypto.timingSafeEqual(derivedBuf, expectedBuf)
}

export function signSessionToken(payload: Omit<SessionPayload, 'exp'>, secret: string): string {
  const full: SessionPayload = {
    ...payload,
    exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
  }
  const encoded = Buffer.from(JSON.stringify(full), 'utf8').toString('base64url')
  const sig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url')
  return encoded + '.' + sig
}

export function verifySessionToken(token: string, secret: string): SessionPayload | null {
  const parts = token.split('.')
  if (parts.length !== 2) return null
  const [encoded, sig] = parts
  if (!encoded || !sig) return null

  const expectedSig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url')
  const sigBuf = Buffer.from(sig, 'utf8')
  const expBuf = Buffer.from(expectedSig, 'utf8')
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionPayload
    if (!parsed.uid || !parsed.hid || (parsed.role !== 'sender' && parsed.role !== 'family')) return null
    if (typeof parsed.exp !== 'number' || parsed.exp < Math.floor(Date.now() / 1000)) return null
    return parsed
  } catch {
    return null
  }
}

export function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const out: Record<string, string> = {}
  if (!cookieHeader) return out
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=')
    if (idx <= 0) continue
    const k = part.slice(0, idx).trim()
    const v = part.slice(idx + 1).trim()
    if (k) out[k] = decodeURIComponent(v)
  }
  return out
}

/**
 * Origins used by the Capacitor native shells. Requests from these origins are
 * cross-site relative to the hosted API, so the session cookie must be
 * SameSite=None; Secure for the WebView to store and resend it.
 */
export const NATIVE_APP_ORIGINS = ['https://localhost', 'capacitor://localhost']

function firstHeaderValue(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return (value[0] ?? '').trim()
  return (value ?? '').split(',')[0]?.trim() ?? ''
}

/** True when the request reached us over HTTPS (directly or via a trusted proxy such as Railway). */
export function isSecureRequest(req: Request): boolean {
  if (req.secure) return true
  if (firstHeaderValue(req.headers['x-forwarded-proto']).toLowerCase() === 'https') return true
  return process.env.NODE_ENV === 'production'
}

/** True when the session cookie must be issued as SameSite=None; Secure. */
export function shouldUseCrossSiteCookie(req: Request, isProd: boolean): boolean {
  if (isProd) return true
  if (isSecureRequest(req)) return true
  const origin = typeof req.headers.origin === 'string' ? req.headers.origin : ''
  return NATIVE_APP_ORIGINS.includes(origin)
}

function sessionCookieAttributes(req: Request, isProd: boolean): string[] {
  if (shouldUseCrossSiteCookie(req, isProd)) {
    return ['HttpOnly', 'SameSite=None', 'Secure', 'Path=/']
  }
  // Plain HTTP local dev / automated tests: Lax without Secure so the cookie is accepted.
  return ['HttpOnly', 'SameSite=Lax', 'Path=/']
}

export function setSessionCookie(res: Response, token: string, req: Request, isProd: boolean): void {
  const attrs = [
    SESSION_COOKIE_NAME + '=' + encodeURIComponent(token),
    ...sessionCookieAttributes(req, isProd),
    'Max-Age=' + SESSION_TTL_SECONDS,
  ]
  res.setHeader('Set-Cookie', attrs.join('; '))
}

export function clearSessionCookie(res: Response, req: Request, isProd: boolean): void {
  // Clearing must use the same SameSite/Secure attributes the cookie was set with.
  const attrs = [
    SESSION_COOKIE_NAME + '=',
    ...sessionCookieAttributes(req, isProd),
    'Max-Age=0',
  ]
  res.setHeader('Set-Cookie', attrs.join('; '))
}

export function generateInviteCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  const bytes = crypto.randomBytes(4)
  let suffix = ''
  for (let i = 0; i < 4; i++) {
    suffix += alphabet[bytes[i] % alphabet.length]
  }
  return 'PADALA-' + suffix
}

export function securityHeaders(_req: Request, res: Response, next: NextFunction): void {
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('X-Frame-Options', 'DENY')
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()')
  res.setHeader(
    'Content-Security-Policy',
    [
      "default-src 'self'",
      "script-src 'self'",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data:",
      "font-src 'self'",
      "connect-src 'self' https://open.er-api.com",
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'self'",
    ].join('; '),
  )
  next()
}

export function createCorsMiddleware(allowedOrigins: string[]) {
  const allowSet = new Set(allowedOrigins)
  return (req: Request, res: Response, next: NextFunction): void => {
    const origin = req.headers.origin
    if (origin) {
      if (allowSet.has(origin)) {
        res.setHeader('Access-Control-Allow-Origin', origin)
        res.setHeader('Access-Control-Allow-Credentials', 'true')
        res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS')
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type')
        res.setHeader('Vary', 'Origin')
      } else if (req.method === 'OPTIONS') {
        res.status(403).json({ error: 'Origin not allowed' })
        return
      }
    }
    if (req.method === 'OPTIONS') {
      res.status(204).end()
      return
    }
    next()
  }
}

export function createRateLimiter(opts: { windowMs: number; max: number }) {
  const hits = new Map<string, { count: number; resetAt: number }>()
  return (req: Request, res: Response, next: NextFunction): void => {
    const now = Date.now()
    const key = (req.ip || req.socket.remoteAddress || 'unknown') + ':' + req.path
    const entry = hits.get(key)
    if (!entry || now >= entry.resetAt) {
      hits.set(key, { count: 1, resetAt: now + opts.windowMs })
      next()
      return
    }
    entry.count += 1
    if (entry.count > opts.max) {
      const retrySec = Math.max(1, Math.ceil((entry.resetAt - now) / 1000))
      res.setHeader('Retry-After', String(retrySec))
      res.status(429).json({ error: 'Too many requests. Please try again shortly.' })
      return
    }
    next()
  }
}

export function verifyWebhookSignature(rawBody: string, signatureHeader: string | undefined, secret: string): boolean {
  if (!signatureHeader || !secret) return false
  // Supports raw hex or "v1=<hex>" / "t=...,te=<hex>" style headers
  const match = signatureHeader.match(/(?:v1|te|sha256)=([a-f0-9]{64})/i)
  const candidate = (match ? match[1] : signatureHeader).trim().toLowerCase()
  const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex')
  const a = Buffer.from(candidate, 'utf8')
  const b = Buffer.from(expected, 'utf8')
  if (a.length !== b.length) return false
  return crypto.timingSafeEqual(a, b)
}
