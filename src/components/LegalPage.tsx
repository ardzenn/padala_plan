import { useState, type FormEvent } from 'react'
import { getLegalDocument, type LegalDocument } from '../../server/legalCopy.ts'
import { DPO_EMAIL, NO_FINANCIAL_FEATURES_STATEMENT } from '../../server/legalConfig.ts'
import type { AuthUser } from '../utils/api'
import { deleteAccount } from '../utils/api'
import { clearClientStorage } from '../utils/clearClientStorage'

function LegalBlocks({ doc }: { doc: LegalDocument }) {
  return (
    <>
      {doc.intro.map((paragraph) => (
        <p key={paragraph}>{paragraph}</p>
      ))}
      {doc.blocks.map((block) => (
        <section key={block.heading ?? block.id}>
          {block.heading ? <h2 id={block.id}>{block.heading}</h2> : null}
          {(block.paragraphs ?? []).map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
          {block.bullets?.length ? (
            <ul>
              {block.bullets.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          ) : null}
        </section>
      ))}
    </>
  )
}

export function LegalPage({
  path,
  user,
  onBackHome,
  onDeleted,
  onRequestSignIn,
}: {
  path: '/privacy' | '/terms' | '/account-deletion'
  user: AuthUser | null
  onBackHome: () => void
  onDeleted: () => void
  onRequestSignIn: () => void
}) {
  const doc = getLegalDocument(path)
  const [password, setPassword] = useState('')
  const [confirmText, setConfirmText] = useState('')
  const [ackCascade, setAckCascade] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)

  if (!doc) return null

  const isOwner = user?.role === 'sender'

  const submitDelete = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    if (confirmText !== 'DELETE') {
      setError('Type DELETE to confirm.')
      return
    }
    if (isOwner && !ackCascade) {
      setError('Confirm that deleting your owner account also deletes the full household.')
      return
    }
    setBusy(true)
    try {
      await deleteAccount({
        password,
        confirm: 'DELETE',
        acknowledgeHouseholdCascade: isOwner ? true : undefined,
      })
      await clearClientStorage()
      setDone(true)
      onDeleted()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete account')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="legal-page" data-testid={'legal-' + path.slice(1)} data-legal-page={path}>
      <header className="legal-nav">
        <a href="/" onClick={(e) => { e.preventDefault(); onBackHome() }}>
          PadalaPlan
        </a>
        <nav aria-label="Compliance">
          <a href="/privacy" aria-current={path === '/privacy' ? 'page' : undefined}>Privacy</a>
          <a href="/terms" aria-current={path === '/terms' ? 'page' : undefined}>Terms</a>
          <a href="/account-deletion" aria-current={path === '/account-deletion' ? 'page' : undefined}>
            Account deletion
          </a>
        </nav>
      </header>
      <main className="legal-main">
        <p className="eyebrow">{doc.eyebrow}</p>
        <h1>{doc.title}</h1>
        <p className="legal-guardrail">{NO_FINANCIAL_FEATURES_STATEMENT}</p>
        <LegalBlocks doc={doc} />

        {path === '/account-deletion' && (
          <section className="legal-delete-panel" data-testid="account-deletion-panel">
            <h2>Delete from this browser</h2>
            {done ? (
              <p role="status">Your account has been permanently deleted. Local session storage on this device was cleared.</p>
            ) : user ? (
              <form className="modal-form" onSubmit={(e) => void submitDelete(e)}>
                <p>
                  Signed in as <strong>{user.displayName}</strong> ({user.email}). This is an immediate hard delete and
                  cannot be undone.
                </p>
                {isOwner ? (
                  <label className="carry-over-option">
                    <input
                      type="checkbox"
                      checked={ackCascade}
                      onChange={(e) => setAckCascade(e.target.checked)}
                      data-testid="ack-household-cascade"
                    />
                    <span>
                      I am the household owner. I understand this permanently deletes the entire shared household
                      workspace, including my partner&apos;s access and all household records.
                    </span>
                  </label>
                ) : (
                  <p>Your family-member profile and household access will be deleted. Shared household records stay with the owner, with your identifiers scrubbed.</p>
                )}
                <label className="field">
                  <span>Password</span>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    data-testid="delete-password"
                  />
                </label>
                <label className="field">
                  <span>Type DELETE to confirm</span>
                  <input
                    required
                    value={confirmText}
                    onChange={(e) => setConfirmText(e.target.value)}
                    data-testid="delete-confirm"
                  />
                </label>
                {error && <p className="modal-error" role="alert">{error}</p>}
                <button type="submit" className="btn btn-primary" disabled={busy} data-testid="confirm-delete-account">
                  {busy ? 'Deleting…' : 'Permanently delete account'}
                </button>
              </form>
            ) : (
              <p>
                Sign in to delete the account from this page, or email {DPO_EMAIL} from your registered address with the
                subject line &quot;PadalaPlan Account Deletion Request&quot;.
                <button type="button" className="btn btn-primary" onClick={onRequestSignIn} data-testid="deletion-sign-in">
                  Sign in to delete
                </button>
              </p>
            )}
          </section>
        )}
      </main>
    </div>
  )
}
