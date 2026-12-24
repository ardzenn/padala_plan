import { useEffect, useState } from 'react'
import type { Currency } from '../types'
import { CURRENCIES } from '../types'
import { CURRENCY_META } from '../data/defaults'
import type { ActiveInvite, AuthUser, HouseholdMember, RegisterInitialState, ServerHouseholdState } from '../utils/api'
import { createInvite, joinFamily, loginUser, logoutUser, registerSender } from '../utils/api'

type Tab = 'login' | 'register' | 'join'

export function AccountModal({
  open,
  initialTab = 'register',
  onClose,
  user,
  householdName,
  members,
  activeInvites,
  currency,
  onAuthed,
  onSignedOut,
  onRefresh,
  onInviteCreated,
  localEntryCount = 0,
  getLocalInitialState,
}: {
  open: boolean
  initialTab?: 'login' | 'register' | 'join'
  onClose: () => void
  user: AuthUser | null
  householdName: string
  members: HouseholdMember[]
  activeInvites: ActiveInvite[]
  currency: Currency
  onAuthed: (user: AuthUser, state: ServerHouseholdState) => void
  onSignedOut: () => void
  onRefresh: () => Promise<void>
  onInviteCreated: (invite: ActiveInvite) => void
  /** Number of padala + budget entries currently stored locally on this device. */
  localEntryCount?: number
  getLocalInitialState?: () => RegisterInitialState
}) {
  const [tab, setTab] = useState<Tab>(initialTab)

  useEffect(() => {
    if (open) setTab(initialTab)
  }, [open, initialTab])
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [familyName, setFamilyName] = useState(householdName || 'My Family')
  const [regCurrency, setRegCurrency] = useState<Currency>(currency)
  const [inviteCode, setInviteCode] = useState('')
  const [admissionInviteCode, setAdmissionInviteCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [copiedCode, setCopiedCode] = useState<string | null>(null)
  const [carryOver, setCarryOver] = useState(true)

  if (!open) return null

  const submitAuth = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setBusy(true)
    try {
      if (tab === 'login') {
        const res = await loginUser({ email, password })
        onAuthed(res.user, res.state)
      } else if (tab === 'register') {
        const res = await registerSender({
          email,
          password,
          displayName: displayName || 'OFW Sender',
          familyName: familyName || 'My Family',
          currency: regCurrency,
          admissionInviteCode: admissionInviteCode.trim().toUpperCase(),
          ...(carryOver && getLocalInitialState ? { initialState: getLocalInitialState() } : {}),
        })
        onAuthed(res.user, res.state)
      } else {
        const res = await joinFamily({
          inviteCode: inviteCode.trim().toUpperCase(),
          email,
          password,
          displayName: displayName || 'Family Member',
        })
        onAuthed(res.user, res.state)
      }
      setPassword('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong')
    } finally {
      setBusy(false)
    }
  }

  const handleGenerateInvite = async () => {
    setError(null)
    setBusy(true)
    try {
      const inv = await createInvite()
      onInviteCreated(inv)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create invite code')
    } finally {
      setBusy(false)
    }
  }

  const handleSignOut = async () => {
    setBusy(true)
    try {
      await logoutUser()
      onSignedOut()
    } finally {
      setBusy(false)
    }
  }

  const copyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code)
      setCopiedCode(code)
      setTimeout(() => setCopiedCode(null), 2000)
    } catch {
      setCopiedCode(code)
    }
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="account-modal-title" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()} data-testid="account-modal">
        <div className="modal-head">
          <div>
            <p className="eyebrow">Account &amp; Family Sync</p>
            <h2 id="account-modal-title">{user ? householdName : 'Local Mode or Multi-Device Sync'}</h2>
          </div>
          <button className="btn btn-ghost btn-small" onClick={onClose} aria-label="Close modal">
            Close
          </button>
        </div>

        {!user ? (
          <>
            <p className="modal-note">
              You’re currently in <strong>Local Offline Mode</strong> — everything stays on this device. Sign in or create a household to sync padala and bill status securely with family in the Philippines.
            </p>

            <div className="modal-tabs" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'register'}
                className={tab === 'register' ? 'is-active' : ''}
                onClick={() => { setTab('register'); setError(null) }}
                data-testid="tab-register"
              >
                Register (OFW)
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'login'}
                className={tab === 'login' ? 'is-active' : ''}
                onClick={() => { setTab('login'); setError(null) }}
                data-testid="tab-login"
              >
                Sign in
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'join'}
                className={tab === 'join' ? 'is-active' : ''}
                onClick={() => { setTab('join'); setError(null) }}
                data-testid="tab-join"
              >
                Join Family
              </button>
            </div>

            <form className="modal-form" onSubmit={submitAuth}>
              {tab === 'join' && (
                <label className="field">
                  <span>1-Time Family Invite Code</span>
                  <input
                    required
                    placeholder="PADALA-7X9K"
                    value={inviteCode}
                    onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                    data-testid="input-invite-code"
                  />
                </label>
              )}

              {tab === 'register' && (
                <label className="field">
                  <span>Admission invite code</span>
                  <input
                    required
                    placeholder="ADMIT-XXXXXXXXXX"
                    value={admissionInviteCode}
                    onChange={(e) => setAdmissionInviteCode(e.target.value.toUpperCase())}
                    data-testid="input-admission-invite-code"
                  />
                </label>
              )}

              {tab !== 'login' && (
                <label className="field">
                  <span>Your name</span>
                  <input
                    required
                    placeholder="Your name"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    data-testid="input-display-name"
                  />
                </label>
              )}

              {tab === 'register' && (
                <div className="modal-row">
                  <label className="field">
                    <span>Household / Family name</span>
                    <input
                      required
                      placeholder="Household name"
                      value={familyName}
                      onChange={(e) => setFamilyName(e.target.value)}
                      data-testid="input-family-name"
                    />
                  </label>
                  <label className="field">
                    <span>Send currency</span>
                    <select value={regCurrency} onChange={(e) => setRegCurrency(e.target.value as Currency)}>
                      {CURRENCIES.map((c) => (
                        <option key={c} value={c}>{c} — {CURRENCY_META[c].name}</option>
                      ))}
                    </select>
                  </label>
                </div>
              )}

              <label className="field">
                <span>Email</span>
                <input
                  type="email"
                  required
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  data-testid="input-email"
                />
              </label>

              <label className="field">
                <span>Password {tab !== 'login' && '(min 8 chars)'}</span>
                <input
                  type="password"
                  required
                  minLength={tab === 'login' ? 1 : 8}
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  data-testid="input-password"
                />
              </label>

              {tab === 'register' && getLocalInitialState && (
                <label className="carry-over-option" data-testid="carry-over-option">
                  <input
                    type="checkbox"
                    checked={carryOver}
                    onChange={(e) => setCarryOver(e.target.checked)}
                    data-testid="carry-over-checkbox"
                  />
                  <span>
                    Carry over my current local entries to this account
                    <small className="carry-over-hint">
                      {carryOver
                        ? localEntryCount > 0
                          ? `${localEntryCount} padala & budget ${localEntryCount === 1 ? 'entry' : 'entries'} on this device will be saved to your new household.`
                          : 'Anything you entered on this device will be saved to your new household.'
                        : 'Your new household will start with sample starter bills instead.'}
                    </small>
                  </span>
                </label>
              )}

              {error && <p className="modal-error" role="alert">{error}</p>}

              <div className="modal-actions">
                <button type="submit" className="btn btn-primary" disabled={busy} data-testid="auth-submit">
                  {busy
                    ? 'Working…'
                    : tab === 'login'
                      ? 'Sign in & sync'
                      : tab === 'register'
                        ? 'Create OFW household'
                        : 'Join household'}
                </button>
              </div>
            </form>
          </>
        ) : (
          <div className="synced-panel">
            <div className="synced-user-card">
              <div>
                <strong>{user.displayName}</strong>
                <span className="muted-line">{user.email}</span>
              </div>
              <span className={'role-pill role-' + user.role}>
                {user.role === 'sender' ? 'OFW Sender' : 'Family Member'}
              </span>
            </div>

            <div className="synced-section">
              <p className="eyebrow">Household members ({members.length})</p>
              <ul className="member-list">
                {members.map((m) => (
                  <li key={m.id}>
                    <span>{m.displayName}</span>
                    <span className="badge badge-muted">{m.role === 'sender' ? 'Sender' : 'Family'}</span>
                  </li>
                ))}
              </ul>
            </div>

            {user.role === 'sender' && (
              <div className="synced-section">
                <div className="invite-head">
                  <div>
                    <p className="eyebrow">Invite family in the Philippines</p>
                    <p className="modal-note">
                      Generate a 1-time code valid for 24 hours. Family members create their own login — never share your password.
                    </p>
                  </div>
                  <button
                    type="button"
                    className="btn btn-primary btn-small"
                    onClick={handleGenerateInvite}
                    disabled={busy}
                    data-testid="generate-invite-btn"
                  >
                    Generate invite code
                  </button>
                </div>

                {activeInvites.length > 0 && (
                  <ul className="invite-list" data-testid="invite-list">
                    {activeInvites.map((inv) => (
                      <li key={inv.id ?? inv.code ?? inv.expiresAt} className="invite-row">
                        {inv.code ? (
                          <>
                            <code className="invite-code" data-testid="invite-code-value">{inv.code}</code>
                            <button type="button" className="btn btn-ghost btn-small" onClick={() => copyCode(inv.code!)}>
                              {copiedCode === inv.code ? 'Copied' : 'Copy'}
                            </button>
                          </>
                        ) : (
                          <span className="muted-line">Active invite until {new Date(inv.expiresAt).toLocaleString()}</span>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            {error && <p className="modal-error" role="alert">{error}</p>}

            <div className="modal-actions">
              <button type="button" className="btn btn-ghost" onClick={() => void onRefresh()} disabled={busy}>
                Refresh sync
              </button>
              <button type="button" className="btn btn-ghost" onClick={handleSignOut} disabled={busy} data-testid="sign-out-btn">
                Sign out (Local Mode)
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
