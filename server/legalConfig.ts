/**
 * Central operator placeholders for public compliance pages.
 * Ardon can replace these four constants before publishing to real users.
 * Keep the bracketed tokens until the licensed-operator details are confirmed.
 */
export const OPERATOR_LEGAL_NAME = '[OPERATOR_LEGAL_NAME]'
export const OPERATOR_ADDRESS = '[OPERATOR_ADDRESS]'
export const SUPPORT_EMAIL = '[SUPPORT_EMAIL]'
export const DPO_EMAIL = '[DPO_EMAIL]'

export const APP_NAME = 'PadalaPlan'
export const APP_PACKAGE = 'com.zenyx.padalaplan'
export const PUBLIC_ORIGIN = 'https://padalaplan.asia'
export const LEGAL_LAST_UPDATED = '2026-12-24'
export const LOG_RETENTION_WINDOW = '14–30 days'
export const BACKUP_RETENTION_WINDOW = '14–30 days'
export const PROOF_LINK_TTL_DAYS = 7
export const TOMBSTONE_RETENTION_DAYS = 30

export const NO_FINANCIAL_FEATURES_STATEMENT =
  'Manual household record-tracker only. Does not move money, connect to banks, verify transfers, or provide financial advice.'

export const LEGAL_PATHS = ['/privacy', '/terms', '/account-deletion'] as const
export type LegalPath = (typeof LEGAL_PATHS)[number]
