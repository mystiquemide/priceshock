import crypto from "crypto"
import { NextResponse } from "next/server"
import { getDatabase } from "@netlify/database"
import {
  extractOwnerToken,
  HttpStatusError,
  isDatabaseError,
  purgeExpiredCohorts,
} from "@/lib/cohort-auth"
import { ensureDatabaseReady } from "@/lib/db"
import { DEFAULT_SIMULATION_PARAMS } from "@/lib/seed-data"
import { runSimulation } from "@/lib/simulation"

export const dynamic = "force-dynamic"

// Public listing returns only scenarios belonging to synthetic cohorts
export async function GET() {
  try {
    await ensureDatabaseReady()
    await purgeExpiredCohorts()
    const { pool } = getDatabase()
    const res = await pool.query(`
      SELECT s.id, s.cohort_id, s.name, s.base_fee::float8, s.included_credits, s.overage_per_1k::float8,
             s.grandfather_cap_pct::float8, s.grandfather_months, s.summary_json, s.created_at
      FROM scenarios s
      JOIN cohorts c ON c.id = s.cohort_id
      WHERE c.is_synthetic = TRUE
      ORDER BY s.created_at DESC
      LIMIT 20
    `)
    return NextResponse.json({
      scenarios: res.rows.map((r: Record<string, unknown>) => ({
        id: String(r.id),
        cohortId: String(r.cohort_id),
        name: String(r.name),
        baseFee: Number(r.base_fee),
        includedCredits: Number(r.included_credits),
        overagePer1k: Number(r.overage_per_1k),
        grandfatherCapPct: Number(r.grandfather_cap_pct),
        grandfatherMonths: Number(r.grandfather_months),
        snapshot: r.summary_json,
        createdAt: String(r.created_at),
      })),
    })
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : String(err) },
      { status: isDatabaseError(err) ? 503 : 500 }
    )
  }
}

export async function POST(req: Request) {
  try {
    await ensureDatabaseReady()
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>
    const ownerToken = extractOwnerToken(req, body)

    const cohortId =
      typeof body.cohortId === "string" && body.cohortId.trim()
        ? body.cohortId.trim()
        : DEFAULT_SIMULATION_PARAMS.cohortId

    const baseFee = clampNum(body.baseFee, DEFAULT_SIMULATION_PARAMS.baseFee, 0, 10000)
    const includedCredits = Math.round(
      clampNum(body.includedCredits, DEFAULT_SIMULATION_PARAMS.includedCredits, 0, 5000000)
    )
    const overagePer1k = clampNum(body.overagePer1k, DEFAULT_SIMULATION_PARAMS.overagePer1k, 0, 100)
    const grandfatherCapPct = clampNum(
      body.grandfatherCapPct,
      DEFAULT_SIMULATION_PARAMS.grandfatherCapPct,
      0,
      100
    )
    const grandfatherMonths = Math.round(
      clampNum(body.grandfatherMonths, DEFAULT_SIMULATION_PARAMS.grandfatherMonths, 0, 36)
    )
    const grandfatheredAccountIds = Array.isArray(body.grandfatheredAccountIds)
      ? body.grandfatheredAccountIds
          .map((v) => Number(v))
          .filter((n) => Number.isInteger(n) && n > 0)
      : []

    const nameRaw = typeof body.name === "string" ? body.name.trim() : ""
    const name =
      nameRaw.slice(0, 100) ||
      `Hybrid $${baseFee} + $${overagePer1k}/1k${grandfatherCapPct < 100 ? ` (Cap +${grandfatherCapPct}%)` : ""}`

    // Enforces ownerToken for uploaded cohorts and computes verified KPI snapshot
    const simulation = await runSimulation(
      {
        cohortId,
        baseFee,
        includedCredits,
        overagePer1k,
        grandfatherCapPct,
        grandfatherMonths,
        grandfatheredAccountIds,
      },
      ownerToken
    )

    // 96-bit unguessable scenario ID
    const id = `ps_${crypto.randomBytes(12).toString("hex")}`
    const { pool } = getDatabase()

    const snapshot = {
      scenarioHash: simulation.scenarioHash,
      kpis: simulation.kpis,
      distribution: simulation.distribution,
    }

    await pool.query(
      `INSERT INTO scenarios
        (id, cohort_id, name, base_fee, included_credits, overage_per_1k, grandfather_cap_pct, grandfather_months, grandfathered_account_ids, summary_json)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, $10::jsonb)`,
      [
        id,
        cohortId,
        name,
        baseFee,
        includedCredits,
        overagePer1k,
        grandfatherCapPct,
        grandfatherMonths,
        JSON.stringify(simulation.params.grandfatheredAccountIds),
        JSON.stringify(snapshot),
      ]
    )

    return NextResponse.json(
      {
        id,
        sharePath: `/s/${id}`,
        name,
        scenarioHash: simulation.scenarioHash,
        snapshot,
        kpis: simulation.kpis,
      },
      { status: 201 }
    )
  } catch (err) {
    if (err instanceof HttpStatusError) {
      return NextResponse.json({ error: err.message }, { status: err.status })
    }
    const status = isDatabaseError(err) ? 503 : 400
    return NextResponse.json(
      { error: err instanceof Error ? err.message : String(err) },
      { status }
    )
  }
}

function clampNum(raw: unknown, fallback: number, min: number, max: number): number {
  if (raw === undefined || raw === null || raw === "") return fallback
  const n = Number(raw)
  if (!Number.isFinite(n)) throw new HttpStatusError(400, `Invalid number: ${String(raw)}`)
  return Math.max(min, Math.min(max, n))
}
