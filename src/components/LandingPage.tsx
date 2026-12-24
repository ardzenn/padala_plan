import { TextSizeControl } from './TextSizeControl'

export function LandingPage({
  onGetStarted,
  onLogin,
  onTryDemo,
  onOpenHelp,
}: {
  onGetStarted: () => void
  onLogin: () => void
  onTryDemo: () => void
  onOpenHelp: () => void
}) {
  return (
    <div className="landing" data-testid="landing-page">
      <header className="landing-nav">
        <div className="landing-nav-inner">
          <a
            className="brand"
            href="#/"
            onClick={(e) => {
              e.preventDefault()
              window.scrollTo({ top: 0, behavior: 'smooth' })
            }}
          >
            <svg className="brand-mark" viewBox="0 0 40 40" aria-hidden="true">
              <rect width="40" height="40" rx="11" fill="#0F2922" />
              <circle cx="20" cy="20" r="14" fill="#FAF9F6" />
              <path
                d="M10.2 15.2a11.4 11.4 0 0 1 19.6 0"
                fill="none"
                stroke="#C2592B"
                strokeWidth="2"
                strokeLinecap="round"
              />
              <text
                x="20"
                y="26.5"
                textAnchor="middle"
                fontFamily="Geist, system-ui, sans-serif"
                fontWeight="700"
                fontSize="18"
                fill="#0F2922"
              >
                P
              </text>
            </svg>
            <span className="brand-text">
              <span className="brand-name">PadalaPlan</span>
              <span className="brand-sub">by ZENYX</span>
            </span>
          </a>

          <nav className="landing-links" aria-label="Primary">
            <a href="#how-it-works">How it works</a>
            <a href="#pricing">Pricing</a>
            <button type="button" className="landing-link-btn" onClick={onOpenHelp} data-testid="landing-help">
              Help Center
            </button>
          </nav>

          <div className="landing-nav-actions">
            <TextSizeControl variant="compact" />
            <button type="button" className="btn-ghost" onClick={onLogin} data-testid="landing-login">
              Log in
            </button>
            <button type="button" className="btn-primary" onClick={onGetStarted} data-testid="landing-get-started">
              Get Started Free
            </button>
          </div>
        </div>
      </header>

      <main>
        <section className="landing-hero">
          <div className="landing-hero-copy">
            <span className="landing-badge">Built for OFWs &amp; families in the Philippines</span>
            <h1>Know where every peso of your padala goes.</h1>
            <p className="landing-sub">
              Track remittances, bills, and family savings with verifiable receipt proof — without ever sharing your bank password.
            </p>
            <div className="landing-cta-row">
              <button type="button" className="btn-primary btn-lg" onClick={onGetStarted} data-testid="hero-get-started">
                Get Started Free
              </button>
              <button type="button" className="btn-secondary btn-lg" onClick={onTryDemo} data-testid="hero-try-demo">
                Try Interactive Demo
              </button>
            </div>
            <p className="landing-footnote">No bank logins required. Works on any phone or computer.</p>
          </div>

          <div className="landing-preview" aria-label="Example PadalaPlan summary">
            <div className="preview-card">
              <div className="preview-top">
                <span className="preview-label">This Month&apos;s Padala</span>
                <span className="verified-pill">✓ Verified by PadalaPlan</span>
              </div>
              <div className="preview-amount mono">₱62,209</div>
              <div className="preview-split">
                <div>
                  <span>Bills</span>
                  <strong className="mono">₱31,105</strong>
                </div>
                <div>
                  <span>Savings</span>
                  <strong className="mono">₱12,442</strong>
                </div>
                <div>
                  <span>Allowance</span>
                  <strong className="mono">₱18,663</strong>
                </div>
              </div>
              <div className="preview-rows">
                <div className="preview-row">
                  <div>
                    <strong>Meralco Electricity</strong>
                    <span className="muted">GCash Ref #884129 · Marked by Mom</span>
                  </div>
                  <span className="status-chip is-paid">Verified Paid</span>
                </div>
                <div className="preview-row">
                  <div>
                    <strong>Water Utility (Maynilad)</strong>
                    <span className="muted">Maya #552910 · Receipt attached</span>
                  </div>
                  <span className="status-chip is-paid">Verified Paid</span>
                </div>
                <div className="preview-row">
                  <div>
                    <strong>Home Fiber Internet</strong>
                    <span className="muted">Due 24th · ₱1,699</span>
                  </div>
                  <span className="status-chip">Pending</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="trust-strip" aria-label="Privacy and security">
          <div className="trust-strip-inner">
            <span>Zero bank logins</span>
            <span className="trust-dot" aria-hidden="true">·</span>
            <span>Encrypted passwords</span>
            <span className="trust-dot" aria-hidden="true">·</span>
            <span>Private by default</span>
            <span className="trust-dot" aria-hidden="true">·</span>
            <span>Works on any phone</span>
            <span className="trust-dot" aria-hidden="true">·</span>
            <span>One-tap Large Text for parents &amp; seniors</span>
          </div>
        </section>

        <section className="landing-section" id="how-it-works">
          <div className="landing-section-head">
            <p className="eyebrow">Simple 3-step workflow</p>
            <h2>Designed so anyone in the family can use it in seconds.</h2>
          </div>
          <div className="steps-grid">
            <article className="step-card">
              <span className="step-num">1</span>
              <h3>Log or paste an SMS</h3>
              <p>
                Enter your remittance or paste a Wise, Remitly, or GCash text. PadalaPlan fills in the numbers and checks if you paid extra in fees.
              </p>
            </article>
            <article className="step-card">
              <span className="step-num">2</span>
              <h3>Family marks bills paid with proof</h3>
              <p>
                Your family in the Philippines gets a simple checklist. When they pay a bill, they tap Mark Paid, add the reference #, and attach a receipt photo.
              </p>
            </article>
            <article className="step-card">
              <span className="step-num">3</span>
              <h3>Share one verified link</h3>
              <p>
                Generate a read-only weekly link for Messenger or Viber. Every number, timestamp, and receipt comes straight from the locked record.
              </p>
            </article>
          </div>
        </section>

        <section className="landing-section" id="pricing">
          <div className="landing-section-head">
            <p className="eyebrow">Transparent pricing</p>
            <h2>Start free. Upgrade only when your household grows.</h2>
          </div>
          <div className="pricing-grid">
            <article className="price-card">
              <p className="price-tier">Free Personal</p>
              <div className="price-fig">
                <strong className="mono">₱0</strong>
                <span>forever</span>
              </div>
              <p className="muted">Everything you need to track monthly padala, bills, and verified summaries.</p>
              <ul className="price-list">
                <li>Unlimited manual &amp; SMS remittance logs</li>
                <li>Bills checklist with reference # &amp; receipt photos</li>
                <li>Verified weekly links with receipt proof</li>
                <li>CSV export of padala, bills &amp; monthly split</li>
                <li>Family invite codes for multi-device sync</li>
              </ul>
              <button type="button" className="btn-secondary" onClick={onGetStarted}>
                Start Free
              </button>
            </article>

            <article className="price-card price-card-featured">
              <div className="price-card-top">
                <p className="price-tier">OFW Family Plan</p>
                <span className="verified-pill">Most Popular</span>
              </div>
              <div className="price-fig">
                <strong className="mono">₱199</strong>
                <span>/ month</span>
              </div>
              <p className="muted">Planned paid plan for larger households. Free for everyone during the beta.</p>
              <ul className="price-list">
                <li>Everything in Free Personal</li>
                <li>Multi-currency rate alerts across 18 OFW corridors</li>
                <li>Activity history of who logged or paid what</li>
                <li>CSV export of padala, bills &amp; monthly split</li>
              </ul>
              <button type="button" className="btn-primary" onClick={onGetStarted}>
                Get Started Free
              </button>
            </article>
          </div>
        </section>
      </main>

      <footer className="landing-footer">
        <div className="landing-footer-inner">
          <span>© 2026 ZENYX · PadalaPlan</span>
          <div className="landing-footer-links">
            <button type="button" className="landing-link-btn" onClick={onOpenHelp}>
              Help Center
            </button>
            <button type="button" className="landing-link-btn" onClick={onTryDemo}>
              Interactive Demo
            </button>
            <a className="landing-link-btn" href="/privacy">
              Privacy
            </a>
            <a className="landing-link-btn" href="/terms">
              Terms
            </a>
            <a className="landing-link-btn" href="/account-deletion">
              Delete account
            </a>
            <button type="button" className="landing-link-btn" onClick={onLogin}>
              Log in
            </button>
          </div>
        </div>
      </footer>
    </div>
  )
}
