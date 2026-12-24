export type HelpIconName =
  | 'compass'
  | 'zap'
  | 'repeat'
  | 'layout'
  | 'users'
  | 'pie'
  | 'file-text'
  | 'trending'
  | 'mail'
  | 'shield'
  | 'smartphone'
  | 'help'

export type DocsTabId = 'getting-started' | 'guides'

export interface HelpSection {
  id: string
  heading: string
  paragraphs?: string[]
  bullets?: string[]
  steps?: { title: string; body: string }[]
  concepts?: { lead: string; body: string; linkSlug?: string; linkLabel?: string }[]
  exploreCards?: { slug: string; icon: HelpIconName; title: string; description: string }[]
  callout?: { tone: 'tip' | 'security'; title: string; body: string }
  samples?: { id: string; label: string; note?: string; text: string }[]
  faqs?: { q: string; a: string }[]
}

export interface HelpArticle {
  slug: string
  title: string
  subtitle: string
  tab: DocsTabId
  group: string
  icon: HelpIconName
  sections: HelpSection[]
}

export const DOCS_TABS: { id: DocsTabId; label: string; defaultSlug: string }[] = [
  { id: 'getting-started', label: 'Getting Started', defaultSlug: 'about-padalaplan' },
  { id: 'guides', label: 'Guides & Security', defaultSlug: 'sms-parser' },
]

export const DOCS_GROUPS: { id: string; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'workspace', label: 'Workspace' },
  { id: 'security', label: 'Security' },
]

export const HELP_ARTICLES: HelpArticle[] = [
  {
    slug: 'about-padalaplan',
    title: 'About PadalaPlan',
    subtitle: 'A private tracker for OFW padala, exchange rates, and household splits.',
    tab: 'getting-started',
    group: 'overview',
    icon: 'compass',
    sections: [
      {
        id: 'what-it-is',
        heading: 'What PadalaPlan does',
        paragraphs: [
          'PadalaPlan helps Overseas Filipino Workers and families at home see where every peso of a remittance goes — bills, ipon, and allowance — without sharing bank or e-wallet passwords.',
        ],
        exploreCards: [
          { slug: 'sender-workspace', icon: 'layout', title: 'OFW Sender', description: 'Log padala, compare rates, and split the month.' },
          { slug: 'family-view', icon: 'users', title: 'Family View', description: 'Large-type Taglish view for parents at home.' },
          { slug: 'sms-parser', icon: 'file-text', title: 'SMS parser', description: 'Paste a Wise, Remitly, or GCash confirmation.' },
        ],
      },
      {
        id: 'privacy',
        heading: 'Private by default',
        paragraphs: [
          'The demo workspace stays on this device. Signing in enables household sync; PadalaPlan still never asks for Wise, GCash, Maya, or bank credentials.',
        ],
        callout: {
          tone: 'security',
          title: 'No bank logins',
          body: 'You only log amounts or paste receipts. PadalaPlan does not connect to your bank.',
        },
      },
    ],
  },
  {
    slug: 'sender-workspace',
    title: 'OFW Sender workspace',
    subtitle: 'Track remittances, due dates, and the monthly split.',
    tab: 'getting-started',
    group: 'workspace',
    icon: 'layout',
    sections: [
      {
        id: 'log-padala',
        heading: 'Log a padala',
        steps: [
          { title: 'Open OFW Sender', body: 'Use the Sender tab, then + Log Padala.' },
          { title: 'Enter the transfer', body: 'Add the provider, amount, fee, and pesos received.' },
          { title: 'Review the split', body: 'Bills, savings, and allowance update from the month total.' },
        ],
      },
      {
        id: 'rates',
        heading: 'Rates and alerts',
        paragraphs: [
          'The Rates tab compares typical Wise, Remitly, and Taptap Send outcomes and can alert you when a target peso rate is reached.',
        ],
      },
    ],
  },
  {
    slug: 'family-view',
    title: 'Family View',
    subtitle: 'A large-type summary for relatives in the Philippines.',
    tab: 'getting-started',
    group: 'workspace',
    icon: 'users',
    sections: [
      {
        id: 'using-family-view',
        heading: 'Using Family View',
        paragraphs: [
          'Family View shows the month total, unpaid bills, and a weekly digest in English or Tagalog. Mark a bill paid and attach a receipt photo when you can.',
        ],
      },
    ],
  },
  {
    slug: 'sms-parser',
    title: 'SMS and receipt parser',
    subtitle: 'Paste a confirmation and let PadalaPlan fill in the numbers.',
    tab: 'guides',
    group: 'workspace',
    icon: 'file-text',
    sections: [
      {
        id: 'paste',
        heading: 'Paste a confirmation',
        paragraphs: [
          'Copy the Wise, Remitly, Taptap Send, GCash, or Maya message. PadalaPlan reads the amount, rate, fee, and pesos received.',
        ],
        samples: [
          {
            id: 'wise-usd',
            label: 'Wise · USD → PHP',
            note: 'Worked example',
            text: 'Wise — Transfer receipt\nYou sent: 800.00 USD\nWise fee: 5.46 USD\nExchange rate: 1 USD = 64.1200 PHP\nMaria Dela Cruz received: 50,945.91 PHP',
          },
        ],
      },
    ],
  },
  {
    slug: 'security',
    title: 'Security and household sync',
    subtitle: 'How sign-in, invites, and verified links work.',
    tab: 'guides',
    group: 'security',
    icon: 'shield',
    sections: [
      {
        id: 'accounts',
        heading: 'Accounts',
        bullets: [
          'Sender accounts can invite family with a one-time PADALA code.',
          'Family accounts see Family View and Help Center.',
          'Verified snapshot links can be shared without giving the recipient a password.',
        ],
        callout: {
          tone: 'tip',
          title: 'Keep invite codes private',
          body: 'A family invite is one-time. Share it only with the person joining the household.',
        },
        faqs: [
          { q: 'Does PadalaPlan store bank passwords?', a: 'No. There is no bank or e-wallet login.' },
          { q: 'Can I use it offline?', a: 'Yes. The local workspace and parser work without a network connection.' },
        ],
      },
    ],
  },
]

export function getArticleBySlug(slug: string): HelpArticle {
  return HELP_ARTICLES.find((article) => article.slug === slug) ?? HELP_ARTICLES[0]
}
