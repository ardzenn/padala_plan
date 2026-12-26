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
  { id: 'guides', label: 'Guides & Privacy', defaultSlug: 'sms-parser' },
]

export const DOCS_GROUPS: { id: string; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'workspace', label: 'Workspace' },
  { id: 'security', label: 'Privacy' },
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
          'Your notebook is saved in this browser, on this phone. There is no account and no online copy. PadalaPlan never asks for Wise, GCash, Maya, or bank credentials.',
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
          { title: 'Enter the transfer', body: 'Add the amount, provider, and fee. PadalaPlan estimates the pesos received.' },
          { title: 'Review the split', body: 'Bills, savings, and allowance update from the month total.' },
        ],
      },
      {
        id: 'rates',
        heading: 'Rates and alerts',
        paragraphs: [
          'The Rates tab estimates what Wise, Remitly, and Taptap Send would deliver, based on typical fees. You can set a target rate, and the app shows a notice when you open it and the rate has been reached.',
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
          'Family View shows the month total, unpaid bills, and savings in English or Tagalog. Mark a bill paid, then send your update so the sender can see it.',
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
    slug: 'sharing',
    title: 'Sharing with family',
    subtitle: 'How update links work between two phones.',
    tab: 'getting-started',
    group: 'workspace',
    icon: 'repeat',
    sections: [
      {
        id: 'send',
        heading: 'Send and receive updates',
        steps: [
          { title: 'Sender: open Share', body: 'Tap Send or Copy message, then paste it into Messenger or Viber.' },
          { title: 'Family: open the link', body: 'Enter your name to open the checklist. Mark bills paid, then send your update back.' },
          { title: 'Sender: add the reply', body: 'Copy the reply, open PadalaPlan, tap "I received an update", and paste. Check the changes, then add them.' },
        ],
        callout: {
          tone: 'tip',
          title: 'Why paste instead of tapping the link?',
          body: 'Chat apps open links in their own browser, which cannot see the notebook saved in Chrome, Safari, or your Home Screen app. Pasting always works.',
        },
      },
      {
        id: 'rules',
        heading: 'Which change wins',
        bullets: [
          'The sender decides the bills, amounts, transfers, and split.',
          'Anyone in the family can mark a bill paid. The latest change wins.',
          'Opening the same link twice does no harm.',
          'Links include transfers from this month and last month. Receipt photos stay on the phone that added them.',
        ],
      },
    ],
  },
  {
    slug: 'security',
    title: 'Privacy and backups',
    subtitle: 'Where your records are, and how not to lose them.',
    tab: 'guides',
    group: 'security',
    icon: 'shield',
    sections: [
      {
        id: 'backups',
        heading: 'Save a backup',
        steps: [
          { title: 'Tap your name', body: 'It is at the top of the app.' },
          { title: 'Save backup file', body: 'Keep the file in your email, Google Drive, or computer. It is not locked, so keep it private.' },
          { title: 'Restore when needed', body: 'On a new phone, open PadalaPlan, choose Restore backup, and pick the file.' },
        ],
        callout: {
          tone: 'security',
          title: 'There is no online copy',
          body: 'If your phone is lost or browser data is cleared, nobody can recover your records without your backup file.',
        },
      },
      {
        id: 'questions',
        heading: 'Common questions',
        faqs: [
          { q: 'Does PadalaPlan store bank passwords?', a: 'No. There is no bank or e-wallet login.' },
          { q: 'Can I use it offline?', a: 'Yes, after your first visit. Sending an update and refreshing exchange rates need a connection.' },
          { q: 'Can I cancel a link I sent?', a: 'No. Anyone who has the link can read it, so send it only to people you trust.' },
          { q: 'Are the records verified?', a: 'No. They are what each person typed. PadalaPlan does not check with banks or billers.' },
        ],
      },
    ],
  },
]

export function getArticleBySlug(slug: string): HelpArticle {
  return HELP_ARTICLES.find((article) => article.slug === slug) ?? HELP_ARTICLES[0]
}
