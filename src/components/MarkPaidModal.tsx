import { useState } from 'react'
import type { BudgetItem } from '../types'
import { php } from '../utils/format'
import { compressReceiptFile } from '../utils/imageCompress'

export function MarkPaidModal({
  item,
  lang = 'en',
  onConfirm,
  onClose,
}: {
  item: BudgetItem
  lang?: 'en' | 'tl'
  onConfirm: (proof: { paymentRef?: string; receiptImage?: string }) => void
  onClose: () => void
}) {
  const [paymentRef, setPaymentRef] = useState(item.paymentRef ?? '')
  const [receiptImage, setReceiptImage] = useState<string>(item.receiptImage ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const tl = lang === 'tl'

  async function handleFile(file: File | null) {
    if (!file) return
    setError(null)
    setBusy(true)
    try {
      const compressed = await compressReceiptFile(file)
      setReceiptImage(compressed)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load image')
    } finally {
      setBusy(false)
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    onConfirm({
      paymentRef: paymentRef.trim() || undefined,
      receiptImage: receiptImage || undefined,
    })
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label={tl ? 'Markahan bilang bayad' : 'Mark bill paid'} onClick={onClose}>
      <div className="modal-card modal-card-sm" onClick={(e) => e.stopPropagation()} data-testid="mark-paid-modal">
        <div className="modal-head">
          <div>
            <p className="eyebrow">{tl ? 'Katibayan ng bayad' : 'Payment proof'}</p>
            <h3>{item.name}</h3>
            <p className="muted" style={{ marginTop: 2 }}>
              {php(item.amount)}
            </p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>

        <form className="proof-form" onSubmit={handleSubmit}>
          <label className="field-block">
            <span>{tl ? 'Reference number (opsyonal)' : 'Payment reference # (optional)'}</span>
            <input
              type="text"
              value={paymentRef}
              onChange={(e) => setPaymentRef(e.target.value)}
              placeholder="e.g. GCash Ref #884129 or BDO #44120"
              maxLength={80}
              data-testid="proof-ref-input"
              autoFocus
            />
          </label>

          <div className="field-block">
            <span>{tl ? 'Larawan ng resibo (opsyonal)' : 'Receipt photo (optional)'}</span>
            <label className="upload-box">
              <input
                type="file"
                accept="image/*"
                onChange={(e) => void handleFile(e.target.files?.[0] ?? null)}
                data-testid="proof-file-input"
              />
              {busy ? (
                <span>{tl ? 'Inihahanda ang larawan…' : 'Preparing photo…'}</span>
              ) : receiptImage ? (
                <span>{tl ? 'Palitan ang larawan ng resibo' : 'Change receipt photo'}</span>
              ) : (
                <span>{tl ? '+ Mag-attach ng larawan ng resibo' : '+ Attach receipt photo'}</span>
              )}
            </label>

            {receiptImage && (
              <div className="proof-preview">
                <img src={receiptImage} alt="Receipt preview" />
                <button
                  type="button"
                  className="btn-link-subtle"
                  onClick={() => setReceiptImage('')}
                >
                  {tl ? 'Alisin ang larawan' : 'Remove photo'}
                </button>
              </div>
            )}
          </div>

          {error && <p className="form-error">{error}</p>}

          <p className="proof-note">
            {tl
              ? 'Kasama ang reference number sa update na ipapadala mo. Ang larawan ay mananatili sa phone na ito.'
              : 'The reference # is included when you send an update. The photo stays on this phone.'}
          </p>

          <div className="modal-actions">
            <button type="button" className="btn-ghost" onClick={onClose}>
              {tl ? 'Kanselahin' : 'Cancel'}
            </button>
            <button type="submit" className="btn-primary" disabled={busy} data-testid="confirm-mark-paid">
              {tl ? 'Kumpirmahin na Bayad' : 'Confirm Paid'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export function ReceiptLightbox({
  title,
  paymentRef,
  paidBy,
  paidAt,
  image,
  photoElsewhere,
  onClose,
}: {
  title: string
  paymentRef?: string
  paidBy?: string
  paidAt?: string
  image?: string
  photoElsewhere?: boolean
  onClose: () => void
}) {
  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Receipt proof" onClick={onClose}>
      <div className="modal-card modal-card-sm" onClick={(e) => e.stopPropagation()} data-testid="receipt-lightbox">
        <div className="modal-head">
          <div>
            <p className="eyebrow">Payment record</p>
            <h3>{title}</h3>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>

        <div className="lightbox-meta">
          {paymentRef && (
            <div>
              <span className="muted">Reference #</span>
              <strong className="mono">{paymentRef}</strong>
            </div>
          )}
          {paidBy && (
            <div>
              <span className="muted">Marked paid by</span>
              <strong>{paidBy}</strong>
            </div>
          )}
          {paidAt && (
            <div>
              <span className="muted">Recorded at</span>
              <span>{new Date(paidAt).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' })}</span>
            </div>
          )}
        </div>

        {image ? (
          <div className="lightbox-img-wrap">
            <img src={image} alt={`Receipt for ${title}`} />
          </div>
        ) : (
          <p className="muted" style={{ margin: '12px 0 0' }}>
            {photoElsewhere
              ? `The receipt photo is on ${paidBy ?? 'your family'}'s phone. Ask them to send it in your chat.`
              : 'No receipt photo was attached for this payment.'}
          </p>
        )}

        <div className="modal-actions">
          <button type="button" className="btn-primary" onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    </div>
  )
}
