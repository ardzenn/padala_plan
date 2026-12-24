import { useCallback, useEffect, useMemo, useState } from 'react'
import type { ActivityEntry, AppState, BudgetItem, Currency, Padala, RateAlert, SenderSubTab, Split, ViewMode } from './types'
import { DEFAULT_STATE } from './data/defaults'
import { STORAGE_KEY, usePersistedState } from './hooks/usePersistedState'
import { useFxRates } from './hooks/useFxRates'
import { monthKey, php, uid } from './utils/format'
import { saveDemoSnapshot } from './utils/imageCompress'
import { Header } from './components/Header'
import { LandingPage } from './components/LandingPage'
import { SenderWorkspace } from './components/SenderWorkspace'
import { FamilyView } from './components/FamilyView'
import { VerifyPage } from './components/VerifyPage'
import { AccountModal } from './components/AccountModal'
import { HelpCenter } from './components/HelpCenter'
import { LegalPage } from './components/LegalPage'
import { clearClientStorage } from './utils/clearClientStorage'
import type { DigestLang } from './utils/smartEngine'
import type {
  ActiveInvite,
  AuthUser,
  CreateSnapshotResponse,
  HouseholdMember,
  ServerHouseholdState,
  VerifiedSnapshotResponse,
} from './utils/api'
import {
  createBill,
  createDigestSnapshot,
  createRemittance,
  deleteBill,
  deleteRemittance,
  fetchHouseholdState,
  getMe,
  patchBill,
  updateAlerts,
  updateSplit,
} from './utils/api'

function parseLegalPath(path: string): '/privacy' | '/terms' | '/account-deletion' | null {
  if (path === '/privacy' || path === '/terms' || path === '/account-deletion') return path
  return null
}

function parseRouteFromLocation(): {
  verifyId: string | null
  helpSlug: string | null
  legalPath: '/privacy' | '/terms' | '/account-deletion' | null
} {
  const path = window.location.pathname
  const hash = window.location.hash
  const legalPath = parseLegalPath(path)
  if (legalPath) return { verifyId: null, helpSlug: null, legalPath }
  if (path.startsWith('/verify/')) {
    const id = path.replace(/^\/verify\//, '').split('/')[0]?.trim()
    if (id) return { verifyId: id, helpSlug: null, legalPath: null }
  }
  if (hash.startsWith('#verify/')) {
    const id = hash.replace(/^#verify\//, '').split('/')[0]?.trim()
    if (id) return { verifyId: id, helpSlug: null, legalPath: null }
  }
  if (path === '/help' || path.startsWith('/help/')) {
    const slug = path.replace(/^\/help\/?/, '').trim() || 'about-padalaplan'
    return { verifyId: null, helpSlug: slug, legalPath: null }
  }
  if (hash === '#help' || hash.startsWith('#help/')) {
    const slug = hash.replace(/^#help\/?/, '').trim() || 'about-padalaplan'
    return { verifyId: null, helpSlug: slug, legalPath: null }
  }
  return { verifyId: null, helpSlug: null, legalPath: null }
}

export default function App() {
  const [state, setState] = usePersistedState<AppState>(STORAGE_KEY, DEFAULT_STATE)
  const fx = useFxRates()

  const [user, setUser] = useState<AuthUser | null>(null)
  const [authChecked, setAuthChecked] = useState(false)
  const [demoMode, setDemoMode] = useState(false)
  const [demoBannerDismissed, setDemoBannerDismissed] = useState(false)

  const [members, setMembers] = useState<HouseholdMember[]>([])
  const [activeInvites, setActiveInvites] = useState<ActiveInvite[]>([])
  const [serverActivity, setServerActivity] = useState<ActivityEntry[]>([])
  const [syncNotice, setSyncNotice] = useState<string | null>(null)

  const [accountOpen, setAccountOpen] = useState(false)
  const [accountInitialTab, setAccountInitialTab] = useState<'login' | 'register' | 'join'>('register')

  const [senderSubTab, setSenderSubTab] = useState<SenderSubTab>('overview')
  const [helpSlug, setHelpSlug] = useState<string>('about-padalaplan')
  const [verifyId, setVerifyId] = useState<string | null>(() => parseRouteFromLocation().verifyId)
  const [standaloneHelp, setStandaloneHelp] = useState<boolean>(() => Boolean(parseRouteFromLocation().helpSlug))
  const [legalPath, setLegalPath] = useState<'/privacy' | '/terms' | '/account-deletion' | null>(
    () => parseRouteFromLocation().legalPath,
  )
  const [parserPrefill, setParserPrefill] = useState<{ text: string; nonce: number } | null>(null)

  useEffect(() => {
    const syncFromUrl = () => {
      const r = parseRouteFromLocation()
      setVerifyId(r.verifyId)
      setLegalPath(r.legalPath)
      if (r.helpSlug) {
        setHelpSlug(r.helpSlug)
        if (!user && !demoMode) {
          setStandaloneHelp(true)
        } else {
          setState((prev) => (prev.view === 'help' ? prev : { ...prev, view: 'help' }))
        }
      }
    }
    syncFromUrl()
    window.addEventListener('hashchange', syncFromUrl)
    window.addEventListener('popstate', syncFromUrl)
    return () => {
      window.removeEventListener('hashchange', syncFromUrl)
      window.removeEventListener('popstate', syncFromUrl)
    }
  }, [setState, user, demoMode])

  const applyServerState = useCallback(
    (s: ServerHouseholdState, role?: 'sender' | 'family') => {
      setMembers(s.members)
      setActiveInvites((prev) =>
        s.activeInvites.map((inv) => {
          const known = prev.find((p) => (inv.id && p.id === inv.id) || (p.expiresAt === inv.expiresAt && p.code))
          return { ...inv, code: known?.code ?? inv.code }
        }),
      )
      setServerActivity(s.activity ?? [])
      setState((prev) => ({
        ...prev,
        view: role === 'family' ? 'family' : prev.view === 'help' || prev.view === 'family' ? prev.view : 'sender',
        currency: s.household.currency,
        familyName: s.household.name,
        digestLang: s.household.digestLang ?? 'en',
        padalas: s.padalas,
        split: s.split,
        items: s.items,
        alert: s.alert,
      }))
    },
    [setState],
  )

  useEffect(() => {
    let active = true
    getMe()
      .then((res) => {
        if (!active) return
        if (res.user && res.state) {
          setUser(res.user)
          applyServerState(res.state, res.user.role)
        }
      })
      .catch(() => {
        // Offline or server unavailable; landing/demo stays functional
      })
      .finally(() => {
        if (active) setAuthChecked(true)
      })
    return () => {
      active = false
    }
  }, [applyServerState])

  // Gentle polling while signed in so Sender and Family stay synced
  useEffect(() => {
    if (!user) return
    const timer = window.setInterval(() => {
      fetchHouseholdState()
        .then((s) => applyServerState(s, user.role))
        .catch(() => {})
    }, 15_000)
    return () => window.clearInterval(timer)
  }, [user, applyServerState])

  const flashNotice = (msg: string) => {
    setSyncNotice(msg)
    window.setTimeout(() => setSyncNotice(null), 3600)
  }

  const pushDemoActivity = (action: string, summary: string, role: 'sender' | 'family' = 'sender') => {
    const entry: ActivityEntry = {
      id: uid('act'),
      actorName: role === 'family' ? 'Family Member' : 'OFW Sender',
      actorRole: role,
      action,
      summary,
      createdAt: new Date().toISOString(),
    }
    setState((prev) => ({
      ...prev,
      activity: [entry, ...(prev.activity ?? [])].slice(0, 30),
    }))
  }

  const currentMonth = monthKey()
  const monthTotalPhp = useMemo(() => {
    const inMonth = state.padalas.filter((p) => p.date.startsWith(currentMonth))
    const list = inMonth.length ? inMonth : state.padalas
    return list.reduce((s, p) => s + p.phpReceived, 0)
  }, [state.padalas, currentMonth])

  const activity = user ? serverActivity : (state.activity ?? DEFAULT_STATE.activity ?? [])

  /* ---------------- Navigation helpers ---------------- */
  const navigateTo = (path: string) => {
    if (window.location.pathname !== path) {
      window.history.pushState(null, '', path)
    }
  }

  const openAuthModal = (tab: 'login' | 'register' | 'join') => {
    setAccountInitialTab(tab)
    setAccountOpen(true)
  }

  const openVerify = (id: string) => {
    setVerifyId(id)
    navigateTo('/verify/' + id)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleViewChange = (next: ViewMode) => {
    setStandaloneHelp(false)
    setState((prev) => ({ ...prev, view: next }))
    if (next === 'help') {
      navigateTo('/help/' + helpSlug)
    } else if (window.location.pathname.startsWith('/help') || window.location.pathname.startsWith('/verify')) {
      navigateTo('/')
    }
  }

  const handleBackHome = () => {
    setVerifyId(null)
    setLegalPath(null)
    setStandaloneHelp(false)
    if (!user) {
      setDemoMode(false)
    } else {
      setState((prev) => ({ ...prev, view: user.role === 'family' ? 'family' : 'sender' }))
    }
    navigateTo('/')
  }

  const handleTrySnippet = (snippetText: string) => {
    setStandaloneHelp(false)
    if (!user) setDemoMode(true)
    setParserPrefill({ text: snippetText, nonce: Date.now() })
    setSenderSubTab('rates')
    setState((prev) => ({ ...prev, view: 'sender' }))
    navigateTo('/')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  /* ---------------- Mutations (Synced + Demo) ---------------- */
  const handleAddPadala = (p: Padala) => {
    setState((prev) => ({ ...prev, padalas: [p, ...prev.padalas] }))
    if (user?.role === 'sender') {
      createRemittance(p)
        .then((res) => applyServerState(res.state, user.role))
        .catch((err) => flashNotice(err.message))
    } else {
      pushDemoActivity('remittance_added', `Logged ${php(p.phpReceived, true)} padala via ${p.provider}`)
    }
  }

  const handleRemovePadala = (id: string) => {
    const target = state.padalas.find((p) => p.id === id)
    setState((prev) => ({ ...prev, padalas: prev.padalas.filter((p) => p.id !== id) }))
    if (user?.role === 'sender') {
      deleteRemittance(id)
        .then((res) => applyServerState(res.state, user.role))
        .catch((err) => flashNotice(err.message))
    } else if (target) {
      pushDemoActivity('remittance_deleted', `Removed ${php(target.phpReceived, true)} (${target.provider}) entry`)
    }
  }

  const handleSplit = (split: Split) => {
    setState((prev) => ({ ...prev, split }))
    if (user?.role === 'sender') {
      updateSplit(split)
        .then((res) => applyServerState(res.state, user.role))
        .catch((err) => flashNotice(err.message))
    }
  }

  const handleMarkBillPaid = (item: BudgetItem, proof: { paymentRef?: string; receiptImage?: string }) => {
    const actorName = user ? user.displayName : state.view === 'family' ? 'Family Member' : 'OFW Sender'
    const actorRole: 'sender' | 'family' = user ? user.role : state.view === 'family' ? 'family' : 'sender'
    const paidAt = new Date().toISOString()

    setState((prev) => ({
      ...prev,
      items: prev.items.map((it) =>
        it.id === item.id
          ? {
              ...it,
              paid: true,
              paymentRef: proof.paymentRef,
              receiptImage: proof.receiptImage,
              paidBy: actorName,
              paidAt,
            }
          : it,
      ),
    }))

    if (user) {
      patchBill(item.id, {
        paid: true,
        paymentRef: proof.paymentRef,
        receiptImage: proof.receiptImage,
      })
        .then((res) => applyServerState(res.state, user.role))
        .catch((err) => flashNotice(err.message))
    } else {
      const refPart = proof.paymentRef ? ` (Ref: ${proof.paymentRef})` : ''
      const photoPart = proof.receiptImage ? ' with receipt photo' : ''
      pushDemoActivity('bill_paid', `Marked "${item.name}" (${php(item.amount, true)}) paid${refPart}${photoPart}`, actorRole)
    }
  }

  const handleUnmarkBill = (item: BudgetItem) => {
    setState((prev) => ({
      ...prev,
      items: prev.items.map((it) =>
        it.id === item.id
          ? { ...it, paid: false, paymentRef: undefined, receiptImage: undefined, paidBy: undefined, paidAt: undefined }
          : it,
      ),
    }))
    if (user) {
      patchBill(item.id, { paid: false, paymentRef: null as unknown as string, receiptImage: null as unknown as string })
        .then((res) => applyServerState(res.state, user.role))
        .catch((err) => flashNotice(err.message))
    } else {
      pushDemoActivity('bill_unpaid', `Marked "${item.name}" as unpaid`)
    }
  }

  const handleAddBill = (item: Omit<BudgetItem, 'id'>) => {
    const temp: BudgetItem = { ...item, id: uid('b') }
    setState((prev) => ({ ...prev, items: [...prev.items, temp] }))
    if (user?.role === 'sender') {
      createBill(item)
        .then((res) => applyServerState(res.state, user.role))
        .catch((err) => flashNotice(err.message))
    } else {
      pushDemoActivity('bill_added', `Added "${item.name}" (${php(item.amount, true)})`)
    }
  }

  const handleRemoveBill = (id: string) => {
    const target = state.items.find((i) => i.id === id)
    setState((prev) => ({ ...prev, items: prev.items.filter((i) => i.id !== id) }))
    if (user?.role === 'sender') {
      deleteBill(id)
        .then((res) => applyServerState(res.state, user.role))
        .catch((err) => flashNotice(err.message))
    } else if (target) {
      pushDemoActivity('bill_deleted', `Removed "${target.name}"`)
    }
  }

  const handleCurrency = (currency: Currency) => {
    setState((prev) => ({ ...prev, currency }))
    if (user?.role === 'sender') {
      updateAlerts({ senderCurrency: currency })
        .then((res) => applyServerState(res.state, user.role))
        .catch((err) => flashNotice(err.message))
    }
  }

  const handleAlert = (alert: RateAlert) => {
    setState((prev) => ({ ...prev, alert }))
    if (user?.role === 'sender') {
      updateAlerts({ enabled: alert.enabled, currency: alert.currency, threshold: alert.threshold })
        .then((res) => applyServerState(res.state, user.role))
        .catch((err) => flashNotice(err.message))
    }
  }

  const handleDigestLang = (digestLang: DigestLang) => {
    setState((prev) => ({ ...prev, digestLang }))
    if (user?.role === 'sender') {
      updateAlerts({ digestLang })
        .then((res) => applyServerState(res.state, user.role))
        .catch((err) => flashNotice(err.message))
    }
  }

  const handleCreateVerifiedLink = async (lang: DigestLang): Promise<CreateSnapshotResponse> => {
    if (user) {
      const snap = await createDigestSnapshot(lang)
      fetchHouseholdState()
        .then((s) => applyServerState(s, user.role))
        .catch(() => {})
      return snap
    }

    // Demo preview snapshot stored in localStorage
    const id = 'demo-' + Math.random().toString(36).slice(2, 10)
    const createdAt = new Date().toISOString()
    const fakeHash = Array.from(id + createdAt)
      .reduce((acc, ch) => ((acc * 31 + ch.charCodeAt(0)) >>> 0), 7)
      .toString(16)
      .padStart(12, 'A')
      .toUpperCase()
      .slice(0, 12)

    const demoSnapshot: VerifiedSnapshotResponse = {
      id,
      verified: true,
      isDemo: true,
      hash: fakeHash,
      shortHash: fakeHash,
      createdBy: state.view === 'family' ? 'Family Member (Demo)' : 'OFW Sender (Demo)',
      createdAt,
      payload: {
        version: 1,
        familyName: state.familyName,
        currency: state.currency,
        lang,
        createdBy: state.view === 'family' ? 'Family Member (Demo)' : 'OFW Sender (Demo)',
        createdByRole: state.view === 'family' ? 'family' : 'sender',
        createdAt,
        totalReceivedPhp: monthTotalPhp,
        split: state.split,
        padalas: state.padalas,
        items: state.items,
        activity,
      },
    }
    saveDemoSnapshot(id, demoSnapshot)
    pushDemoActivity('digest_created', `Created demo verified summary link (${id})`)
    return {
      id,
      verifyUrl: '/verify/' + id,
      hash: fakeHash,
      shortHash: fakeHash,
      createdAt,
    }
  }

  const finishSignedOut = () => {
    setUser(null)
    setDemoMode(false)
    setMembers([])
    setActiveInvites([])
    setServerActivity([])
    setAccountOpen(false)
    setState(DEFAULT_STATE)
    void clearClientStorage()
    navigateTo('/')
  }

  /* ---------------- Render: Public compliance pages ---------------- */
  if (legalPath) {
    return (
      <>
        <LegalPage
          path={legalPath}
          user={user}
          onBackHome={handleBackHome}
          onDeleted={() => {
            setUser(null)
            setDemoMode(false)
            setMembers([])
            setActiveInvites([])
            setServerActivity([])
            setAccountOpen(false)
            setState(DEFAULT_STATE)
            void clearClientStorage()
          }}
          onRequestSignIn={() => openAuthModal('login')}
        />
        <AccountModal
          open={accountOpen}
          initialTab={accountInitialTab}
          onClose={() => setAccountOpen(false)}
          user={user}
          householdName={state.familyName}
          members={members}
          activeInvites={activeInvites}
          currency={state.currency}
          onAuthed={(u, s) => {
            setUser(u)
            setDemoMode(false)
            applyServerState(s, u.role)
            setAccountOpen(false)
          }}
          onSignedOut={finishSignedOut}
          onAccountDeleted={finishSignedOut}
          onRefresh={async () => {}}
          onInviteCreated={(inv) => setActiveInvites((prev) => [inv, ...prev])}
        />
      </>
    )
  }

  /* ---------------- Render: Public Verify Page ---------------- */
  if (verifyId) {
    return (
      <VerifyPage
        snapshotId={verifyId}
        onOpenApp={() => {
          setVerifyId(null)
          navigateTo('/')
        }}
      />
    )
  }

  /* ---------------- Render: Standalone Help Center from Landing ---------------- */
  if (!user && !demoMode && standaloneHelp) {
    return (
      <div className="app">
        <Header
          view="help"
          onView={(v) => {
            if (v !== 'help') {
              setStandaloneHelp(false)
              setDemoMode(true)
              setState((prev) => ({ ...prev, view: v }))
              navigateTo('/')
            }
          }}
          currency={state.currency}
          onCurrency={handleCurrency}
          user={null}
          onOpenAccount={() => openAuthModal('login')}
          onBackHome={handleBackHome}
        />
        <HelpCenter
          initialSlug={helpSlug}
          onSlugChange={(slug: string) => {
            setHelpSlug(slug)
            navigateTo('/help/' + slug)
          }}
          onTryInParser={handleTrySnippet}
          onBackToApp={() => {
            setStandaloneHelp(false)
            setDemoMode(true)
            setState((prev) => ({ ...prev, view: 'sender' }))
            navigateTo('/')
          }}
        />
        <AccountModal
          open={accountOpen}
          initialTab={accountInitialTab}
          onClose={() => setAccountOpen(false)}
          user={user}
          householdName={state.familyName}
          members={members}
          activeInvites={activeInvites}
          currency={state.currency}
          onAuthed={(u, s) => {
            setUser(u)
            setDemoMode(false)
            setStandaloneHelp(false)
            applyServerState(s, u.role)
            setAccountOpen(false)
            navigateTo('/')
          }}
          onSignedOut={finishSignedOut}
          onAccountDeleted={finishSignedOut}
          onRefresh={async () => {}}
          onInviteCreated={(inv) => setActiveInvites((prev) => [inv, ...prev])}
        />
      </div>
    )
  }

  /* ---------------- Render: Landing Page (Default for unauthenticated visitors) ---------------- */
  if (!user && !demoMode) {
    return (
      <>
        <LandingPage
          onGetStarted={() => openAuthModal('register')}
          onLogin={() => openAuthModal('login')}
          onTryDemo={() => {
            setDemoMode(true)
            setDemoBannerDismissed(false)
            setSenderSubTab('overview')
            setState((prev) => ({ ...prev, view: 'sender', digestLang: 'en' }))
            window.scrollTo({ top: 0, behavior: 'smooth' })
          }}
          onOpenHelp={() => {
            setHelpSlug('about-padalaplan')
            setStandaloneHelp(true)
            navigateTo('/help/about-padalaplan')
            window.scrollTo({ top: 0, behavior: 'smooth' })
          }}
        />
        <AccountModal
          open={accountOpen}
          initialTab={accountInitialTab}
          onClose={() => setAccountOpen(false)}
          user={user}
          householdName={state.familyName}
          members={members}
          activeInvites={activeInvites}
          currency={state.currency}
          onAuthed={(u, s) => {
            setUser(u)
            setDemoMode(false)
            applyServerState(s, u.role)
            setAccountOpen(false)
            navigateTo('/')
          }}
          onSignedOut={finishSignedOut}
          onAccountDeleted={finishSignedOut}
          onRefresh={async () => {}}
          onInviteCreated={(inv) => setActiveInvites((prev) => [inv, ...prev])}
        />
      </>
    )
  }

  /* ---------------- Render: Authenticated or Demo App ---------------- */
  const effectiveView: ViewMode =
    user?.role === 'family' && state.view === 'sender' ? 'family' : state.view

  return (
    <div className="app" data-auth-checked={authChecked ? 'true' : 'false'}>
      <Header
        view={effectiveView}
        onView={handleViewChange}
        currency={state.currency}
        onCurrency={handleCurrency}
        user={user}
        onOpenAccount={() => openAuthModal(user ? 'login' : 'register')}
        onBackHome={handleBackHome}
      />

      {!user && demoMode && !demoBannerDismissed && (
        <div className="demo-bar" data-testid="demo-banner">
          <div className="demo-bar-inner">
            <span>
              You&apos;re exploring the interactive demo ·{' '}
              <button
                type="button"
                className="demo-cta-link"
                onClick={() => openAuthModal('register')}
              >
                Create free account
              </button>
            </span>
            <div className="demo-bar-actions">
              <button type="button" className="btn-link-subtle" onClick={handleBackHome}>
                Back to Home
              </button>
              <button
                type="button"
                className="icon-btn-quiet"
                onClick={() => setDemoBannerDismissed(true)}
                aria-label="Dismiss demo notice"
              >
                ×
              </button>
            </div>
          </div>
        </div>
      )}

      {syncNotice && (
        <div className="sync-banner" role="status">
          {syncNotice}
        </div>
      )}

      {effectiveView === 'help' ? (
        <HelpCenter
          initialSlug={helpSlug}
          onSlugChange={(slug: string) => {
            setHelpSlug(slug)
            navigateTo('/help/' + slug)
          }}
          onTryInParser={handleTrySnippet}
          onBackToApp={() => handleViewChange(user?.role === 'family' ? 'family' : 'sender')}
        />
      ) : effectiveView === 'sender' ? (
        <SenderWorkspace
          subTab={senderSubTab}
          onSubTab={setSenderSubTab}
          user={user}
          familyName={state.familyName}
          currency={state.currency}
          onCurrency={handleCurrency}
          padalas={state.padalas}
          monthTotalPhp={monthTotalPhp}
          items={state.items}
          split={state.split}
          fx={fx}
          alert={state.alert}
          onAlert={handleAlert}
          digestLang={state.digestLang ?? 'en'}
          onDigestLang={handleDigestLang}
          activity={activity}
          onAddPadala={handleAddPadala}
          onRemovePadala={handleRemovePadala}
          onSplit={handleSplit}
          onMarkBillPaid={handleMarkBillPaid}
          onUnmarkBill={handleUnmarkBill}
          onAddBill={handleAddBill}
          onRemoveBill={handleRemoveBill}
          onCreateVerifiedLink={handleCreateVerifiedLink}
          onOpenVerify={openVerify}
          prefillText={parserPrefill?.text ?? null}
          prefillNonce={parserPrefill?.nonce ?? 0}
        />
      ) : (
        <FamilyView
          familyName={state.familyName}
          padalas={state.padalas}
          split={state.split}
          items={state.items}
          monthTotalPhp={monthTotalPhp}
          rates={fx.rates}
          lang={state.digestLang ?? 'en'}
          onLang={handleDigestLang}
          onMarkBillPaid={handleMarkBillPaid}
          onUnmarkBill={handleUnmarkBill}
          onCreateVerifiedLink={handleCreateVerifiedLink}
          onOpenVerify={openVerify}
          synced={Boolean(user)}
        />
      )}

      <footer className="foot">
        <div className="foot-inner">
          <span>
            <strong>PadalaPlan</strong> by <strong>ZENYX</strong> ·{' '}
            {user ? 'Synced with your household' : 'Private on this device'}
          </span>
          <div className="foot-links">
            <button
              type="button"
              className="foot-link-btn"
              onClick={() => handleViewChange('help')}
            >
              Help Center
            </button>
            <a className="foot-link-btn" href="/privacy">
              Privacy
            </a>
            <a className="foot-link-btn" href="/terms">
              Terms
            </a>
            <a className="foot-link-btn" href="/account-deletion">
              Delete account
            </a>
            <button
              type="button"
              className="foot-link-btn"
              onClick={handleBackHome}
            >
              {user ? 'Home' : 'Landing Page'}
            </button>
          </div>
        </div>
      </footer>

      <AccountModal
        open={accountOpen}
        initialTab={accountInitialTab}
        onClose={() => setAccountOpen(false)}
        user={user}
        householdName={state.familyName}
        members={members}
        activeInvites={activeInvites}
        currency={state.currency}
        onAuthed={(u, s) => {
          setUser(u)
          setDemoMode(false)
          applyServerState(s, u.role)
          setAccountOpen(false)
          flashNotice(`Signed in as ${u.displayName}`)
        }}
        onSignedOut={finishSignedOut}
        onAccountDeleted={finishSignedOut}
        onRefresh={async () => {
          if (!user) return
          const s = await fetchHouseholdState()
          applyServerState(s, user.role)
          flashNotice('Synced latest updates')
        }}
        onInviteCreated={(inv) => setActiveInvites((prev) => [inv, ...prev])}
        localEntryCount={state.padalas.length + state.items.length}
        getLocalInitialState={() => ({
          remittances: state.padalas,
          bills: state.items,
          split: state.split,
          alerts: state.alert,
          digestLang: state.digestLang ?? 'en',
        })}
      />
    </div>
  )
}
