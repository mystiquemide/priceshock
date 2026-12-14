import crypto from "crypto"
import { getDatabase } from "@netlify/database"
import { ensureDatabaseReady } from "./db"

export interface BacklashMatchInput {
  cohortId: string
  shockSignature: [number, number, number, number]
  profileText: string
  keywords?: string
}

export interface BacklashMatchItem {
  id: string
  company: string
  year: number
  title: string
  summary: string
  mitigationLesson: string
  sourceUrl: string
  patternMatchScore: number
  metricScore: number
  textScore: number
}

export interface BacklashMatchResult {
  cached: boolean
  matchingMode: "postgres-fts-and-metric-distance"
  rubric: string
  matches: BacklashMatchItem[]
}

export const BACKLASH_RUBRIC =
  "patternMatchScore (0-100) = metricScore (0-75 from SQL L2 distance over 4 normalized cohort shock metrics) + textScore (0-25 from Postgres ts_rank over search_tsv)"

export async function matchBacklashCases(
  input: BacklashMatchInput
): Promise<BacklashMatchResult> {
  await ensureDatabaseReady()
  const { pool } = getDatabase()

  const queryHash = crypto
    .createHash("sha256")
    .update(
      JSON.stringify({
        v: 2,
        cohortId: input.cohortId,
        sig: input.shockSignature.map((n) => Number(n.toFixed(2))),
        text: input.profileText.trim().toLowerCase(),
        kw: (input.keywords ?? "").trim().toLowerCase(),
      })
    )
    .digest("hex")
    .slice(0, 32)

  const cachedRes = await pool.query(
    "SELECT payload_json FROM backlash_query_cache WHERE query_hash = $1",
    [queryHash]
  )
  if (cachedRes.rows.length > 0) {
    const cachedPayload = cachedRes.rows[0].payload_json as Omit<BacklashMatchResult, "cached">
    return { ...cachedPayload, cached: true }
  }

  const [s0, s1, s2, s3] = input.shockSignature
  const ftsQuery =
    (input.keywords && input.keywords.trim()) ||
    buildKeywordsFromSignature(input.shockSignature)

  const rows = await pool.query(
    `WITH scored AS (
       SELECT
         id, company, year, title, summary, mitigation_lesson, source_url,
         ROUND(
           (
             GREATEST(
               0,
               1.0 - SQRT(
                 POWER(COALESCE((shock_signature->>0)::float8, 0) - $1::float8, 2) +
                 POWER(COALESCE((shock_signature->>1)::float8, 0) - $2::float8, 2) +
                 POWER(COALESCE((shock_signature->>2)::float8, 0) - $3::float8, 2) +
                 POWER(COALESCE((shock_signature->>3)::float8, 0) - $4::float8, 2)
               ) / 2.0
             ) * 75.0
           )::numeric,
           1
         )::float8 AS metric_score,
         ROUND(
           LEAST(25.0, ts_rank(search_tsv, websearch_to_tsquery('english', $5)) * 100.0)::numeric,
           1
         )::float8 AS text_score
       FROM backlash_cases
     )
     SELECT
       id, company, year, title, summary, mitigation_lesson, source_url,
       metric_score,
       text_score,
       ROUND((metric_score + text_score)::numeric, 1)::float8 AS pattern_match_score
     FROM scored
     ORDER BY pattern_match_score DESC, year DESC
     LIMIT 3`,
    [s0, s1, s2, s3, ftsQuery]
  )

  const payload: Omit<BacklashMatchResult, "cached"> = {
    matchingMode: "postgres-fts-and-metric-distance",
    rubric: BACKLASH_RUBRIC,
    matches: rows.rows.map(mapRow),
  }

  await pool.query(
    `INSERT INTO backlash_query_cache (query_hash, cohort_id, payload_json)
     VALUES ($1, $2, $3::jsonb)
     ON CONFLICT (query_hash) DO NOTHING`,
    [queryHash, input.cohortId, JSON.stringify(payload)]
  )

  return { ...payload, cached: false }
}

function mapRow(r: Record<string, unknown>): BacklashMatchItem {
  return {
    id: String(r.id),
    company: String(r.company),
    year: Number(r.year),
    title: String(r.title),
    summary: String(r.summary),
    mitigationLesson: String(r.mitigation_lesson),
    sourceUrl: String(r.source_url),
    patternMatchScore: Math.max(0, Math.min(100, Number(r.pattern_match_score))),
    metricScore: Math.max(0, Math.min(75, Number(r.metric_score))),
    textScore: Math.max(0, Math.min(25, Number(r.text_score))),
  }
}

function buildKeywordsFromSignature(sig: [number, number, number, number]): string {
  const terms: string[] = ["pricing"]
  if (sig[0] >= 0.25) terms.push("usage OR overage OR shock")
  if (sig[2] >= 0.3) terms.push("enterprise OR subscription OR renewal")
  if (sig[3] >= 0.35) terms.push("API OR runtime OR fee")
  if (terms.length === 1) terms.push("free OR tier OR plan")
  return terms.join(" OR ")
}
