import { NextResponse } from "next/server"
import { getDatabase } from "@netlify/database"
import { isDatabaseError, purgeExpiredCohorts } from "@/lib/cohort-auth"
import { ensureDatabaseReady } from "@/lib/db"

export const dynamic = "force-dynamic"

export async function GET() {
  const aiGatewayConfigured = {
    openai: Boolean(process.env.OPENAI_BASE_URL),
    anthropic: Boolean(process.env.ANTHROPIC_BASE_URL),
    gemini: Boolean(process.env.GOOGLE_GEMINI_BASE_URL || process.env.GEMINI_API_KEY),
  }

  try {
    await ensureDatabaseReady()
    await purgeExpiredCohorts()
    const { pool, driver } = getDatabase()

    const countsRes = await pool.query(`
      SELECT
        (SELECT COUNT(*)::int FROM cohorts WHERE is_synthetic = TRUE) AS public_cohorts,
        (SELECT COUNT(*)::int FROM cohorts) AS total_cohorts,
        (SELECT COUNT(*)::int FROM accounts a JOIN cohorts c ON c.id = a.cohort_id WHERE c.is_synthetic = TRUE) AS public_accounts,
        (SELECT COUNT(*)::int FROM backlash_cases) AS backlash_cases,
        (SELECT COUNT(*)::int FROM buyer_panel_cache) AS buyer_panel_cache,
        (SELECT COUNT(*)::int FROM scenarios) AS scenarios,
        NOW() AS server_time
    `)
    const row = countsRes.rows[0]

    return NextResponse.json({
      ok: true,
      service: "priceshock",
      db: "ok",
      driver,
      matchingMode: "postgres-fts-and-metric-distance",
      counts: {
        cohorts: row.public_cohorts,
        totalCohorts: row.total_cohorts,
        accounts: row.public_accounts,
        backlashCases: row.backlash_cases,
        buyerPanelCache: row.buyer_panel_cache,
        scenarios: row.scenarios,
      },
      serverTime: row.server_time,
      aiGatewayConfigured,
    })
  } catch (err) {
    const dbDown = isDatabaseError(err)
    return NextResponse.json(
      {
        ok: false,
        service: "priceshock",
        db: dbDown ? "unavailable" : "error",
        error: err instanceof Error ? err.message : String(err),
        aiGatewayConfigured,
      },
      { status: dbDown ? 503 : 500 }
    )
  }
}
