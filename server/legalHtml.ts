import { APP_NAME, LEGAL_PATHS, PUBLIC_ORIGIN } from './legalConfig.ts'
import { getLegalDocument, type LegalDocument } from './legalCopy.ts'

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

function renderBlock(block: LegalDocument['blocks'][number]): string {
  const idAttr = block.id ? ` id="${escapeHtml(block.id)}"` : ''
  const heading = block.heading ? `<h2${idAttr}>${escapeHtml(block.heading)}</h2>` : ''
  const paragraphs = (block.paragraphs ?? []).map((p) => `<p>${escapeHtml(p)}</p>`).join('')
  const bullets = block.bullets?.length
    ? `<ul>${block.bullets.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}</ul>`
    : ''
  return `<section>${heading}${paragraphs}${bullets}</section>`
}

export function renderLegalHtml(path: string): string | null {
  const doc = getLegalDocument(path)
  if (!doc) return null

  const nav = LEGAL_PATHS.map((href) => {
    const current = href === doc.path ? ' aria-current="page"' : ''
    const label = href === '/privacy' ? 'Privacy' : href === '/terms' ? 'Terms' : 'Account deletion'
    return `<a href="${href}"${current}>${label}</a>`
  }).join('')

  const intro = doc.intro.map((p) => `<p>${escapeHtml(p)}</p>`).join('')
  const deletionCta =
    doc.path === '/account-deletion'
      ? `<p class="cta"><a class="btn" href="/">Open PadalaPlan to sign in and delete your account</a></p>
         <p>If you are already signed in, open <strong>Settings → Account &amp; Privacy → Delete Account</strong>.</p>`
      : ''

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="robots" content="index,follow" />
    <title>${escapeHtml(doc.title)} · ${APP_NAME}</title>
    <style>
      :root { color-scheme: light; }
      body { margin: 0; background: #FAF9F6; color: #0F2922; font-family: Geist, system-ui, sans-serif; line-height: 1.55; }
      header, main, footer { max-width: 760px; margin: 0 auto; padding: 20px; }
      header { display: flex; justify-content: space-between; gap: 16px; align-items: center; flex-wrap: wrap; }
      a { color: #0D7A5F; }
      nav { display: flex; gap: 12px; flex-wrap: wrap; }
      nav a[aria-current="page"] { font-weight: 700; color: #0F2922; }
      h1 { font-size: 1.8rem; margin: 8px 0 12px; }
      h2 { font-size: 1.15rem; margin: 28px 0 8px; }
      .eyebrow { color: #5E6C66; font-size: 0.85rem; letter-spacing: 0.02em; }
      .cta { margin: 20px 0; }
      .btn { display: inline-block; background: #0F2922; color: #FAF9F6; text-decoration: none; padding: 10px 14px; border-radius: 10px; }
      footer { color: #5E6C66; font-size: 0.9rem; padding-bottom: 40px; }
    </style>
  </head>
  <body>
    <header>
      <a href="/">${APP_NAME}</a>
      <nav aria-label="Compliance">${nav}</nav>
    </header>
    <main data-legal-page="${escapeHtml(doc.path)}">
      <p class="eyebrow">${escapeHtml(doc.eyebrow)}</p>
      <h1>${escapeHtml(doc.title)}</h1>
      ${intro}
      ${deletionCta}
      ${doc.blocks.map(renderBlock).join('\n')}
    </main>
    <footer>
      <p>${APP_NAME} · <a href="${PUBLIC_ORIGIN}/privacy">Privacy</a> · <a href="${PUBLIC_ORIGIN}/terms">Terms</a> · <a href="${PUBLIC_ORIGIN}/account-deletion">Account deletion</a></p>
    </footer>
  </body>
</html>`
}
