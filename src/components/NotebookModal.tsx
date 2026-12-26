import { useState } from 'react'
import type { Currency, Notebook } from '../types'
import { CURRENCIES } from '../types'
import { CURRENCY_META } from '../data/defaults'
import { buildBackup, createNotebook, readBackup } from '../utils/notebook'
import { findUpdateCode } from '../utils/shareLink'
import { downloadFile } from '../utils/platform'
import { todayIso } from '../utils/format'

export type NotebookTab = 'main' | 'receive' | 'restore'

/** Starts a notebook, or manages the one on this phone. Mount only while open. */
export function NotebookModal({
  initialTab,
  notebook,
  onClose,
  onSave,
  onOpenUpdate,
  onErase,
  onInstall,
}: {
  initialTab: NotebookTab
  notebook: Notebook | null
  onClose: () => void
  onSave: (next: Notebook) => void
  onOpenUpdate: (code: string) => void
  onErase: () => void
  /** Given only when the browser offers installation. */
  onInstall?: () => void
}) {
  const [tab, setTab] = useState<NotebookTab>(initialTab)
  const [ownerName, setOwnerName] = useState(notebook?.ownerName ?? '')
  const [familyName, setFamilyName] = useState(notebook?.familyName ?? '')
  const [currency, setCurrency] = useState<Currency>(notebook?.currency ?? 'USD')
  const [pasted, setPasted] = useState('')
  const [restored, setRestored] = useState<Notebook | null>(null)
  const [eraseText, setEraseText] = useState('')
  const [error, setError] = useState('')

  const tabs: [NotebookTab, string][] = [
    ['main', notebook ? 'My notebook' : 'Start new'],
    ['receive', 'Paste an update'],
    ['restore', 'Restore backup'],
  ]
  const editsFamilyName = !notebook || notebook.role === 'sender'

  function submitMain(e: React.FormEvent) {
    e.preventDefault()
    if (!ownerName.trim() || !familyName.trim()) return setError('Enter both names.')
    if (notebook) {
      const changedAt = familyName.trim() === notebook.familyName ? notebook.changedAt : new Date().toISOString()
      onSave({ ...notebook, ownerName: ownerName.trim(), familyName: familyName.trim(), changedAt })
    } else {
      onSave(createNotebook({ ownerName, familyName, currency }))
    }
    onClose()
  }

  function submitPaste(e: React.FormEvent) {
    e.preventDefault()
    const code = findUpdateCode(pasted)
    if (!code) return setError('No update link found. Copy the whole message from your chat and paste it here.')
    onOpenUpdate(code)
  }

  function saveBackup() {
    if (!notebook) return
    const next = { ...notebook, lastBackupAt: new Date().toISOString() }
    downloadFile(buildBackup(next), `padalaplan-backup-${todayIso()}.json`, 'application/json')
    onSave(next)
  }

  async function chooseBackup(file: File | undefined) {
    setError('')
    setRestored(null)
    if (!file) return
    try {
      setRestored(readBackup(await file.text()))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not read that file.')
    }
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="notebook-title" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()} data-testid="notebook-modal">
        <div className="modal-head">
          <div>
            <p className="eyebrow">Saved on this phone</p>
            <h3 id="notebook-title">{notebook ? notebook.familyName : 'Your padala notebook'}</h3>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>

        <div className="modal-tabs" role="tablist">
          {tabs.map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              className={tab === id ? 'is-active' : ''}
              onClick={() => {
                setTab(id)
                setError('')
              }}
              data-testid={'notebook-tab-' + id}
            >
              {label}
            </button>
          ))}
        </div>

        {tab === 'main' && (
          <form className="modal-form" onSubmit={submitMain}>
            {!notebook && <p className="modal-note">No account or password. Your records stay in this browser.</p>}
            <label className="field">
              <span>Your name</span>
              <input required maxLength={60} value={ownerName} onChange={(e) => setOwnerName(e.target.value)} data-testid="setup-name" />
            </label>
            {editsFamilyName && (
              <label className="field">
                <span>Household name</span>
                <input required maxLength={60} value={familyName} onChange={(e) => setFamilyName(e.target.value)} placeholder="e.g. Santos Family" data-testid="setup-family" />
              </label>
            )}
            {!notebook && (
              <label className="field">
                <span>Currency you send from</span>
                <select value={currency} onChange={(e) => setCurrency(e.target.value as Currency)} data-testid="setup-currency">
                  {CURRENCIES.map((c) => (
                    <option key={c} value={c}>
                      {c} — {CURRENCY_META[c].name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {error && <p className="modal-error" role="alert">{error}</p>}
            <div className="modal-actions">
              <button type="submit" className="btn-primary" data-testid="setup-submit">
                {notebook ? 'Save names' : 'Start my notebook'}
              </button>
            </div>
          </form>
        )}

        {tab === 'main' && notebook && (
          <div className="modal-form">
            <p className="eyebrow">Backup</p>
            <p className="modal-note">
              This phone has the only complete copy. If it is lost, or browser data is cleared, your records are gone unless
              you saved a backup. The file is not locked, so keep it somewhere private.
            </p>
            <button type="button" className="btn-secondary" onClick={saveBackup} data-testid="save-backup">
              Save backup file
            </button>
            {notebook.lastBackupAt && <p className="modal-note">Last backup: {new Date(notebook.lastBackupAt).toLocaleString('en-PH')}</p>}
            {onInstall && (
              <button type="button" className="btn-secondary" onClick={onInstall}>
                Install PadalaPlan on this device
              </button>
            )}
            <div className="danger-zone">
              <p className="eyebrow">Erase</p>
              <p className="modal-note">
                Removes every record from this browser. It cannot be undone, and it does not remove links you already sent.
              </p>
              <label className="field">
                <span>Type ERASE to confirm</span>
                <input value={eraseText} onChange={(e) => setEraseText(e.target.value)} data-testid="erase-text" />
              </label>
              <button type="button" className="btn-ghost" disabled={eraseText !== 'ERASE'} onClick={onErase} data-testid="erase-notebook">
                Erase my notebook
              </button>
            </div>
          </div>
        )}

        {tab === 'receive' && (
          <form className="modal-form" onSubmit={submitPaste}>
            <p className="modal-note">Copy the whole message from Messenger or Viber, then paste it here. You will see what changes before saving.</p>
            <label className="field">
              <span>Message or link</span>
              <textarea className="sms-textarea" rows={5} value={pasted} onChange={(e) => setPasted(e.target.value)} data-testid="paste-update" />
            </label>
            {error && <p className="modal-error" role="alert">{error}</p>}
            <div className="modal-actions">
              <button type="submit" className="btn-primary" data-testid="open-pasted">
                Open update
              </button>
            </div>
          </form>
        )}

        {tab === 'restore' && (
          <div className="modal-form">
            <label className="field">
              <span>Backup file</span>
              <input type="file" accept=".json,application/json" onChange={(e) => void chooseBackup(e.target.files?.[0])} data-testid="backup-file" />
            </label>
            {error && <p className="modal-error" role="alert">{error}</p>}
            {restored && (
              <>
                <p className="modal-note" data-testid="restore-summary">
                  {restored.familyName}: {restored.padalas.length} transfers and {restored.items.length} budget items.
                  {notebook && ' This replaces everything in the notebook now on this phone.'}
                </p>
                <div className="modal-actions">
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={() => {
                      onSave(restored)
                      onClose()
                    }}
                    data-testid="confirm-restore"
                  >
                    {notebook ? 'Replace my notebook' : 'Restore'}
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
