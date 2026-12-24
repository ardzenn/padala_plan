/**
 * Central public operator details for compliance pages.
 * Address is barangay/city level only — do not add a building name.
 * Formal NPC DPO registration remains flagged for licensed PH attorney review
 * prior to real-user launch.
 */
export const OPERATOR_LEGAL_NAME = 'Ardon Garcia'
export const OPERATOR_ADDRESS = 'Barangay 175, Caloocan City, Metro Manila, Philippines'
export const SUPPORT_EMAIL = 'privacy@padalaplan.asia'
export const DPO_EMAIL = 'privacy@padalaplan.asia'
export const DATA_PRIVACY_CONTACT_NAME = 'Ardon Garcia'
export const DATA_PRIVACY_CONTACT_ROLE = 'Founder / Data Privacy Contact'
export const DATA_PRIVACY_CONTACT_LINE = `${DATA_PRIVACY_CONTACT_NAME} (${DATA_PRIVACY_CONTACT_ROLE}), ${DPO_EMAIL}`
export const NPC_DPO_REGISTRATION_NOTE =
  'Formal NPC DPO registration check stays flagged for licensed PH attorney review prior to real-user launch.'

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

export const OPERATOR_PLACEHOLDERS = [
  '[OPERATOR_LEGAL_NAME]',
  '[OPERATOR_ADDRESS]',
  '[SUPPORT_EMAIL]',
  '[DPO_EMAIL]',
] as const
