import crypto from "crypto"
import { getDatabase, MissingDatabaseConnectionError } from "@netlify/database"

export function generateOwnerToken(): string {
  return `ps_tok_${crypto.randomBytes(24).toString("hex")}`
}

export function hashSecret(value: string): string {
  return crypto.createHash("sha256").update(value).digest("hex")
}

export function extractOwnerToken(
  req: Request,
  body?: Record<string, unknown> | null
): string | null {
  const headerToken = req.headers.get("x-owner-token")?.trim()
  if (headerToken) return headerToken

  const url = new URL(req.url)
  const queryToken = url.searchParams.get("ownerToken")?.trim()
  if (queryToken) return queryToken

  if (body && typeof body.ownerToken === "string" && body.ownerToken.trim()) {
    return body.ownerToken.trim()
  }
  return null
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
        "Valid owner token (x-owner-token header or ownerToken) is required to access uploaded cohorts."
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

export function isDatabaseError(err: unknown): boolean {
  if (err instanceof MissingDatabaseConnectionError) return true
  if (!err || typeof err !== "object") return false
  const e = err as { code?: string; message?: string }
  if (typeof e.code === "string" && /^(08|53|57|58|XX|42P)/.test(e.code)) {
    return true
  }
  const msg = String(e.message ?? "").toLowerCase()
  return (
    msg.includes("econnrefused") ||
    msg.includes("connection terminated") ||
    msg.includes("timeout") ||
    msg.includes("database") ||
    msg.includes("neon")
  )
}
