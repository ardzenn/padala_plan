import { useEffect, useMemo, useRef, useState } from 'react'
import {
  DOCS_GROUPS,
  DOCS_TABS,
  HELP_ARTICLES,
  getArticleBySlug,
  type DocsTabId,
  type HelpArticle,
  type HelpIconName,
} from '../data/helpDocs'

function DocIcon({ name, size = 16 }: { name: HelpIconName; size?: number }) {
  const props = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.75,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true,
  }
  switch (name) {
    case 'compass':
      return (
        <svg {...props}>
          <circle cx="12" cy="12" r="9" />
          <polygon points="15.5 8.5 13.8 13.8 8.5 15.5 10.2 10.2 15.5 8.5" />
        </svg>
      )
    case 'zap':
      return (
        <svg {...props}>
          <polygon points="13 2 4 14 12 14 11 22 20 10 12 10 13 2" />
        </svg>
      )
    case 'repeat':
      return (
        <svg {...props}>
          <polyline points="17 1 21 5 17 9" />
          <path d="M3 11V9a4 4 0 0 1 4-4h14" />
          <polyline points="7 23 3 19 7 15" />
          <path d="M21 13v2a4 4 0 0 1-4 4H3" />
        </svg>
      )
    case 'layout':
      return (
        <svg {...props}>
          <rect x="3" y="3" width="18" height="18" rx="2" />
          <line x1="3" y1="9" x2="21" y2="9" />
          <line x1="9" y1="21" x2="9" y2="9" />
        </svg>
      )
    case 'users':
      return (
        <svg {...props}>
          <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
          <path d="M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>
      )
    case 'pie':
      return (
        <svg {...props}>
          <path d="M21.21 15.89A10 10 0 1 1 8 2.83" />
          <path d="M22 12A10 10 0 0 0 12 2v10z" />
        </svg>
      )
    case 'file-text':
      return (
        <svg {...props}>
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <polyline points="14 2 14 8 20 8" />
          <line x1="8" y1="13" x2="16" y2="13" />
          <line x1="8" y1="17" x2="13" y2="17" />
        </svg>
      )
    case 'trending':
      return (
        <svg {...props}>
          <polyline points="22 7 13.5 15.5 8.5 10.5 2 17" />
          <polyline points="16 7 22 7 22 13" />
        </svg>
      )
    case 'mail':
      return (
        <svg {...props}>
          <rect x="2" y="4" width="20" height="16" rx="2" />
          <polyline points="22 6 12 13 2 6" />
        </svg>
      )
    case 'shield':
      return (
        <svg {...props}>
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
        </svg>
      )
    case 'smartphone':
      return (
        <svg {...props}>
          <rect x="5" y="2" width="14" height="20" rx="2" />
          <line x1="12" y1="18" x2="12.01" y2="18" />
        </svg>
      )
    case 'help':
      return (
        <svg {...props}>
          <circle cx="12" cy="12" r="10" />
          <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
          <line x1="12" y1="17" x2="12.01" y2="17" />
        </svg>
      )
  }
}

interface SearchHit {
  slug: string
  articleTitle: string
  sectionId?: string
  sectionHeading?: string
  excerpt: string
}

export function HelpCenter({
  initialSlug = 'about-padalaplan',
  onSlugChange,
  onBackToApp,
  onTryInParser,
}: {
  initialSlug?: string
  onSlugChange?: (slug: string) => void
  onBackToApp: () => void
  onTryInParser: (sampleText: string) => void
}) {
  const [slug, setSlug] = useState(initialSlug)
  const [query, setQuery] = useState('')
  const [searchFocused, setSearchFocused] = useState(false)
  const [activeHit, setActiveHit] = useState(0)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [activeSectionId, setActiveSectionId] = useState<string>('')
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const searchInputRef = useRef<HTMLInputElement>(null)
  const searchWrapRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    setSlug(initialSlug)
  }, [initialSlug])

  const article: HelpArticle = useMemo(() => getArticleBySlug(slug), [slug])
  const activeTab: DocsTabId = article.tab

  const articleIdx = useMemo(
    () => HELP_ARTICLES.findIndex((a) => a.slug === article.slug),
    [article.slug],
  )
  const prevArticle = articleIdx > 0 ? HELP_ARTICLES[articleIdx - 1] : null
  const nextArticle = articleIdx < HELP_ARTICLES.length - 1 ? HELP_ARTICLES[articleIdx + 1] : null

  const selectArticle = (nextSlug: string, sectionId?: string) => {
    setSlug(nextSlug)
    onSlugChange?.(nextSlug)
    setDrawerOpen(false)
    setSearchFocused(false)
    setQuery('')
    if (sectionId) {
      requestAnimationFrame(() => {
        const el = document.getElementById('doc-' + sectionId)
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
      })
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }

  // Keyboard shortcuts: Cmd/Ctrl+K or '/' focuses docs search
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        searchInputRef.current?.focus()
        setSearchFocused(true)
      } else if (
        e.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA'
      ) {
        e.preventDefault()
        searchInputRef.current?.focus()
        setSearchFocused(true)
      } else if (e.key === 'Escape') {
        setSearchFocused(false)
        setDrawerOpen(false)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // Close search dropdown on outside click
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (searchWrapRef.current && !searchWrapRef.current.contains(e.target as Node)) {
        setSearchFocused(false)
      }
    }
    document.addEventListener('mousedown', onClick)
    return () => document.removeEventListener('mousedown', onClick)
  }, [])

  // Track active section in "On this page" TOC
  useEffect(() => {
    const firstId = article.sections[0]?.id ?? ''
    setActiveSectionId(firstId)

    const els = article.sections
      .map((s) => document.getElementById('doc-' + s.id))
      .filter((el): el is HTMLElement => Boolean(el))
    if (!els.length || typeof IntersectionObserver === 'undefined') return

    const obs = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((en) => en.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)
        if (visible[0]) {
          setActiveSectionId(visible[0].target.id.replace(/^doc-/, ''))
        }
      },
      { rootMargin: '-120px 0px -65% 0px', threshold: 0 },
    )
    els.forEach((el) => obs.observe(el))
    return () => obs.disconnect()
  }, [article])

  // Instant search across all articles, headings, paragraphs, concepts, and FAQs
  const searchHits: SearchHit[] = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return []
    const hits: SearchHit[] = []
    for (const art of HELP_ARTICLES) {
      if (art.title.toLowerCase().includes(q) || art.subtitle.toLowerCase().includes(q)) {
        hits.push({
          slug: art.slug,
          articleTitle: art.title,
          excerpt: art.subtitle,
        })
      }
      for (const sec of art.sections) {
        const hay = [
          sec.heading,
          ...(sec.paragraphs ?? []),
          ...(sec.bullets ?? []),
          ...(sec.steps?.map((s) => s.title + ' ' + s.body) ?? []),
          ...(sec.concepts?.map((c) => c.lead + ' ' + c.body) ?? []),
          ...(sec.faqs?.map((f) => f.q + ' ' + f.a) ?? []),
        ]
          .join(' ')
          .toLowerCase()
        if (hay.includes(q)) {
          hits.push({
            slug: art.slug,
            articleTitle: art.title,
            sectionId: sec.id,
            sectionHeading: sec.heading,
            excerpt:
              sec.paragraphs?.[0] ??
              sec.steps?.[0]?.body ??
              sec.concepts?.[0]?.body ??
              sec.faqs?.[0]?.q ??
              art.subtitle,
          })
        }
      }
    }
    return hits.slice(0, 8)
  }, [query])

  useEffect(() => {
    setActiveHit(0)
  }, [query])

  const copySnippet = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text)
    } catch {
      const ta = document.createElement('textarea')
      ta.value = text
      document.body.appendChild(ta)
      ta.select()
      document.execCommand('copy')
      document.body.removeChild(ta)
    }
    setCopiedId(id)
    setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800)
  }

  const jumpToSection = (id: string) => {
    setActiveSectionId(id)
    const el = document.getElementById('doc-' + id)
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const groupLabel = DOCS_GROUPS.find((g) => g.id === article.group)?.label ?? 'Overview'

  return (
    <div className="docs-shell view-enter" data-testid="help-center">
      {/* Top Docs Sub-Header (Fern Docs style) */}
      <div className="docs-subbar">
        <div className="docs-subbar-inner">
          <div className="docs-subbar-left">
            <button
              type="button"
              className="docs-mobile-toggle"
              onClick={() => setDrawerOpen((v) => !v)}
              aria-expanded={drawerOpen}
              aria-label="Toggle documentation menu"
              data-testid="docs-mobile-menu-btn"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <line x1="3" y1="6" x2="21" y2="6" />
                <line x1="3" y1="12" x2="21" y2="12" />
                <line x1="3" y1="18" x2="21" y2="18" />
              </svg>
              <span>Docs</span>
            </button>

            <nav className="docs-tabs" aria-label="Help Center sections">
              {DOCS_TABS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  className={'docs-tab' + (activeTab === t.id ? ' is-active' : '')}
                  onClick={() => selectArticle(t.defaultSlug)}
                  data-testid={'docs-tab-' + t.id}
                >
                  {t.label}
                </button>
              ))}
            </nav>
          </div>

          <div className="docs-subbar-right">
            <div className="docs-search" ref={searchWrapRef}>
              <svg
                className="docs-search-icon"
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                aria-hidden="true"
              >
                <circle cx="11" cy="11" r="7" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
              <input
                ref={searchInputRef}
                type="search"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value)
                  setSearchFocused(true)
                }}
                onFocus={() => setSearchFocused(true)}
                onKeyDown={(e) => {
                  if (!searchHits.length) return
                  if (e.key === 'ArrowDown') {
                    e.preventDefault()
                    setActiveHit((i) => (i + 1) % searchHits.length)
                  } else if (e.key === 'ArrowUp') {
                    e.preventDefault()
                    setActiveHit((i) => (i - 1 + searchHits.length) % searchHits.length)
                  } else if (e.key === 'Enter') {
                    e.preventDefault()
                    const hit = searchHits[activeHit]
                    if (hit) selectArticle(hit.slug, hit.sectionId)
                  }
                }}
                placeholder="Search docs..."
                aria-label="Search documentation"
                data-testid="docs-search-input"
              />
              {!query && <kbd className="docs-kbd">⌘K</kbd>}

              {searchFocused && query.trim() && (
                <div className="docs-search-results" role="listbox" data-testid="docs-search-results">
                  {searchHits.length === 0 ? (
                    <div className="docs-search-empty">No matching guides for “{query}”.</div>
                  ) : (
                    searchHits.map((hit, idx) => (
                      <button
                        key={hit.slug + '-' + (hit.sectionId ?? 'root') + '-' + idx}
                        type="button"
                        role="option"
                        aria-selected={idx === activeHit}
                        className={'docs-search-hit' + (idx === activeHit ? ' is-active' : '')}
                        onClick={() => selectArticle(hit.slug, hit.sectionId)}
                      >
                        <span className="docs-hit-title">
                          {hit.articleTitle}
                          {hit.sectionHeading ? <span className="docs-hit-sec"> · {hit.sectionHeading}</span> : null}
                        </span>
                        <span className="docs-hit-excerpt">{hit.excerpt}</span>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>

            <button
              type="button"
              className="btn btn-small docs-back-btn"
              onClick={onBackToApp}
              data-testid="docs-back-to-app"
            >
              ← Back to App
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Sidebar Backdrop */}
      {drawerOpen && <div className="docs-drawer-backdrop" onClick={() => setDrawerOpen(false)} aria-hidden="true" />}

      {/* 3-Column Fern Docs Body */}
      <div className="docs-body">
        {/* Left Sidebar Navigation */}
        <aside className={'docs-sidebar' + (drawerOpen ? ' is-open' : '')} aria-label="Documentation navigation">
          <div className="docs-sidebar-head">
            <span className="docs-sidebar-brand">PadalaPlan Docs</span>
            <button type="button" className="btn btn-ghost btn-small" onClick={() => setDrawerOpen(false)}>
              Close
            </button>
          </div>

          <div className="docs-nav-groups">
            {DOCS_GROUPS.map((group) => {
              const items = HELP_ARTICLES.filter((a) => a.group === group.id)
              return (
                <div key={group.id} className="docs-nav-group">
                  <p className="docs-nav-group-label">{group.label}</p>
                  <ul>
                    {items.map((item) => {
                      const active = item.slug === article.slug
                      return (
                        <li key={item.slug}>
                          <button
                            type="button"
                            className={'docs-nav-item' + (active ? ' is-active' : '')}
                            onClick={() => selectArticle(item.slug)}
                            aria-current={active ? 'page' : undefined}
                            data-testid={'docs-nav-' + item.slug}
                          >
                            <span className="docs-nav-icon">
                              <DocIcon name={item.icon} size={14} />
                            </span>
                            <span>{item.title}</span>
                          </button>
                        </li>
                      )
                    })}
                  </ul>
                </div>
              )
            })}
          </div>

          <div className="docs-sidebar-foot">
            <p className="docs-foot-title">PadalaPlan by ZENYX</p>
            <p className="docs-foot-sub">Private, offline-first OFW remittance &amp; household budgeting.</p>
          </div>
        </aside>

        {/* Center Article Canvas */}
        <article className="docs-article" key={article.slug} data-testid="docs-article">
          <header className="docs-article-head">
            <p className="docs-breadcrumb">
              <span>{activeTab === 'getting-started' ? 'Getting Started' : 'Guides & Security'}</span>
              <span aria-hidden="true">/</span>
              <span>{groupLabel}</span>
            </p>
            <h1 className="docs-title">{article.title}</h1>
            <p className="docs-subtitle">{article.subtitle}</p>
          </header>

          <div className="docs-sections">
            {article.sections.map((sec) => (
              <section key={sec.id} id={'doc-' + sec.id} className="docs-section">
                <h2>{sec.heading}</h2>

                {sec.paragraphs?.map((p, i) => (
                  <p key={i} className="docs-p">
                    {p}
                  </p>
                ))}

                {sec.bullets && (
                  <ul className="docs-ul">
                    {sec.bullets.map((b, i) => (
                      <li key={i}>{b}</li>
                    ))}
                  </ul>
                )}

                {sec.steps && (
                  <ol className="docs-steps">
                    {sec.steps.map((st, i) => (
                      <li key={i} className="docs-step">
                        <span className="docs-step-num" aria-hidden="true">
                          {i + 1}
                        </span>
                        <div className="docs-step-body">
                          <strong>{st.title}</strong>
                          <p>{st.body}</p>
                        </div>
                      </li>
                    ))}
                  </ol>
                )}

                {sec.exploreCards && (
                  <div className="docs-explore-grid" data-testid="docs-explore-grid">
                    {sec.exploreCards.map((card) => (
                      <button
                        key={card.slug}
                        type="button"
                        className="docs-explore-card"
                        onClick={() => selectArticle(card.slug)}
                        data-testid={'docs-explore-' + card.slug}
                      >
                        <span className="docs-explore-icon">
                          <DocIcon name={card.icon} size={17} />
                        </span>
                        <span className="docs-explore-text">
                          <span className="docs-explore-title">{card.title}</span>
                          <span className="docs-explore-desc">{card.description}</span>
                        </span>
                      </button>
                    ))}
                  </div>
                )}

                {sec.concepts && (
                  <div className="docs-concepts">
                    {sec.concepts.map((c, i) => (
                      <p key={i} className="docs-concept">
                        <strong>{c.lead}</strong> {c.body}{' '}
                        {c.linkSlug && c.linkLabel && (
                          <button
                            type="button"
                            className="docs-inline-link"
                            onClick={() => selectArticle(c.linkSlug!)}
                          >
                            See {c.linkLabel} →
                          </button>
                        )}
                      </p>
                    ))}
                  </div>
                )}

                {sec.callout && (
                  <div className={'docs-callout is-' + sec.callout.tone}>
                    <p className="docs-callout-title">{sec.callout.title}</p>
                    <p className="docs-callout-body">{sec.callout.body}</p>
                  </div>
                )}

                {sec.samples && (
                  <div className="docs-samples">
                    {sec.samples.map((s) => (
                      <div key={s.id} className="docs-sample-card">
                        <div className="docs-sample-head">
                          <div>
                            <span className="docs-sample-label">{s.label}</span>
                            {s.note && <span className="docs-sample-note">{s.note}</span>}
                          </div>
                          <div className="docs-sample-actions">
                            <button
                              type="button"
                              className="btn btn-small"
                              onClick={() => void copySnippet(s.id, s.text)}
                            >
                              {copiedId === s.id ? 'Copied' : 'Copy'}
                            </button>
                            <button
                              type="button"
                              className="btn btn-primary btn-small"
                              onClick={() => onTryInParser(s.text)}
                              data-testid={'try-parser-' + s.id}
                            >
                              Try in Parser →
                            </button>
                          </div>
                        </div>
                        <pre className="docs-sample-pre">{s.text}</pre>
                      </div>
                    ))}
                  </div>
                )}

                {sec.faqs && (
                  <div className="docs-faqs">
                    {sec.faqs.map((f, i) => (
                      <div key={i} className="docs-faq-item">
                        <h3>{f.q}</h3>
                        <p>{f.a}</p>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            ))}
          </div>

          {/* Previous / Next Article Pagination */}
          <nav className="docs-pager" aria-label="Article pagination">
            {prevArticle ? (
              <button type="button" className="docs-pager-card" onClick={() => selectArticle(prevArticle.slug)}>
                <span className="docs-pager-dir">← Previous</span>
                <span className="docs-pager-title">{prevArticle.title}</span>
              </button>
            ) : (
              <div />
            )}
            {nextArticle && (
              <button
                type="button"
                className="docs-pager-card is-next"
                onClick={() => selectArticle(nextArticle.slug)}
              >
                <span className="docs-pager-dir">Next →</span>
                <span className="docs-pager-title">{nextArticle.title}</span>
              </button>
            )}
          </nav>
        </article>

        {/* Right Sticky "On this page" TOC */}
        <aside className="docs-toc" aria-label="On this page" data-testid="docs-toc">
          <p className="docs-toc-label">On this page</p>
          <ul>
            {article.sections.map((sec) => (
              <li key={sec.id}>
                <button
                  type="button"
                  className={'docs-toc-link' + (activeSectionId === sec.id ? ' is-active' : '')}
                  onClick={() => jumpToSection(sec.id)}
                  data-testid={'docs-toc-' + sec.id}
                >
                  {sec.heading}
                </button>
              </li>
            ))}
          </ul>
        </aside>
      </div>
    </div>
  )
}
