import { useMemo, useState } from 'react'
import type { BudgetItem, Padala, Split } from '../types'
import { buildDigest } from '../utils/smartEngine'
import type { DigestLang } from '../utils/smartEngine'
import { Card, SectionHead } from './ui'

export function WeeklyDigest({
  padalas,
  items,
  split,
  monthTotalPhp,
  rates,
  familyName,
  lang,
  onLang,
}: {
  padalas: Padala[]
  items: BudgetItem[]
  split: Split
  monthTotalPhp: number
  rates: Record<string, number>
  familyName: string
  lang: DigestLang
  onLang: (l: DigestLang) => void
}) {
  const [copied, setCopied] = useState(false)
  const text = useMemo(
    () => buildDigest({ padalas, items, split, monthTotalPhp, midRates: rates, familyName }, lang),
    [padalas, items, split, monthTotalPhp, rates, familyName, lang],
  )

  const copy = async () => {
    let ok = false
    try {
      await navigator.clipboard.writeText(text)
      ok = true
    } catch {
      const ta = document.createElement('textarea')
      ta.value = text
      ta.style.position = 'fixed'
      ta.style.opacity = '0'
      document.body.appendChild(ta)
      ta.select()
      try {
        ok = document.execCommand('copy')
      } catch {
        ok = false
      }
      ta.remove()
    }
    if (ok) {
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    }
  }

  return (
    <Card className="digest" id="digest">
      <SectionHead
        eyebrow={lang === 'en' ? 'Smart weekly digest' : 'Lingguhang buod'}
        title={lang === 'en' ? 'This week, in plain words' : 'Ngayong linggo, sa simpleng salita'}
        aside={
          <div className="seg-group lang-switch" role="radiogroup" aria-label="Digest language">
            <button role="radio" aria-checked={lang === 'en'} className={lang === 'en' ? 'is-active' : ''} onClick={() => onLang('en')} data-testid="digest-en">
              English
            </button>
            <button role="radio" aria-checked={lang === 'tl'} className={lang === 'tl' ? 'is-active' : ''} onClick={() => onLang('tl')} data-testid="digest-tl">
              Tagalog
            </button>
          </div>
        }
      />
      <pre className="digest-text" data-testid="digest-text" lang={lang}>
        {text}
      </pre>
      <div className="digest-actions">
        <button className="btn btn-primary" onClick={() => void copy()} data-testid="digest-copy">
          {copied ? 'Copied!' : 'Copy for Messenger / Viber'}
        </button>
        <span className="aside-note" aria-live="polite">
          {copied ? (lang === 'en' ? 'Paste it into your family chat.' : 'I-paste na sa family chat.') : ''}
        </span>
      </div>
    </Card>
  )
}
