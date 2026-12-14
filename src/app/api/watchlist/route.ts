import { NextResponse } from "next/server"
import { getDatabase } from "@netlify/database"
import {
  assertCohortAccess,
  extractOwnerToken,
  HttpStatusError,
  isDatabaseError,
} from "@/lib/cohort-auth"
import { ensureDatabaseReady } from "@/lib/db"
import { DEFAULT_COHORT_ID } from "@/lib/seed-data"

export const dynamic = "force-dynamic"

export async function GET(req: Request) {
  try {
    await ensureDatabaseReady()
    const url = new URL(req.url)
    const cohortId = url.searchParams.get("cohortId")?.trim() || DEFAULT_COHORT_ID
    const ownerToken = extractOwnerToken(req)

    const cohortRecord = await assertCohortAccess(cohortId, ownerToken)
    const { pool } = getDatabase()

    const rowsRes = await pool.query(
      `
      SELECT
        id,
        account_name,
        segment,
        seats,
        monthly_credits,
        current_mrr::float8 AS current_mrr,
        compute_cost::float8 AS compute_cost,
        usage_trend_pct::float8 AS usage_trend_pct,
        ROUND((CASE WHEN current_mrr > 0 THEN ((current_mrr - compute_cost) / current_mrr) * 100.0 ELSE 0 END)::numeric, 2)::float8 AS current_margin_pct,
        ROUND((monthly_credits * (1.0 + usage_trend_pct / 100.0))::numeric, 0)::int AS projected_next_month_credits,
        ROUND((compute_cost / NULLIF(current_mrr, 0) * 100.0)::numeric, 2)::float8 AS cost_ratio_pct
      FROM accounts
      WHERE cohort_id = $1
        AND (
          (current_mrr > 0 AND compute_cost / current_mrr >= 0.70)
          OR usage_trend_pct >= 25.0
        )
      ORDER BY
        CASE
          WHEN compute_cost >= current_mrr THEN 0
          WHEN compute_cost / NULLIF(current_mrr, 0) >= 0.85 OR usage_trend_pct >= 40.0 THEN 1
          ELSE 2
        END ASC,
        cost_ratio_pct DESC,
        usage_trend_pct DESC
      `,
      [cohortId]
    )

    const items = rowsRes.rows.map((r: Record<string, unknown>) => {
      const mrr = Number(r.current_mrr)
      const cost = Number(r.compute_cost)
      const trend = Number(r.usage_trend_pct)
      const marginPct = Number(r.current_margin_pct)
      const costRatioPct = Number(r.cost_ratio_pct)

      const reasons: string[] = []
      if (cost >= mrr) {
        reasons.push(`Margin inverted (${marginPct}% gross margin)`)
      } else if (costRatioPct >= 70) {
        reasons.push(`Compressed margin (${marginPct}% gross margin)`)
      }
      if (trend >= 25) {
        reasons.push(`Usage surging (+${trend}% MoM)`)
      }

      const urgency: "Critical" | "High" | "Watch" =
        cost >= mrr
          ? "Critical"
          : costRatioPct >= 85 || trend >= 40
          ? "High"
          : "Watch"

      return {
        id: Number(r.id),
        accountName: String(r.account_name),
        segment: String(r.segment),
        seats: Number(r.seats),
        monthlyCredits: Number(r.monthly_credits),
        projectedNextMonthCredits: Number(r.projected_next_month_credits),
        currentMrr: mrr,
        computeCost: cost,
        currentMarginPct: marginPct,
        usageTrendPct: trend,
        urgency,
        reasons,
      }
    })

    return NextResponse.json({
      cohort: {
        id: cohortRecord.id,
        name: cohortRecord.name,
        isSynthetic: cohortRecord.isSynthetic,
        accountCount: cohortRecord.accountCount,
      },
      atRiskCount: items.length,
      criticalCount: items.filter((i: { urgency: string }) => i.urgency === "Critical").length,
      highCount: items.filter((i: { urgency: string }) => i.urgency === "High").length,
      accounts: items,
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
