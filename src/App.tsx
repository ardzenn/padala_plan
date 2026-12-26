import { useCallback, useEffect, useMemo, useState } from 'react'
import type { BudgetItem, Notebook, Padala, SenderSubTab, ViewMode } from './types'
import { DEMO_NOTEBOOK } from './data/defaults'
import type { LegalPath } from './data/legal'
import { LEGAL_PATHS } from './data/legal'
import { useNotebook } from './hooks/useNotebook'
import { useFxRates } from './hooks/useFxRates'
import { usePwa } from './hooks/usePwa'
import { monthKey, php, uid } from './utils/format'
import { findUpdateCode } from './utils/shareLink'
import { Header } from './components/Header'
import { LandingPage } from './components/LandingPage'
import { SenderWorkspace } from './components/SenderWorkspace'
import { FamilyView } from './components/FamilyView'
import { UpdatePage } from './components/UpdatePage'
import { NotebookModal } from './components/NotebookModal'
import type { NotebookTab } from './components/NotebookModal'
import { HelpCenter } from './components/HelpCenter'
import { LegalPage } from './components/LegalPage'

interface Route {
  updateCode: string | null
  helpSlug: string | null
  legalPath: LegalPath | null
}

function readRoute(): Route {
  const { pathname, hash } = window.location
  return {
    updateCode: findUpdateCode(hash),
    helpSlug: /^\/help(\/|$)/.test(pathname) ? pathname.replace(/^\/help\/?/, '') || 'about-padalaplan' : null,
    legalPath: LEGAL_PATHS.find((p) => p === pathname) ?? null,
  }
}

export default function App() {
  const { notebook, setNotebook, saveFailed, erase } = useNotebook()
  const [demo, setDemo] = useState<Notebook | null>(null)
  const [route, setRoute] = useState<Route>(readRoute)
  const [modal, setModal] = useState<NotebookTab | null>(null)
  const [senderSubTab, setSenderSubTab] = useState<SenderSubTab>('overview')
  const [parserPrefill, setParserPrefill] = useState<{ text: string; nonce: number } | null>(null)
  const fx = useFxRates()
  const pwa = usePwa()

  useEffect(() => {
    const sync = () => setRoute(readRoute())
    window.addEventListener('hashchange', sync)
    window.addEventListener('popstate', sync)
    return () => {
      window.removeEventListener('hashchange', sync)
      window.removeEventListener('popstate', sync)
    }
  }, [])

  const goTo = (path: string, replace = false) => {
    window.history[replace ? 'replaceState' : 'pushState'](null, '', path)
    setRoute(readRoute())
    window.scrollTo({ top: 0 })
  }

  const state = demo ?? notebook
  const isDemo = demo !== null

  /** Display choices, which the family does not need to hear about. */
  const update = useCallback(
    (change: (prev: Notebook) => Notebook) => {
      const apply = (prev: Notebook | null) => (prev ? change(prev) : prev)
      if (isDemo) setDemo(apply)
      else setNotebook(apply)
    },
    [isDemo, setNotebook],
  )

  /** Record changes, noted in the history and flagged as not yet sent. */
  const edit = useCallback(
    (change: (prev: Notebook) => Partial<Notebook>, action?: string, summary?: string) => {
      const now = new Date().toISOString()
      update((prev) => {
        const next = { ...prev, ...change(prev), changedAt: now }
        if (action && summary) {
          const entry = { id: uid('act'), actorName: prev.ownerName, actorRole: prev.role, action, summary, createdAt: now }
          next.activity = [entry, ...(prev.activity ?? [])].slice(0, 30)
        }
        return next
      })
    },
    [update],
  )

  const saveNotebook = (next: Notebook) => {
    setDemo(null)
    setNotebook(next)
    // Ask the browser not to clear this data when space runs low. It may decline.
    void navigator.storage?.persist?.().catch(() => false)
  }

  const monthTotalPhp = useMemo(() => {
    const list = state?.padalas ?? []
    const thisMonth = list.filter((p) => p.date.startsWith(monthKey()))
    // The demo has fixed dates, so it always counts every transfer.
    return (isDemo ? list : thisMonth).reduce((s, p) => s + p.phpReceived, 0)
  }, [state?.padalas, isDemo])

  const startDemo = (view: ViewMode = 'sender') => {
    setDemo({ ...DEMO_NOTEBOOK, view })
    setSenderSubTab('overview')
    goTo('/')
  }

  const modalElement = modal && (
    <NotebookModal
      key={modal}
      initialTab={modal}
      notebook={notebook}
      onClose={() => setModal(null)}
      onSave={saveNotebook}
      onOpenUpdate={(code) => {
        setModal(null)
        goTo('/#u=' + code)
      }}
      onErase={() => {
        erase()
        setModal(null)
        goTo('/', true)
      }}
      onInstall={pwa.canInstall ? () => void pwa.install() : undefined}
    />
  )

  if (route.updateCode) {
    return (
      <UpdatePage
        key={route.updateCode}
        code={route.updateCode}
        notebook={notebook}
        onSave={(next) => {
          saveNotebook(next)
          goTo('/', true)
        }}
        onClose={() => goTo('/', true)}
      />
    )
  }

  if (route.legalPath) return <LegalPage path={route.legalPath} onNavigate={goTo} />

  const helpOpen = route.helpSlug !== null

  if (!state && !helpOpen) {
    return (
      <>
        <LandingPage
          onGetStarted={() => setModal('main')}
          onReceive={() => setModal('receive')}
          onTryDemo={() => startDemo()}
          onOpenHelp={() => goTo('/help/about-padalaplan')}
        />
        {modalElement}
      </>
    )
  }

  const view: ViewMode = helpOpen ? 'help' : state?.role === 'family' || state?.view === 'family' ? 'family' : 'sender'

  const handleView = (next: ViewMode) => {
    if (next === 'help') return goTo('/help/about-padalaplan')
    if (!state) return startDemo(next)
    update((prev) => ({ ...prev, view: next }))
    if (helpOpen) goTo('/')
  }

  const markPaid = (item: BudgetItem, proof: { paymentRef?: string; receiptImage?: string }) => {
    const now = new Date().toISOString()
    edit(
      (prev) => ({
        items: prev.items.map((it) =>
          it.id === item.id
            ? { ...it, ...proof, paid: true, paidBy: prev.ownerName, paidAt: now, statusAt: now, photoElsewhere: undefined }
            : it,
        ),
      }),
      'bill_paid',
      `Marked "${item.name}" (${php(item.amount, true)}) paid${proof.paymentRef ? ` (Ref: ${proof.paymentRef})` : ''}`,
    )
  }

  const asUnpaid = (item: BudgetItem): BudgetItem => ({
    id: item.id,
    bucket: item.bucket,
    name: item.name,
    amount: item.amount,
    dueDay: item.dueDay,
    paid: false,
    statusAt: new Date().toISOString(),
  })

  const unmark = (item: BudgetItem) =>
    edit(
      (prev) => ({ items: prev.items.map((it) => (it.id === item.id ? asUnpaid(it) : it)) }),
      'bill_unpaid',
      `Marked "${item.name}" as unpaid`,
    )

  const shared = {
    demo: isDemo,
    monthTotalPhp,
    onMarkBillPaid: markPaid,
    onUnmarkBill: unmark,
    onShared: () => update((prev) => ({ ...prev, lastSharedAt: new Date().toISOString() })),
    onReceive: () => setModal('receive'),
  }

  return (
    <div className="app">
      <Header
        view={view}
        onView={handleView}
        currency={state?.currency ?? 'USD'}
        onCurrency={(currency) => update((prev) => ({ ...prev, currency }))}
        role={state?.role ?? 'sender'}
        notebookLabel={isDemo || !notebook ? 'Start my notebook' : notebook.ownerName}
        onOpenNotebook={() => setModal('main')}
        onBackHome={() => {
          setDemo(null)
          goTo('/')
        }}
      />

      {isDemo && !helpOpen && (
        <div className="demo-bar" data-testid="demo-banner">
          <div className="demo-bar-inner">
            <span>
              This is a demo with made-up numbers ·{' '}
              <button type="button" className="demo-cta-link" onClick={() => setModal('main')}>
                Start my own notebook
              </button>
            </span>
            <div className="demo-bar-actions">
              <button type="button" className="btn-link-subtle" onClick={() => setDemo(null)}>
                Exit demo
              </button>
            </div>
          </div>
        </div>
      )}

      {saveFailed && !isDemo && (
        <div className="sync-banner" role="alert" data-testid="save-failed">
          Your latest changes could not be saved because this browser&apos;s storage is full. Save a backup now, then remove
          some receipt photos.{' '}
          <button type="button" className="btn-link-subtle" onClick={() => setModal('main')}>
            Save a backup
          </button>
        </div>
      )}

      {helpOpen || !state ? (
        <HelpCenter
          initialSlug={route.helpSlug ?? undefined}
          onSlugChange={(slug) => goTo('/help/' + slug)}
          onTryInParser={(text) => {
            if (!state || state.role === 'family') startDemo()
            else {
              update((prev) => ({ ...prev, view: 'sender' }))
              goTo('/')
            }
            setParserPrefill({ text, nonce: Date.now() })
          }}
          onBackToApp={() => goTo('/')}
        />
      ) : view === 'sender' ? (
        <SenderWorkspace
          {...shared}
          notebook={state}
          subTab={senderSubTab}
          onSubTab={setSenderSubTab}
          onCurrency={(currency) => update((prev) => ({ ...prev, currency }))}
          fx={fx}
          onAlert={(alert) => update((prev) => ({ ...prev, alert }))}
          onDigestLang={(digestLang) => update((prev) => ({ ...prev, digestLang }))}
          onAddPadala={(p: Padala) =>
            edit((prev) => ({ padalas: [p, ...prev.padalas] }), 'remittance_added', `Logged ${php(p.phpReceived, true)} padala via ${p.provider}`)
          }
          onRemovePadala={(id) => {
            const target = state.padalas.find((p) => p.id === id)
            if (!target) return
            edit(
              (prev) => ({ padalas: prev.padalas.filter((p) => p.id !== id) }),
              'remittance_deleted',
              `Removed ${php(target.phpReceived, true)} (${target.provider}) entry`,
            )
          }}
          onSplit={(split) => edit(() => ({ split }))}
          onAddBill={(item) =>
            edit((prev) => ({ items: [...prev.items, { ...item, id: uid('b') }] }), 'bill_added', `Added "${item.name}" (${php(item.amount, true)})`)
          }
          onRemoveBill={(id) => {
            const target = state.items.find((i) => i.id === id)
            if (!target) return
            edit((prev) => ({ items: prev.items.filter((i) => i.id !== id) }), 'bill_deleted', `Removed "${target.name}"`)
          }}
          onStartMonth={() =>
            edit((prev) => ({ items: prev.items.map((i) => (i.paid ? asUnpaid(i) : i)) }), 'month_started', 'Started a new month')
          }
          onOpenNotebook={() => setModal('main')}
          prefillText={parserPrefill?.text ?? null}
          prefillNonce={parserPrefill?.nonce ?? 0}
        />
      ) : (
        <FamilyView
          {...shared}
          notebook={state}
          rates={fx.rates}
          onLang={(digestLang) => update((prev) => ({ ...prev, digestLang }))}
        />
      )}

      {modalElement}
    </div>
  )
}
