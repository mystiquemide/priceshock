import { NextResponse } from "next/server"
import { getDatabase } from "@netlify/database"
import { ensureDatabaseReady } from "@/lib/db"
import { runSimulation } from "@/lib/simulation"

export const dynamic = "force-dynamic"

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await ensureDatabaseReady()
    const { id } = await context.params
    if (!id || id.length > 64) {
      return NextResponse.json({ error: "Invalid scenario ID." }, { status: 400 })
    }

    const { pool } = getDatabase()
    const res = await pool.query(
      `SELECT id, cohort_id, name, base_fee::float8, included_credits, overage_per_1k::float8,
              grandfather_cap_pct::float8, grandfather_months, grandfathered_account_ids, summary_json, created_at
       FROM scenarios
       WHERE id = $1`,
      [id]
    )

    if (res.rows.length === 0) {
      return NextResponse.json({ error: "Scenario not found." }, { status: 404 })
    }

    const row = res.rows[0]
    const gfIds = Array.isArray(row.grandfathered_account_ids)
      ? row.grandfathered_account_ids.map(Number).filter(Number.isFinite)
      : []

    const simulation = await runSimulation({
      cohortId: String(row.cohort_id),
      baseFee: Number(row.base_fee),
      includedCredits: Number(row.included_credits),
      overagePer1k: Number(row.overage_per_1k),
      grandfatherCapPct: Number(row.grandfather_cap_pct),
      grandfatherMonths: Number(row.grandfather_months),
      grandfatheredAccountIds: gfIds,
    })

    return NextResponse.json({
      scenario: {
        id: String(row.id),
        name: String(row.name),
        createdAt: String(row.created_at),
      },
      simulation,
    })
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : String(err) },
      { status: 500 }
    )
  }
}
