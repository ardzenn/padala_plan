import { useEffect, useState } from 'react'
import type { AuthUser, BillingPlan } from '../utils/api'
import { createCheckout, getBillingPlans } from '../utils/api'

const FALLBACK_PLANS: BillingPlan[] = [
  {
    id: 'free',
    name: 'Free Personal',
    pricePhp: 0,
    interval: 'forever',
    tagline: 'Everything one OFW sender needs privately on one device or synced with family.',
    features: [
      'Works on any phone or computer, even offline',
      'SMS & receipt reader with automatic fee check',
      'Bills, Savings & Family Allowance split',
      'Verified weekly summary links with receipt proof',
      'CSV export of padala, bills & monthly split',
      'Adjustable text size (85% to 150%)',
    ],
  },
  {
    id: 'family_monthly',
    name: 'OFW Family Plan (Monthly)',
    pricePhp: 199,
    interval: 'month',
    tagline: 'Planned paid tier to support PadalaPlan. Every feature below is free during the beta.',
    features: [
      'Everything in Free Personal',
      'Family invite codes for multi-device sync',
      'Multi-currency rate alerts across 18 OFW corridors → PHP',
      'Activity history of who logged or paid what',
      'CSV export of padala, bills & monthly split',
    ],
  },
  {
    id: 'family_yearly',
    name: 'OFW Family Plan (Yearly)',
    pricePhp: 1990,
    interval: 'year',
    savingsLabel: 'Save ₱398/yr (2 months free)',
    tagline: 'Planned yearly billing for the OFW Family Plan. Free during the beta.',
    features: [
      'Everything in OFW Family Plan (Monthly)',
      '2 months free compared to monthly billing',
      'CSV export of padala, bills & monthly split (any time range)',
    ],
  },
]

export function PlansSecurityModal({
  open,
  onClose,
  user,
}: {
  open: boolean
  onClose: () => void
  user: AuthUser | null
}) {
  const [plans, setPlans] = useState<BillingPlan[]>(FALLBACK_PLANS)
  const [checkoutMsg, setCheckoutMsg] = useState<string | null>(null)
  const [busyPlan, setBusyPlan] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    getBillingPlans()
      .then((res) => setPlans(res.plans))
      .catch(() => setPlans(FALLBACK_PLANS))
  }, [open])

  if (!open) return null

  const previewCheckout = async (planId: 'family_monthly' | 'family_yearly', provider: 'paymongo' | 'stripe') => {
    setBusyPlan(planId + provider)
    setCheckoutMsg(null)
    try {
      const res = await createCheckout({ planId, provider })
      setCheckoutMsg(res.message)
    } catch (err) {
      setCheckoutMsg(err instanceof Error ? err.message : 'Sign in as an OFW Sender to test checkout.')
    } finally {
      setBusyPlan(null)
    }
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="plans-modal-title" onClick={onClose}>
      <div className="modal-card modal-wide" onClick={(e) => e.stopPropagation()} data-testid="plans-modal">
        <div className="modal-head">
          <div>
            <p className="eyebrow">PadalaPlan by ZENYX · Plans &amp; Security</p>
            <h2 id="plans-modal-title">Simple pricing. Bank-free security.</h2>
          </div>
          <button className="btn btn-ghost btn-small" onClick={onClose} aria-label="Close modal">
            Close
          </button>
        </div>

        <div className="plans-grid">
          {plans.map((p) => (
            <div key={p.id} className={'plan-card' + (p.id === 'family_yearly' ? ' is-featured' : '')}>
              <div className="plan-top">
                <h3>{p.name}</h3>
                {p.savingsLabel && <span className="badge">{p.savingsLabel}</span>}
              </div>
              <p className="plan-price">
                <span className="mono">{p.pricePhp === 0 ? '₱0' : '₱' + p.pricePhp.toLocaleString('en-PH')}</span>
                <span>/{p.interval}</span>
              </p>
              <p className="plan-tagline">{p.tagline}</p>
              <ul className="plan-features">
                {p.features.map((f) => (
                  <li key={f}>{f}</li>
                ))}
              </ul>
              {p.id !== 'free' && (
                <div className="plan-actions">
                  <button
                    type="button"
                    className="btn btn-primary btn-small"
                    disabled={busyPlan !== null || !user || user.role !== 'sender'}
                    onClick={() => void previewCheckout(p.id as 'family_monthly' | 'family_yearly', 'paymongo')}
                  >
                    PayMongo (GCash / Maya)
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-small"
                    disabled={busyPlan !== null || !user || user.role !== 'sender'}
                    onClick={() => void previewCheckout(p.id as 'family_monthly' | 'family_yearly', 'stripe')}
                  >
                    Stripe (Card)
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>

        {checkoutMsg && <p className="modal-info" role="status">{checkoutMsg}</p>}
        {!user && (
          <p className="modal-note">
            Sign in as an OFW Sender via <strong>Sign in / Sync</strong> to test server-side PayMongo / Stripe checkout scaffolding.
          </p>
        )}

        <div className="security-box">
          <p className="eyebrow">How PadalaPlan protects your family</p>
          <div className="security-grid">
            <div>
              <strong>Zero bank or e-wallet logins</strong>
              <p>PadalaPlan never asks for your Wise, GCash, Maya, or bank credentials. You only log transfer amounts or paste receipts.</p>
            </div>
            <div>
              <strong>scrypt + HTTP-only sessions</strong>
              <p>Passwords are salted and hashed with Node crypto.scrypt. Sessions use signed HTTP-only SameSite cookies — never readable by JS.</p>
            </div>
            <div>
              <strong>Household isolation &amp; 1-time invites</strong>
              <p>Every database query is scoped to your household ID. Family members join via expiring 1-time codes and only see your household.</p>
            </div>
            <div>
              <strong>Offline-first &amp; zero leaked keys</strong>
              <p>Works fully offline on mid-range Android &amp; iOS devices. Optional AI &amp; billing keys live strictly on the server.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
