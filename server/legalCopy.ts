import {
  APP_NAME,
  APP_PACKAGE,
  BACKUP_RETENTION_WINDOW,
  DATA_PRIVACY_CONTACT_LINE,
  DPO_EMAIL,
  LEGAL_LAST_UPDATED,
  LOG_RETENTION_WINDOW,
  NO_FINANCIAL_FEATURES_STATEMENT,
  NPC_DPO_REGISTRATION_NOTE,
  OPERATOR_ADDRESS,
  OPERATOR_LEGAL_NAME,
  PROOF_LINK_TTL_DAYS,
  PUBLIC_ORIGIN,
  SUPPORT_EMAIL,
} from './legalConfig.ts'

export interface LegalBlock {
  heading?: string
  id?: string
  paragraphs?: string[]
  bullets?: string[]
}

export interface LegalDocument {
  path: '/privacy' | '/terms' | '/account-deletion'
  title: string
  eyebrow: string
  intro: string[]
  blocks: LegalBlock[]
}

const operatorLine = `${OPERATOR_LEGAL_NAME}, ${OPERATOR_ADDRESS}`

export const PRIVACY_DOCUMENT: LegalDocument = {
  path: '/privacy',
  title: 'Privacy Policy',
  eyebrow: `${APP_NAME} · ${APP_PACKAGE}`,
  intro: [
    `This Privacy Policy explains how ${APP_NAME} ("PadalaPlan") collects, uses, stores, and deletes information. Developer / operator: ${operatorLine}. Support: ${SUPPORT_EMAIL}. Privacy / data privacy contact: ${DATA_PRIVACY_CONTACT_LINE}. ${NPC_DPO_REGISTRATION_NOTE} Last updated: ${LEGAL_LAST_UPDATED}.`,
    `${APP_NAME} is a manual household remittance record-tracker, bill handoff, and savings planner for OFW senders and families in the Philippines. ${NO_FINANCIAL_FEATURES_STATEMENT} PadalaPlan does not hold balances, process payments, or operate as a remittance company, bank, e-money issuer, or money service business.`,
  ],
  blocks: [
    {
      heading: 'Who is responsible',
      paragraphs: [
        `The operator named above is the personal information controller for hosted ${APP_NAME} accounts. Local offline use on a single device stays on that device until you create an account and choose to sync.`,
      ],
    },
    {
      heading: 'Information we collect',
      bullets: [
        'Account information: email address, display name, password hash, household role (OFW sender or family member), and household name.',
        'Manual household records you enter: remittance logs, bill and savings items, budget split, optional payment references, optional receipt photos, and activity history of who logged or marked an item.',
        'Optional pasted SMS or receipt text that you choose to parse on-device or through the signed-in app. Raw remittance notes and pasted SMS text are never written to operational logs.',
        'Session cookies required to keep you signed in, plus technical security data such as request time and a minimized abuse-prevention signal.',
        'If you create a public proof link, a time-limited snapshot of the household summary used to render that link.',
      ],
    },
    {
      heading: 'How we use information',
      bullets: [
        'To provide the household record-tracker, family sync, invite codes, and optional public proof links.',
        'To authenticate you, protect accounts, and keep household records isolated from other households.',
        'To honor deletion, retention, and Philippine Data Privacy Act (RA 10173) requests.',
      ],
      paragraphs: [
        'We do not sell personal information, run advertising SDKs, or share household records with data brokers. We do not connect to banks or e-wallets, and we never ask for Wise, Remitly, GCash, Maya, or bank passwords.',
      ],
    },
    {
      heading: 'Household sharing and public proof links',
      paragraphs: [
        `Authorized household members can see shared household records. Optional public proof links expire after ${PROOF_LINK_TTL_DAYS} days, can be revoked earlier, and are deleted immediately when the household owner deletes the account. Anyone with a live proof link can view the snapshot until it expires or is revoked.`,
      ],
    },
    {
      heading: 'Transit encryption and hosting',
      paragraphs: [
        `${APP_NAME} is served over HTTPS/TLS on ${PUBLIC_ORIGIN} and inside the Android WebView package ${APP_PACKAGE}. Cleartext HTTP is blocked in the Android release configuration. Hosted records are stored on the application server. Cross-border hosting details for overseas OFW users will be completed with the Railway region before real-user publication.`,
      ],
    },
    {
      id: 'data-retention',
      heading: 'Data retention',
      bullets: [
        'Live account, remittance, bill, savings, receipt, and activity records stay until you delete the account.',
        `Anonymized operational and security logs are retained for ${LOG_RETENTION_WINDOW} in minimized form for abuse prevention, service stability, and security auditing, then purged. Raw remittance notes and pasted SMS text are never logged.`,
        `Production encrypted disaster-recovery backups remain OFF during the fictional-practice preview. Once production backups are enabled, rolling encrypted backups expire automatically within ${BACKUP_RETENTION_WINDOW}.`,
        `During that rolling backup window we retain only a minimal, non-PII deletion tombstone hash so a restore cannot resurrect a deleted account. The tombstone stores no email, name, phone number, or financial data.`,
        `Public proof links expire after ${PROOF_LINK_TTL_DAYS} days and are never re-enabled after deletion or restore.`,
      ],
    },
    {
      heading: 'Account deletion',
      paragraphs: [
        `You can permanently delete your account in the app (Settings → Account & Privacy → Delete Account) or follow the public instructions at ${PUBLIC_ORIGIN}/account-deletion. Deletion is an immediate hard delete of live records. Household-owner deletion cascades the full household-pair record set. See the account deletion page for the exact data removed.`,
      ],
    },
    {
      heading: 'Your rights under RA 10173',
      paragraphs: [
        `You may request access, correction, or deletion of personal information, and you may withdraw consent for optional processing such as public proof links, subject to the audit-history design of household records. Receipt confirmation history is append-only while the account exists; full account deletion permanently purges that history. Contact ${DATA_PRIVACY_CONTACT_LINE} for privacy requests. ${NPC_DPO_REGISTRATION_NOTE}`,
      ],
    },
    {
      heading: 'Children',
      paragraphs: [
        `${APP_NAME} is intended for adult OFW senders and adult household members. It is not directed at children.`,
      ],
    },
    {
      heading: 'Contact',
      paragraphs: [
        `Privacy / data privacy contact: ${DATA_PRIVACY_CONTACT_LINE}. General support: ${SUPPORT_EMAIL}. Public address: ${OPERATOR_ADDRESS}. Operator: ${OPERATOR_LEGAL_NAME}. ${NPC_DPO_REGISTRATION_NOTE}`,
      ],
    },
  ],
}

export const TERMS_DOCUMENT: LegalDocument = {
  path: '/terms',
  title: 'Terms of Service',
  eyebrow: `${APP_NAME} · ${APP_PACKAGE}`,
  intro: [
    `These Terms of Service govern use of ${APP_NAME} ("PadalaPlan"), operated by ${operatorLine}. Last updated: ${LEGAL_LAST_UPDATED}. By creating an account or using the hosted service you agree to these terms and to the Privacy Policy at ${PUBLIC_ORIGIN}/privacy.`,
    `${NO_FINANCIAL_FEATURES_STATEMENT}`,
  ],
  blocks: [
    {
      heading: 'The service',
      paragraphs: [
        `${APP_NAME} is a manual household remittance record-tracker, bill handoff, and savings planner. You type or paste records of transfers that already happened elsewhere. PadalaPlan stores and displays those household records so senders and families can stay aligned.`,
      ],
    },
    {
      heading: 'No financial features',
      bullets: [
        'PadalaPlan does not move money, hold balances, issue e-money, or process payments.',
        'PadalaPlan does not connect to banks, e-wallets, or remittance operators, and it does not verify that a transfer occurred.',
        'PadalaPlan is not a bank, remittance company, money service business, or BSP-supervised financial institution.',
        'PadalaPlan does not provide financial, investment, tax, or legal advice, and it does not recommend personalized savings targets or budgeting actions.',
        'Displayed FX figures, fee notes, and household splits are informational records or estimates only. You remain responsible for any transfer you make through a third-party provider.',
      ],
    },
    {
      heading: 'Accounts and household use',
      bullets: [
        'You must provide accurate account information and keep your password private. Family members join with a one-time invite code and their own login.',
        'The household owner (OFW sender) controls invites and household settings. Family members can view shared records and mark bills paid.',
        'You are responsible for records you enter and for any public proof link you choose to share.',
        'The service is for adult users. Do not submit another person\'s data unless you are authorized to keep that household record.',
      ],
    },
    {
      heading: 'Acceptable use',
      bullets: [
        'Do not attempt to access another household, disrupt the service, or misuse invite codes or proof links.',
        'Do not use PadalaPlan to process payments, solicit funds, or present the app as a bank or remittance service.',
        'Fictional-practice preview users must use synthetic practice data only.',
      ],
    },
    {
      heading: 'Deletion and termination',
      paragraphs: [
        `You may delete your account at any time from Settings → Account & Privacy → Delete Account, or by following ${PUBLIC_ORIGIN}/account-deletion. Owner deletion immediately hard-deletes the full household-pair record set. We may suspend accounts that abuse the service or put other households at risk.`,
      ],
    },
    {
      heading: 'Disclaimers',
      paragraphs: [
        `${APP_NAME} is provided as a record-keeping tool. We do not guarantee that a third-party transfer arrived, that a pasted SMS was parsed perfectly, or that a household member marked a bill correctly. To the extent permitted by Philippine law, the operator is not liable for losses arising from third-party remittance providers, device loss, or records you chose to share.`,
      ],
    },
    {
      heading: 'Contact',
      paragraphs: [
        `Support: ${SUPPORT_EMAIL}. Privacy / data privacy contact: ${DATA_PRIVACY_CONTACT_LINE}. Operator: ${OPERATOR_LEGAL_NAME}, ${OPERATOR_ADDRESS}. ${NPC_DPO_REGISTRATION_NOTE}`,
      ],
    },
  ],
}

export const ACCOUNT_DELETION_DOCUMENT: LegalDocument = {
  path: '/account-deletion',
  title: 'Delete Your PadalaPlan Account and Data',
  eyebrow: `${APP_NAME} · ${APP_PACKAGE}`,
  intro: [
    `Developer / Operator: ${OPERATOR_LEGAL_NAME}. Last Updated: ${LEGAL_LAST_UPDATED}.`,
    `${APP_NAME} is a manual household remittance record-tracker, bill handoff, and savings planner. ${NO_FINANCIAL_FEATURES_STATEMENT}`,
  ],
  blocks: [
    {
      heading: '1. How to Delete Your Account',
      paragraphs: [
        'You can permanently delete your PadalaPlan account and associated data in either of two ways:',
      ],
      bullets: [
        'In-App / Web App (Fastest): Open PadalaPlan → Settings → Account & Privacy → Delete Account, review the deletion warning, and confirm. Deleting your account or signing out also clears local browser and Android WebView session storage (CookieManager, localStorage, cache) on your device.',
        `Web Request (No App Required): If you no longer have the app installed, submit a deletion request at ${PUBLIC_ORIGIN}/account-deletion or email ${DPO_EMAIL} from your registered email address with the subject line "PadalaPlan Account Deletion Request".`,
      ],
    },
    {
      heading: '2. What Data Is Deleted (Immediate Hard Delete — Option A)',
      paragraphs: [
        'Once confirmed, we immediately and permanently hard-delete from our live database:',
      ],
      bullets: [
        'Your account profile, login credentials, and all active sessions across devices',
        'Manual remittance records, bill entries, savings targets/actuals, and household notes',
        'Family receipt confirmation entries (Received, Not received, Amount-correction audit history)',
        `All active ${PROOF_LINK_TTL_DAYS}-day public proof links (revoked immediately upon deletion)`,
      ],
    },
    {
      heading: '3. Household-Pair Deletion Rule (Full Household Cascade — Choice 3A)',
      bullets: [
        'Household Owner Deletion: When the household owner deletes their account, the entire shared household workspace and all associated household-pair records (remittance entries, bills, savings plans, receipt confirmation history, and active share links) are immediately and permanently deleted. A clear warning is displayed before confirmation so the owner can notify their household partner first.',
        'Non-Owner Family Member Deletion: When a non-owner family member deletes their account, their profile, credentials, and household access are immediately deleted, and their personal identifiers are scrubbed from the household view.',
      ],
      paragraphs: ['Deletion is permanent and cannot be undone.'],
    },
    {
      id: 'data-retention',
      heading: '4. Limited Retention Window & Backup Expiry',
      bullets: [
        `Anonymized operational & security logs: Retained for ${LOG_RETENTION_WINDOW} in anonymized/minimized form strictly for abuse prevention, service stability, and security auditing, then purged automatically. Raw remittance notes and pasted SMS text are never logged.`,
        `Encrypted disaster-recovery backups: Production backups remain OFF during fictional-practice preview. Once production backups are enabled, rolling encrypted backups expire automatically within ${BACKUP_RETENTION_WINDOW}. We retain only a minimal, non-PII deletion tombstone hash during that rolling backup window so that any disaster-recovery restore automatically suppresses deleted accounts and never resurrects erased data.`,
      ],
    },
    {
      heading: '5. Contact & Data Privacy Rights',
      paragraphs: [
        `For deletion assistance or Philippine Data Privacy Act (RA 10173) inquiries, contact ${DATA_PRIVACY_CONTACT_LINE}. Support: ${SUPPORT_EMAIL}. Operator address: ${OPERATOR_ADDRESS}. ${NPC_DPO_REGISTRATION_NOTE}`,
      ],
    },
  ],
}

export const LEGAL_DOCUMENTS: Record<LegalDocument['path'], LegalDocument> = {
  '/privacy': PRIVACY_DOCUMENT,
  '/terms': TERMS_DOCUMENT,
  '/account-deletion': ACCOUNT_DELETION_DOCUMENT,
}

export function getLegalDocument(path: string): LegalDocument | null {
  if (path === '/privacy' || path === '/terms' || path === '/account-deletion') {
    return LEGAL_DOCUMENTS[path]
  }
  return null
}
