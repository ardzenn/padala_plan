import type { DatabaseSync } from 'node:sqlite'
import type { UserRow } from './db.ts'
import { insertTombstone, purgeExpiredTombstones } from './tombstone.ts'

const SCRUBBED_MEMBER_LABEL = 'Deleted member'

export interface DeletionResult {
  mode: 'owner-cascade' | 'member-only'
  householdDeleted: boolean
  revokedProofLinks: number
}

function scrubMemberIdentifiers(db: DatabaseSync, householdId: string, displayName: string): void {
  db.prepare('UPDATE activity_log SET actor_name = ? WHERE household_id = ? AND actor_name = ?').run(
    SCRUBBED_MEMBER_LABEL,
    householdId,
    displayName,
  )
  db.prepare('UPDATE bills SET paid_by = ? WHERE household_id = ? AND paid_by = ?').run(
    SCRUBBED_MEMBER_LABEL,
    householdId,
    displayName,
  )
  db.prepare('UPDATE digest_snapshots SET created_by = ? WHERE household_id = ? AND created_by = ?').run(
    SCRUBBED_MEMBER_LABEL,
    householdId,
    displayName,
  )
}

/**
 * Option A immediate hard delete + Choice 3A household-pair cascade.
 * Owner (sender) deletion removes the entire household record set in one SQLite transaction.
 * Non-owner deletion removes that member and scrubs their identifiers from remaining household rows.
 */
export function deleteAccountNow(
  db: DatabaseSync,
  tombstoneSecret: string,
  user: Pick<UserRow, 'id' | 'household_id' | 'display_name' | 'role'>,
): DeletionResult {
  purgeExpiredTombstones(db)
  const now = new Date().toISOString()
  const isOwner = user.role === 'sender'

  db.exec('BEGIN')
  try {
    if (isOwner) {
      const members = db
        .prepare('SELECT id FROM users WHERE household_id = ?')
        .all(user.household_id) as Array<{ id: string }>
      const proofCount = (
        db.prepare('SELECT COUNT(*) AS n FROM digest_snapshots WHERE household_id = ?').get(user.household_id) as {
          n: number
        }
      ).n

      insertTombstone(db, tombstoneSecret, 'household', user.household_id, now)
      for (const member of members) {
        insertTombstone(db, tombstoneSecret, 'account', member.id, now)
      }

      db.prepare('DELETE FROM digest_snapshots WHERE household_id = ?').run(user.household_id)
      db.prepare('DELETE FROM households WHERE id = ?').run(user.household_id)
      db.exec('COMMIT')
      return { mode: 'owner-cascade', householdDeleted: true, revokedProofLinks: proofCount }
    }

    insertTombstone(db, tombstoneSecret, 'account', user.id, now)
    scrubMemberIdentifiers(db, user.household_id, user.display_name)
    db.prepare('DELETE FROM users WHERE id = ? AND household_id = ?').run(user.id, user.household_id)
    db.exec('COMMIT')
    return { mode: 'member-only', householdDeleted: false, revokedProofLinks: 0 }
  } catch (err) {
    db.exec('ROLLBACK')
    throw err
  }
}
