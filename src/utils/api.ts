import type { ActivityEntry, BudgetItem, Currency, Padala, RateAlert, Split } from '../types'

const API_BASE = (import.meta.env.VITE_API_BASE as string | undefined)?.replace(/\/$/, '') ?? ''

/** Public hosted PadalaPlan deployment (serves both the PWA and the API). */
export const HOSTED_APP_ORIGIN = 'https://padalaplan-production.up.railway.app'

/** Origins the Capacitor native shells serve the bundled web app from. */
const NATIVE_SHELL_ORIGINS = ['https://localhost', 'capacitor://localhost', 'ionic://localhost']

/**
 * Base URL for shareable links (e.g. /verify/<id>).
 * Inside the Android/iOS app, window.location.origin is https://localhost, which nobody
 * outside the device can open, so use the hosted deployment instead.
 */
export function getShareableBaseUrl(): string {
  if (/^https?:\/\//i.test(API_BASE)) return API_BASE.replace(/\/+$/, '')
  if (typeof window === 'undefined') return HOSTED_APP_ORIGIN
  const origin = window.location.origin
  if (NATIVE_SHELL_ORIGINS.includes(origin)) return HOSTED_APP_ORIGIN
  return origin
}

/** Builds an absolute, shareable URL for a verified snapshot. Accepts an id or a '/verify/<id>' path. */
export function buildVerifyShareUrl(snapshotIdOrPath: string): string {
  const id = snapshotIdOrPath.replace(/^\/?verify\//, '').split(/[?#]/)[0]
  return getShareableBaseUrl() + '/verify/' + id
}

export interface AuthUser {
  id: string
  householdId: string
  email: string
  displayName: string
  role: 'sender' | 'family'
}

export interface HouseholdMember {
  id: string
  displayName: string
  role: 'sender' | 'family'
}

export interface ActiveInvite {
  id?: string
  code?: string
  expiresAt: string
}

export interface ServerHouseholdState {
  household: {
    id: string
    name: string
    currency: Currency
    digestLang: 'en' | 'tl'
    plan: 'free' | 'family_monthly' | 'family_yearly'
  }
  split: Split
  alert: RateAlert
  padalas: Padala[]
  items: BudgetItem[]
  members: HouseholdMember[]
  activeInvites: ActiveInvite[]
  activity: ActivityEntry[]
}

export interface BillingPlan {
  id: 'free' | 'family_monthly' | 'family_yearly'
  name: string
  pricePhp: number
  interval: string
  savingsLabel?: string
  tagline: string
  features: string[]
}

export interface CreateSnapshotResponse {
  id: string
  verifyUrl: string
  hash: string
  shortHash: string
  createdAt: string
}

export interface VerifiedSnapshotPayload {
  version: number
  familyName: string
  currency: Currency
  lang: 'en' | 'tl'
  createdBy: string
  createdByRole: 'sender' | 'family'
  createdAt: string
  totalReceivedPhp: number
  split: Split
  padalas: Padala[]
  items: BudgetItem[]
  activity: ActivityEntry[]
}

export interface VerifiedSnapshotResponse {
  id: string
  verified: boolean
  isDemo?: boolean
  hash: string
  shortHash: string
  createdBy: string
  createdAt: string
  payload: VerifiedSnapshotPayload
}

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(API_BASE + path, {
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
    ...init,
  })
  const data = (await res.json().catch(() => ({}))) as { error?: string } & T
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`)
  }
  return data
}

export async function getMe(): Promise<{ user: AuthUser | null; state?: ServerHouseholdState }> {
  return apiFetch('/api/auth/me')
}

export interface RegisterInitialState {
  remittances: Padala[]
  bills: BudgetItem[]
  split: Split
  alerts: RateAlert
  digestLang?: 'en' | 'tl'
}

export async function registerSender(input: {
  email: string
  password: string
  displayName: string
  familyName: string
  currency: Currency
  admissionInviteCode?: string
  /** Local/demo entries to carry into the new household instead of sample bills. */
  initialState?: RegisterInitialState
}): Promise<{ user: AuthUser; state: ServerHouseholdState }> {
  return apiFetch('/api/auth/register', { method: 'POST', body: JSON.stringify(input) })
}

export async function fetchAdmissionStatus(): Promise<{ open: boolean; inviteRequired: boolean }> {
  return apiFetch('/api/admission')
}

export async function loginUser(input: {
  email: string
  password: string
}): Promise<{ user: AuthUser; state: ServerHouseholdState }> {
  return apiFetch('/api/auth/login', { method: 'POST', body: JSON.stringify(input) })
}

export async function logoutUser(): Promise<{ ok: boolean }> {
  return apiFetch('/api/auth/logout', { method: 'POST' })
}

export async function deleteAccount(input: {
  password: string
  confirm: 'DELETE'
  acknowledgeHouseholdCascade?: boolean
}): Promise<{ ok: boolean; deleted: boolean; mode: 'owner-cascade' | 'member-only'; householdDeleted: boolean }> {
  return apiFetch('/api/account/delete', { method: 'POST', body: JSON.stringify(input) })
}

export async function joinFamily(input: {
  inviteCode: string
  email: string
  password: string
  displayName: string
}): Promise<{ user: AuthUser; state: ServerHouseholdState }> {
  return apiFetch('/api/auth/join-family', { method: 'POST', body: JSON.stringify(input) })
}

export async function createInvite(): Promise<{ id?: string; code: string; expiresAt: string }> {
  return apiFetch('/api/household/invite', { method: 'POST' })
}

export async function fetchHouseholdState(): Promise<ServerHouseholdState> {
  return apiFetch('/api/household/state')
}

export async function createRemittance(p: Padala): Promise<{ remittance: Padala; state: ServerHouseholdState }> {
  return apiFetch('/api/remittances', { method: 'POST', body: JSON.stringify(p) })
}

export async function deleteRemittance(id: string): Promise<{ ok: boolean; state: ServerHouseholdState }> {
  return apiFetch('/api/remittances/' + encodeURIComponent(id), { method: 'DELETE' })
}

export async function updateSplit(split: Split): Promise<{ split: Split; state: ServerHouseholdState }> {
  return apiFetch('/api/split', { method: 'PUT', body: JSON.stringify(split) })
}

export async function createBill(item: Omit<BudgetItem, 'id'>): Promise<{ bill: BudgetItem; state: ServerHouseholdState }> {
  return apiFetch('/api/bills', { method: 'POST', body: JSON.stringify(item) })
}

export async function patchBill(
  id: string,
  patch: Partial<Omit<BudgetItem, 'id'>>,
): Promise<{ bill: BudgetItem; state: ServerHouseholdState }> {
  return apiFetch('/api/bills/' + encodeURIComponent(id), { method: 'PATCH', body: JSON.stringify(patch) })
}

export async function deleteBill(id: string): Promise<{ ok: boolean; state: ServerHouseholdState }> {
  return apiFetch('/api/bills/' + encodeURIComponent(id), { method: 'DELETE' })
}

export async function updateAlerts(input: {
  enabled?: boolean
  currency?: Currency
  threshold?: number
  senderCurrency?: Currency
  digestLang?: 'en' | 'tl'
  familyName?: string
}): Promise<{ ok: boolean; state: ServerHouseholdState }> {
  return apiFetch('/api/alerts', { method: 'PUT', body: JSON.stringify(input) })
}

export async function createDigestSnapshot(lang: 'en' | 'tl'): Promise<CreateSnapshotResponse> {
  return apiFetch('/api/digest/snapshot', { method: 'POST', body: JSON.stringify({ lang }) })
}

export async function fetchVerifiedSnapshot(snapshotId: string): Promise<VerifiedSnapshotResponse> {
  return apiFetch('/api/verify/' + encodeURIComponent(snapshotId))
}

export async function getBillingPlans(): Promise<{
  plans: BillingPlan[]
  providers: { paymongoConfigured: boolean; stripeConfigured: boolean }
}> {
  return apiFetch('/api/billing/plans')
}

export async function createCheckout(input: {
  planId: 'family_monthly' | 'family_yearly'
  provider: 'paymongo' | 'stripe'
}): Promise<{ mode: string; message: string; provider: string }> {
  return apiFetch('/api/billing/checkout', { method: 'POST', body: JSON.stringify(input) })
}
