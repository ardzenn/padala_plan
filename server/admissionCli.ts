/**
 * Local operator helper for PadalaPlan admission invite codes.
 * This is intentionally a CLI — there is no unauthenticated admin HTTP endpoint.
 *
 * Usage:
 *   npm run admission -- generate [--count N] [--note TEXT] [--expires-hours N]
 *   npm run admission -- revoke --id ID
 *   npm run admission -- revoke --code CODE
 *   npm run admission -- list
 */
import { loadConfig } from './config.ts'
import { initDatabase } from './db.ts'
import {
  createAdmissionInvite,
  listAdmissionInvites,
  revokeAdmissionInvite,
} from './admission.ts'

function argValue(args: string[], flag: string): string | undefined {
  const idx = args.indexOf(flag)
  if (idx < 0) return undefined
  return args[idx + 1]
}

function printHelp(): void {
  console.log(`PadalaPlan admission invite CLI

Commands:
  generate [--count N] [--note TEXT] [--expires-hours N]
  revoke --id ID
  revoke --code CODE
  list

Invite codes are printed once at generation time. SQLite stores only HMAC hashes.`)
}

function main(): void {
  const args = process.argv.slice(2)
  const command = args[0]
  if (!command || command === '--help' || command === '-h') {
    printHelp()
    process.exit(command ? 0 : 1)
  }

  const config = loadConfig()
  const db = initDatabase(config.dbPath, config.inviteCodePepper)

  try {
    if (command === 'generate') {
      const countRaw = argValue(args, '--count') ?? '1'
      const count = Math.min(50, Math.max(1, Math.trunc(Number(countRaw) || 1)))
      const note = argValue(args, '--note') ?? null
      const hoursRaw = argValue(args, '--expires-hours')
      const ttlMs = hoursRaw
        ? Math.max(1, Number(hoursRaw) || 0) * 60 * 60 * 1000
        : config.admissionInviteTtlMs

      for (let i = 0; i < count; i++) {
        const invite = createAdmissionInvite(db, config.inviteCodePepper, { ttlMs, note })
        console.log(
          JSON.stringify({
            id: invite.id,
            code: invite.code,
            expiresAt: invite.expiresAt,
            note,
          }),
        )
      }
      return
    }

    if (command === 'revoke') {
      const id = argValue(args, '--id')
      const code = argValue(args, '--code')
      if (!id && !code) {
        console.error('revoke requires --id ID or --code CODE')
        process.exit(1)
      }
      const ok = revokeAdmissionInvite(db, config.inviteCodePepper, { id, code })
      if (!ok) {
        console.error('No unused admission invite matched that id or code.')
        process.exit(1)
      }
      console.log(JSON.stringify({ revoked: true, id: id ?? null }))
      return
    }

    if (command === 'list') {
      const rows = listAdmissionInvites(db)
      console.log(JSON.stringify({ invites: rows }, null, 2))
      return
    }

    console.error('Unknown command: ' + command)
    printHelp()
    process.exit(1)
  } finally {
    db.close()
  }
}

main()
