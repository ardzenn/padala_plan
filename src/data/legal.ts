/**
 * Public policy text for the no-server version. Keep it matched to what the app really does.
 * Internal note: have a licensed PH attorney review before a wide public launch.
 */
const OPERATOR = 'Ardon Garcia, Barangay 175, Caloocan City, Metro Manila, Philippines'
const CONTACT = 'privacy@padalaplan.asia'
export const PUBLIC_ORIGIN = 'https://padalaplan.asia'
const LAST_UPDATED = '2026-12-26'

export const NO_FINANCIAL_FEATURES_STATEMENT =
  'Manual household record-tracker only. Does not move money, connect to banks, verify transfers, or provide financial advice.'

export const LEGAL_PATHS = ['/privacy', '/terms', '/account-deletion'] as const
export type LegalPath = (typeof LEGAL_PATHS)[number]

export interface LegalDocument {
  title: string
  nav: string
  intro: string[]
  blocks: { heading: string; paragraphs?: string[]; bullets?: string[] }[]
}

export const LEGAL_DOCUMENTS: Record<LegalPath, LegalDocument> = {
  '/privacy': {
    title: 'Privacy Policy',
    nav: 'Privacy',
    intro: [
      `This policy explains how this version of PadalaPlan handles information. Operator: ${OPERATOR}. Contact: ${CONTACT}. Last updated: ${LAST_UPDATED}.`,
      'PadalaPlan has no accounts and no database. Your records are kept in the browser on your own device, and the operator cannot see them.',
    ],
    blocks: [
      {
        heading: 'What stays on your device',
        bullets: [
          'The names you enter, transfers, bills, savings, budget split, payment references, receipt photos, and history.',
          'SMS or receipt text you paste. It is read on your device and is not sent anywhere.',
          'Backup files you save. They are not encrypted, so keep them somewhere private.',
        ],
      },
      {
        heading: 'What happens when you send an update',
        paragraphs: [
          'An update link contains the household name, your name, recent transfers, bills, payment references, and budget split. Receipt photos are not included.',
          'The records are placed after the # sign in the link. Browsers do not send that part to the website host. The chat app you use does receive the full link, and anyone who has the link can read it.',
          'A link cannot be cancelled or expired after you send it. Send it only to people you trust.',
        ],
      },
      {
        heading: 'Services that are contacted',
        bullets: [
          'The website host delivers the app files. Like any web host, it can see technical details such as your IP address and browser type.',
          'open.er-api.com provides daily exchange rates. It can see your IP address, but it receives no household records.',
        ],
        paragraphs: ['PadalaPlan has no advertising, analytics, or tracking cookies.'],
      },
      {
        heading: 'Your control',
        paragraphs: [
          'You can view, correct, export, and erase your records in the app at any time. Because the operator holds no copy, the operator cannot recover, correct, or delete them for you.',
          `For privacy questions, including questions under the Philippine Data Privacy Act (RA 10173), contact ${CONTACT}.`,
        ],
      },
      { heading: 'Children', paragraphs: ['PadalaPlan is intended for adults. It is not directed at children.'] },
    ],
  },
  '/terms': {
    title: 'Terms of Use',
    nav: 'Terms',
    intro: [
      `These terms cover the use of PadalaPlan, operated by ${OPERATOR}. Last updated: ${LAST_UPDATED}. By using PadalaPlan you agree to them.`,
    ],
    blocks: [
      {
        heading: 'What PadalaPlan is',
        paragraphs: ['PadalaPlan is a free notebook for recording transfers that already happened elsewhere, household bills, and savings plans.'],
      },
      {
        heading: 'No financial services',
        bullets: [
          'PadalaPlan does not move money, hold balances, or process payments.',
          'It does not connect to banks, e-wallets, or remittance companies, and it does not check that a transfer or payment happened.',
          'It is not a bank, remittance company, or money service business, and it does not give financial, tax, or legal advice.',
          'Exchange rates, provider comparisons, and fee notes are estimates. Check with the provider before you send.',
        ],
      },
      {
        heading: 'Your responsibilities',
        bullets: [
          'Keep your own backups. Records can be lost if your device is lost, reset, or its browser data is cleared.',
          'Share update links only with people you trust, and only with permission to share the information in them.',
          'Records in a link come from the person who sent it. PadalaPlan does not verify them.',
        ],
      },
      {
        heading: 'Disclaimer',
        paragraphs: [
          'PadalaPlan is provided as is. To the extent Philippine law permits, the operator is not liable for lost records, for transfers made through other providers, or for information you choose to share.',
        ],
      },
      { heading: 'Contact', paragraphs: [`${OPERATOR}. ${CONTACT}`] },
    ],
  },
  '/account-deletion': {
    title: 'Delete your data',
    nav: 'Delete data',
    intro: ['This version of PadalaPlan has no accounts, so there is no online account to delete. Your records are only on your device.'],
    blocks: [
      {
        heading: 'Erase your records',
        bullets: [
          'Open PadalaPlan and tap your name at the top.',
          'Under Erase, type ERASE and tap Erase my notebook.',
          'You can also clear this website’s data in your browser settings.',
        ],
      },
      {
        heading: 'What erasing does not remove',
        paragraphs: ['Backup files you saved, links you already sent, and the notebooks on your family’s phones are not affected. Delete those separately.'],
      },
      {
        heading: 'Used an earlier version with an account?',
        paragraphs: [`Email ${CONTACT} from your registered address with the subject "PadalaPlan Account Deletion Request".`],
      },
    ],
  },
}
