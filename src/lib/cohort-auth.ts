import crypto from "crypto"
import { getDatabase, MissingDatabaseConnectionError } from "@netlify/database"

export function generateOwnerToken(): string {
  return `ps_tok_${crypto.randomBytes(24).toString("hex")}`
}

export function hashSecret(value: string): string {
  return crypto.createHash("sha256").update(value).digest("hex")
}

// Accept owner token ONLY via the x-owner-token request header (never via query string)
export function extractOwnerToken(req: Request): string | null {
  const headerToken = req.headers.get("x-owner-token")?.trim()
  return headerToken || null
}

export interface CohortAccessRecord {
  id: string
  name: string
  isSynthetic: boolean
  accountCount: number
  expiresAt: string | null
}

export class HttpStatusError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

// Deletes expired uploaded cohorts; ON DELETE CASCADE removes associated accounts,
// scenarios, buyer_panel_cache, and backlash_query_cache rows.
export async function purgeExpiredCohorts(): Promise<void> {
  const { pool } = getDatabase()
  await pool.query(
    "DELETE FROM cohorts WHERE is_synthetic = FALSE AND expires_at IS NOT NULL AND expires_at < NOW()"
  )
}

export async function assertCohortAccess(
  cohortId: string,
  ownerToken: string | null
): Promise<CohortAccessRecord> {
  await purgeExpiredCohorts()
  const { pool } = getDatabase()
  const res = await pool.query(
    `SELECT id, name, is_synthetic, account_count, owner_token_hash, expires_at
     FROM cohorts
     WHERE id = $1`,
    [cohortId]
  )
  if (res.rows.length === 0) {
    throw new HttpStatusError(404, `Cohort not found or expired: ${cohortId}`)
  }

  const row = res.rows[0]
  const isSynthetic = Boolean(row.is_synthetic)

  if (!isSynthetic) {
    const expectedHash = row.owner_token_hash ? String(row.owner_token_hash) : null
    if (!ownerToken || !expectedHash || hashSecret(ownerToken) !== expectedHash) {
      throw new HttpStatusError(
        401,
        "Valid x-owner-token header is required to access uploaded cohorts."
      )
    }
  }

  return {
    id: String(row.id),
    name: String(row.name),
    isSynthetic,
    accountCount: Number(row.account_count),
    expiresAt: row.expires_at ? String(row.expires_at) : null,
  }
}

const PG_CONNECTION_OR_SYSTEM_SQLSTATE = /^(08|53|57|58|XX)/
const DB_NETWORK_ERROR_CODES = new Set([
  "ECONNREFUSED",
  "ECONNRESET",
  "ETIMEDOUT",
  "ENOTFOUND",
  "EPIPE",
  "EHOSTUNREACH",
])

export function isDatabaseError(err: unknown): boolean {
  if (err instanceof MissingDatabaseConnectionError) return true
  if (!err || typeof err !== "object") return false

  const e = err as {
    name?: string
    code?: string
    errno?: string
    severity?: string
    routine?: string
  }

  if (e.name === "NeonDbError" || e.name === "DatabaseError") return true
  if (typeof e.severity === "string" && typeof e.code === "string") {
    return PG_CONNECTION_OR_SYSTEM_SQLSTATE.test(e.code)
  }
  if (typeof e.code === "string") {
    if (PG_CONNECTION_OR_SYSTEM_SQLSTATE.test(e.code)) return true
    if (DB_NETWORK_ERROR_CODES.has(e.code)) return true
  }
  return false
}
