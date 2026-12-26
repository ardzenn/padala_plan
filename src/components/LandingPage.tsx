import { TextSizeControl } from './TextSizeControl'
import { BrandMark } from './BrandMark'

export function LandingPage({
  onGetStarted,
  onReceive,
  onTryDemo,
  onOpenHelp,
}: {
  onGetStarted: () => void
  onReceive: () => void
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
            <BrandMark />
            <span className="brand-text">
              <span className="brand-name">PadalaPlan</span>
              <span className="brand-sub">by ZENYX</span>
            </span>
          </a>

          <nav className="landing-links" aria-label="Primary">
            <a href="#how-it-works">How it works</a>
            <a href="#your-data">Your data</a>
            <button type="button" className="landing-link-btn" onClick={onOpenHelp} data-testid="landing-help">
              Help Center
            </button>
          </nav>

          <div className="landing-nav-actions">
            <TextSizeControl variant="compact" />
            <button type="button" className="btn-ghost" onClick={onReceive} data-testid="landing-receive">
              I have a link
            </button>
            <button type="button" className="btn-primary" onClick={onGetStarted} data-testid="landing-get-started">
              Start free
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
              Track remittances, bills, and ipon on your phone, then send your family an update on Messenger or Viber.
            </p>
            <div className="landing-cta-row">
              <button type="button" className="btn-primary btn-lg" onClick={onGetStarted} data-testid="hero-get-started">
                Start free
              </button>
              <button type="button" className="btn-secondary btn-lg" onClick={onTryDemo} data-testid="hero-try-demo">
                Try Interactive Demo
              </button>
              <button type="button" className="btn-secondary btn-lg" onClick={onReceive} data-testid="hero-receive">
                I received a link
              </button>
            </div>
            <p className="landing-footnote">No account. No bank login. Works offline after your first visit.</p>
          </div>

          <div className="landing-preview" aria-label="Example PadalaPlan summary">
            <div className="preview-card">
              <div className="preview-top">
                <span className="preview-label">This Month&apos;s Padala</span>
                <span className="verified-pill">Example</span>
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
                  <span className="status-chip is-paid">Paid</span>
                </div>
                <div className="preview-row">
                  <div>
                    <strong>Water Utility (Maynilad)</strong>
                    <span className="muted">Maya #552910 · Marked by Mom</span>
                  </div>
                  <span className="status-chip is-paid">Paid</span>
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
            <span>No account or password</span>
            <span className="trust-dot" aria-hidden="true">·</span>
            <span>Saved on your phone</span>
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
              <h3>Your family marks bills paid</h3>
              <p>
                They open your link and get a simple checklist in English or Tagalog. When they pay a bill, they tap Mark Paid and add the reference number.
              </p>
            </article>
            <article className="step-card">
              <span className="step-num">3</span>
              <h3>Send updates in your chat</h3>
              <p>
                Send an update link on Messenger or Viber. Your family sends one back, and your notebook adds what they paid.
              </p>
            </article>
          </div>
        </section>

        <section className="landing-section" id="your-data">
          <div className="landing-section-head">
            <p className="eyebrow">Free, with no account</p>
            <h2>Your records stay on your phone.</h2>
          </div>
          <div className="steps-grid">
            <article className="step-card">
              <h3>No sign-up</h3>
              <p>There is no password to remember and no online database holding your family&apos;s money records.</p>
            </article>
            <article className="step-card">
              <h3>You choose who sees it</h3>
              <p>Updates go only where you send them. Anyone with the link can read it, so share it only with family.</p>
            </article>
            <article className="step-card">
              <h3>You keep the backup</h3>
              <p>Save a backup file now and then. If your phone is lost, that file is how you get your records back.</p>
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
              Delete data
            </a>
            <button type="button" className="landing-link-btn" onClick={onReceive}>
              I have a link
            </button>
          </div>
        </div>
      </footer>
    </div>
  )
}
