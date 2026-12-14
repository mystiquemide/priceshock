import { NextResponse } from "next/server"
import { getDatabase } from "@netlify/database"
import {
  extractOwnerToken,
  HttpStatusError,
  isDatabaseError,
  purgeExpiredCohorts,
} from "@/lib/cohort-auth"
import { ensureDatabaseReady } from "@/lib/db"
import { runSimulation } from "@/lib/simulation"

export const dynamic = "force-dynamic"

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await ensureDatabaseReady()
    await purgeExpiredCohorts()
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
    const ownerToken = extractOwnerToken(req)
    const gfIds = Array.isArray(row.grandfathered_account_ids)
      ? row.grandfathered_account_ids.map(Number).filter(Number.isFinite)
      : []

    // Enforces ownerToken if the scenario's cohort is an uploaded private cohort
    const simulation = await runSimulation(
      {
        cohortId: String(row.cohort_id),
        baseFee: Number(row.base_fee),
        includedCredits: Number(row.included_credits),
        overagePer1k: Number(row.overage_per_1k),
        grandfatherCapPct: Number(row.grandfather_cap_pct),
        grandfatherMonths: Number(row.grandfather_months),
        grandfatheredAccountIds: gfIds,
      },
      ownerToken
    )

    const snapshot = (row.summary_json ?? {}) as {
      scenarioHash?: string
      kpis?: Record<string, unknown>
      distribution?: unknown
    }
    const snapshotHash = typeof snapshot.scenarioHash === "string" ? snapshot.scenarioHash : null
    const replayHash = simulation.scenarioHash
    const matched =
      snapshotHash === replayHash &&
      canonicalJson(snapshot.kpis ?? null) === canonicalJson(simulation.kpis)

    return NextResponse.json({
      scenario: {
        id: String(row.id),
        name: String(row.name),
        createdAt: String(row.created_at),
      },
      snapshot,
      replayCheck: {
        matched,
        snapshotHash,
        replayHash,
        recomputedKpis: simulation.kpis,
      },
      simulation,
    })
  } catch (err) {
    if (err instanceof HttpStatusError) {
      return NextResponse.json({ error: err.message }, { status: err.status })
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : String(err) },
      { status: isDatabaseError(err) ? 503 : 500 }
    )
  }
}

function canonicalJson(val: unknown): string {
  if (!val || typeof val !== "object" || Array.isArray(val)) {
    return JSON.stringify(val)
  }
  const sorted: Record<string, unknown> = {}
  for (const key of Object.keys(val as Record<string, unknown>).sort()) {
    sorted[key] = (val as Record<string, unknown>)[key]
  }
  return JSON.stringify(sorted)
}
