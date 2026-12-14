import { NextResponse } from "next/server"
import { getDatabase, MissingDatabaseConnectionError } from "@netlify/database"
import { ensureDatabaseReady } from "@/lib/db"

export const dynamic = "force-dynamic"

export async function GET() {
  const aiGatewayStatus = {
    openaiBaseUrlSet: Boolean(process.env.OPENAI_BASE_URL),
    anthropicBaseUrlSet: Boolean(process.env.ANTHROPIC_BASE_URL),
    geminiBaseUrlSet: Boolean(
      process.env.GOOGLE_GEMINI_BASE_URL || process.env.GEMINI_API_KEY
    ),
  }

  try {
    await ensureDatabaseReady()
    const { pool, driver } = getDatabase()

    const countsRes = await pool.query(`
      SELECT
        (SELECT COUNT(*)::int FROM cohorts) AS cohorts,
        (SELECT COUNT(*)::int FROM accounts) AS accounts,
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
        cohorts: row.cohorts,
        accounts: row.accounts,
        backlashCases: row.backlash_cases,
        buyerPanelCache: row.buyer_panel_cache,
        scenarios: row.scenarios,
      },
      serverTime: row.server_time,
      aiGatewayStatus,
    })
  } catch (err) {
    const isMissing = err instanceof MissingDatabaseConnectionError
    return NextResponse.json(
      {
        ok: false,
        service: "priceshock",
        db: isMissing ? "missing_connection_url" : "error",
        error: err instanceof Error ? err.message : String(err),
        aiGatewayStatus,
      },
      { status: isMissing ? 503 : 500 }
    )
  }
}
