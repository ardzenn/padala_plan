import type { LegalPath } from '../data/legal'
import { LEGAL_DOCUMENTS, LEGAL_PATHS, NO_FINANCIAL_FEATURES_STATEMENT } from '../data/legal'

export function LegalPage({ path, onNavigate }: { path: LegalPath; onNavigate: (path: string) => void }) {
  const doc = LEGAL_DOCUMENTS[path]
  const link = (to: string, label: string) => (
    <a
      key={to}
      href={to}
      aria-current={path === to ? 'page' : undefined}
      onClick={(e) => {
        e.preventDefault()
        onNavigate(to)
      }}
    >
      {label}
    </a>
  )

  return (
    <div className="legal-page" data-testid={'legal-' + path.slice(1)}>
      <header className="legal-nav">
        {link('/', 'PadalaPlan')}
        <nav aria-label="Policies">{LEGAL_PATHS.map((p) => link(p, LEGAL_DOCUMENTS[p].nav))}</nav>
      </header>
      <main className="legal-main">
        <h1>{doc.title}</h1>
        <p className="legal-guardrail">{NO_FINANCIAL_FEATURES_STATEMENT}</p>
        {doc.intro.map((p) => (
          <p key={p}>{p}</p>
        ))}
        {doc.blocks.map((block) => (
          <section key={block.heading}>
            <h2>{block.heading}</h2>
            {block.paragraphs?.map((p) => <p key={p}>{p}</p>)}
            {block.bullets && (
              <ul>
                {block.bullets.map((b) => (
                  <li key={b}>{b}</li>
                ))}
              </ul>
            )}
          </section>
        ))}
      </main>
    </div>
  )
}
