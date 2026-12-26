import { useEffect, useMemo, useState } from 'react'
import type { Notebook } from '../types'
import { appendUpdateLink, buildDigest } from '../utils/smartEngine'
import type { DigestLang } from '../utils/smartEngine'
import { buildUpdateLink } from '../utils/shareLink'
import { copyText, shareBaseUrl } from '../utils/platform'

/** Builds the update link and hands it to the phone's share sheet or clipboard. */
export function ShareUpdate({
  notebook,
  demo,
  monthTotalPhp,
  rates,
  onLang,
  onShared,
  onReceive,
}: {
  notebook: Notebook
  demo: boolean
  monthTotalPhp: number
  rates: Record<string, number>
  /** Shows a language switch when given. */
  onLang?: (l: DigestLang) => void
  onShared: () => void
  onReceive: () => void
}) {
  const lang = notebook.digestLang
  const tl = lang === 'tl'
  const isSender = notebook.role === 'sender'
  const [link, setLink] = useState('')
  const [notice, setNotice] = useState('')
  const [showFull, setShowFull] = useState(false)

  // Prepared ahead of the tap: Safari only allows copying or sharing directly inside one.
  useEffect(() => {
    let active = true
    buildUpdateLink(notebook, shareBaseUrl(), { demo })
      .then((url) => {
        if (active) setLink(url)
      })
      .catch(() => {
        if (active) setNotice('Could not create the link in this browser.')
      })
    return () => {
      active = false
    }
  }, [notebook, demo])

  const message = useMemo(() => {
    if (isSender) {
      const { familyName, padalas, items, split } = notebook
      return buildDigest({ familyName, padalas, items, split, monthTotalPhp, midRates: rates }, lang)
    }
    const bills = notebook.items.filter((i) => i.bucket === 'bills')
    const paid = bills.filter((b) => b.paid).length
    return tl
      ? `PadalaPlan update mula kay ${notebook.ownerName}: ${paid} sa ${bills.length} bayarin ang bayad na.`
      : `PadalaPlan update from ${notebook.ownerName}: ${paid} of ${bills.length} bills paid.`
  }, [isSender, notebook, monthTotalPhp, rates, lang, tl])

  const text = link ? appendUpdateLink(message, link, lang) : message
  const canShare = typeof navigator.share === 'function'
  const unsent = !demo && notebook.changedAt && (!notebook.lastSharedAt || notebook.changedAt > notebook.lastSharedAt)

  async function copy() {
    if (await copyText(text)) {
      setNotice(tl ? 'Nakopya na. I-paste sa family chat.' : 'Copied. Paste it into your family chat.')
      onShared()
    } else {
      setShowFull(true)
      setNotice(tl ? 'Hindi makopya. Pindutin nang matagal ang mensahe para kopyahin.' : 'Could not copy. Press and hold the message to copy it.')
    }
  }

  async function share() {
    try {
      await navigator.share({ text })
      onShared()
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return
      await copy()
    }
  }

  return (
    <section className="card" data-testid="share-update">
      <div className="section-head">
        <div>
          <p className="eyebrow">{tl ? 'Update sa pamilya' : 'Family update'}</p>
          <h2>{isSender ? (tl ? 'Ipadala sa pamilya' : 'Send to family') : tl ? 'Ipadala ang update' : 'Send your update'}</h2>
        </div>
        {onLang && (
          <div className="lang-toggle" role="group" aria-label="Message language">
            <button type="button" className={tl ? '' : 'is-active'} onClick={() => onLang('en')} data-testid="lang-en">
              English
            </button>
            <button type="button" className={tl ? 'is-active' : ''} onClick={() => onLang('tl')} data-testid="lang-tl">
              Tagalog
            </button>
          </div>
        )}
      </div>

      {unsent && (
        <p className="notice-success" data-testid="unsent-note">
          {tl ? 'May mga pagbabago na hindi pa nakikita ng pamilya.' : 'You have changes your family has not seen yet.'}
        </p>
      )}

      <p className="muted">
        {tl
          ? 'Hindi awtomatiko ang update. Ipadala ang mensaheng ito sa Messenger o Viber. Mababasa ito ng sinumang may link.'
          : 'Updates are not automatic. Send this message on Messenger or Viber. Anyone who has the link can read it.'}
      </p>

      <pre className="digest-box" data-testid="share-text">
        {link && !showFull ? appendUpdateLink(message, link.slice(0, link.indexOf('#') + 12) + '…', lang) : text}
      </pre>

      <div className="proof-actions">
        {canShare && (
          <button type="button" className="btn-primary" onClick={() => void share()} disabled={!link} data-testid="share-btn">
            {tl ? 'Ipadala' : 'Send'}
          </button>
        )}
        <button
          type="button"
          className={canShare ? 'btn-secondary' : 'btn-primary'}
          onClick={() => void copy()}
          disabled={!link}
          data-testid="copy-update"
        >
          {tl ? 'Kopyahin ang mensahe' : 'Copy message'}
        </button>
        <button type="button" className="btn-secondary" onClick={onReceive} data-testid="receive-update">
          {tl ? 'May natanggap akong update' : 'I received an update'}
        </button>
      </div>
      <p className="aside-note" role="status">{notice}</p>
    </section>
  )
}
