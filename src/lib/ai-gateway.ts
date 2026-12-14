import OpenAI from "openai"
import Anthropic from "@anthropic-ai/sdk"
import { GoogleGenAI } from "@google/genai"
import { getDatabase } from "@netlify/database"
import { hashSecret, HttpStatusError } from "./cohort-auth"
import { ensureDatabaseReady } from "./db"
import type { BuyerPanelPayload, BuyerPersonaResult } from "./seed-data"
import type { SimulationResult } from "./simulation"

export interface BuyerPanelResponse extends BuyerPanelPayload {
  cached: boolean
  scenarioHash: string
  latencyMs: number
  privacyNote: string
}

interface ParsedPersonaJson {
  topObjection: string
  pricingLoophole: string
  churnRisk: "Low" | "Medium" | "High" | "Critical"
  migrationEmailSubject: string
  migrationEmailBody: string
}

const MODELS = {
  anthropic: "claude-haiku-4-5",
  openai: "gpt-4o-mini",
  gemini: "gemini-3.1-flash-lite",
} as const

const LIVE_RATE_LIMIT_MAX_PER_HOUR = 10
const PRIVACY_NOTE =
  "When you run the buyer panel, the top impacted accounts and summary metrics from your cohort are sent to Anthropic, OpenAI, and Google through Netlify AI Gateway; the gateway itself does not store prompts or outputs (https://docs.netlify.com/build/ai-gateway/overview/)."

async function enforceLiveIpRateLimit(clientIp: string): Promise<void> {
  const { pool } = getDatabase()
  const ipHash = hashSecret(clientIp || "unknown")

  const res = await pool.query(
    `INSERT INTO ai_rate_limits (ip_hash, window_start, request_count)
     VALUES ($1, NOW(), 1)
     ON CONFLICT (ip_hash) DO UPDATE SET
       request_count = CASE
         WHEN ai_rate_limits.window_start < NOW() - INTERVAL '1 hour' THEN 1
         ELSE ai_rate_limits.request_count + 1
       END,
       window_start = CASE
         WHEN ai_rate_limits.window_start < NOW() - INTERVAL '1 hour' THEN NOW()
         ELSE ai_rate_limits.window_start
       END
     RETURNING request_count`,
    [ipHash]
  )

  const count = Number(res.rows[0]?.request_count ?? 1)
  if (count > LIVE_RATE_LIMIT_MAX_PER_HOUR) {
    throw new HttpStatusError(
      429,
      `Live AI buyer-panel rate limit reached (${LIVE_RATE_LIMIT_MAX_PER_HOUR} uncached runs per hour per IP). Cached scenarios remain unlimited.`
    )
  }
}

export async function getOrRunBuyerPanel(
  simulation: SimulationResult,
  clientIp: string
): Promise<BuyerPanelResponse> {
  const t0 = Date.now()
  await ensureDatabaseReady()
  const { pool } = getDatabase()

  // 1. Cache lookup in Netlify Database by scenarioHash (never rate-limited)
  const cachedRes = await pool.query(
    "SELECT payload_json FROM buyer_panel_cache WHERE scenario_hash = $1",
    [simulation.scenarioHash]
  )
  if (cachedRes.rows.length > 0) {
    const payload = cachedRes.rows[0].payload_json as BuyerPanelPayload
    const elapsed = Date.now() - t0
    return {
      ...payload,
      personas: payload.personas.map((p) => ({
        ...p,
        cached: true,
        latencyMs: p.latencyMs ?? 0,
      })),
      cached: true,
      scenarioHash: simulation.scenarioHash,
      latencyMs: elapsed,
      privacyNote: PRIVACY_NOTE,
    }
  }

  // 2. Enforce per-IP rate limit on live (uncached) AI Gateway calls
  await enforceLiveIpRateLimit(clientIp)

  // 3. Build grounded context with explicit cap AND per-account lock facts
  const globalCapActive = simulation.params.grandfatherCapPct < 100
  const lockedAccounts = simulation.accounts.filter((a) =>
    simulation.params.grandfatheredAccountIds.includes(a.id)
  )
  const locksActive = lockedAccounts.length > 0
  const anyProtectionActive = globalCapActive || locksActive

  const capFactParts: string[] = []
  if (globalCapActive) {
    capFactParts.push(
      `Global grandfathering cap ACTIVE: +${simulation.params.grandfatherCapPct}% max bill increase for ${simulation.params.grandfatherMonths} months.`
    )
  } else {
    capFactParts.push("Global grandfathering cap: NONE (uncapped).")
  }
  if (locksActive) {
    capFactParts.push(
      `Individual account locks ACTIVE for ${lockedAccounts.length} account(s) (${lockedAccounts.map((a) => a.accountName).slice(0, 5).join(", ")}): capped at current MRR for ${simulation.params.grandfatherMonths} months.`
    )
  }
  if (anyProtectionActive) {
    capFactParts.push(
      `Total protection window cost: $${simulation.kpis.grandfatherCostMonthly}/mo ($${simulation.kpis.grandfatherTotalWindowCost} over ${simulation.params.grandfatherMonths} months).`
    )
  } else {
    capFactParts.push(
      "CRITICAL: NO cap, NO spend cap, NO rate lock, and NO transition buffer exist in this scenario. Do NOT offer or imply any cap, spend cap, or transition buffer in the migration email."
    )
  }
  const capFact = capFactParts.join(" ")

  const topShock = simulation.accounts.slice(0, 5).map((a) => ({
    account: a.accountName,
    segment: a.segment,
    oldBill: a.currentMrr,
    newBill: a.newBill,
    deltaPct: a.deltaPct,
    tier: a.riskTier,
  }))

  const contextBlock = JSON.stringify({
    rules: {
      baseFee: simulation.params.baseFee,
      includedCredits: simulation.params.includedCredits,
      overagePer1k: simulation.params.overagePer1k,
      grandfatherCapActive: globalCapActive,
      grandfatherCapPct: globalCapActive ? simulation.params.grandfatherCapPct : null,
      lockedAccountCount: lockedAccounts.length,
      lockedAccountNames: lockedAccounts.map((a) => a.accountName).slice(0, 5),
      grandfatherMonths: anyProtectionActive ? simulation.params.grandfatherMonths : null,
    },
    kpis: {
      accountCount: simulation.kpis.accountCount,
      currentMrr: simulation.kpis.currentMrr,
      projectedMrrSteadyState: simulation.kpis.projectedMrrSteadyState,
      projectedMrrDuringWindow: simulation.kpis.projectedMrrDuringWindow,
      grandfatherCostMonthly: simulation.kpis.grandfatherCostMonthly,
      grandfatherTotalWindowCost: simulation.kpis.grandfatherTotalWindowCost,
      billShockCount: simulation.kpis.billShockCount,
      grandfatheredCount: simulation.kpis.grandfatheredCount,
    },
    topImpactedAccounts: topShock,
  })

  // 4. Call all 3 providers in parallel via Netlify AI Gateway (no external API keys)
  const [cfoRes, champRes, smbRes] = await Promise.allSettled([
    callAnthropicPersona(contextBlock, capFact, simulation),
    callOpenAIPersona(contextBlock, capFact, simulation),
    callGeminiPersona(contextBlock, capFact, simulation),
  ])

  const personas: BuyerPersonaResult[] = [
    cfoRes.status === "fulfilled"
      ? cfoRes.value
      : buildDeterministicFallbackPersona("Enterprise CFO", "Anthropic", MODELS.anthropic, simulation, 0),
    champRes.status === "fulfilled"
      ? champRes.value
      : buildDeterministicFallbackPersona("Power-User Champion", "OpenAI", MODELS.openai, simulation, 0),
    smbRes.status === "fulfilled"
      ? smbRes.value
      : buildDeterministicFallbackPersona("Churn-Risk SMB", "Google Gemini", MODELS.gemini, simulation, 0),
  ]

  const anyLiveSuccess = personas.some((p) => p.status === "ok")
  const payload: BuyerPanelPayload = {
    mode: anyLiveSuccess ? "live-ai-gateway" : "fallback",
    generatedAt: new Date().toISOString(),
    personas,
  }

  // 5. Cache live results in Postgres tied to cohort_id (cascades on 24h expiry)
  if (anyLiveSuccess) {
    await pool.query(
      `INSERT INTO buyer_panel_cache (scenario_hash, cohort_id, payload_json, is_precomputed)
       VALUES ($1, $2, $3::jsonb, FALSE)
       ON CONFLICT (scenario_hash) DO NOTHING`,
      [simulation.scenarioHash, simulation.cohort.id, JSON.stringify(payload)]
    )
  }

  return {
    ...payload,
    cached: false,
    scenarioHash: simulation.scenarioHash,
    latencyMs: Date.now() - t0,
    privacyNote: PRIVACY_NOTE,
  }
}

function buildPersonaPrompt(
  personaRole: string,
  angle: string,
  capFact: string,
  contextBlock: string
): string {
  return [
    `You are acting as a SaaS buyer persona: ${personaRole}.`,
    `Perspective: ${angle}`,
    `Grandfathering Cap Fact: ${capFact}`,
    `Strict rules:`,
    `- Use ONLY the real account names, numbers, and cap/lock facts provided.`,
    `- Only mention a grandfathering cap, account lock, or transition window if grandfatherCapActive is true or lockedAccountCount > 0.`,
    `- If neither is active, do NOT offer a spend cap, rate lock, or transition buffer in the email.`,
    `- Keep migrationEmailBody short (2 to 3 crisp sentences max).`,
    `- Never use em dashes.`,
    `Respond ONLY with valid minified JSON matching:`,
    `{"topObjection":"string (max 200 chars)","pricingLoophole":"string (max 200 chars)","churnRisk":"Low|Medium|High|Critical","migrationEmailSubject":"string (max 80 chars)","migrationEmailBody":"string (2-3 sentences max)"}`,
    `Simulation Data: ${contextBlock}`,
  ].join("\n")
}

async function callAnthropicPersona(
  contextBlock: string,
  capFact: string,
  sim: SimulationResult
): Promise<BuyerPersonaResult> {
  const t0 = Date.now()
  const client = new Anthropic()
  const prompt = buildPersonaPrompt(
    "Enterprise CFO",
    "You control annual IT budgets and procurement. You hate uncapped variable bills and mid-year renewal spikes.",
    capFact,
    contextBlock
  )
  const msg = await client.messages.create({
    model: MODELS.anthropic,
    max_tokens: 350,
    messages: [{ role: "user", content: prompt }],
  })
  const latencyMs = Date.now() - t0
  const raw = msg.content[0] && msg.content[0].type === "text" ? msg.content[0].text : ""
  const parsed = parsePersonaJson(raw)
  if (!parsed) {
    return buildDeterministicFallbackPersona("Enterprise CFO", "Anthropic", MODELS.anthropic, sim, latencyMs)
  }
  return {
    persona: "Enterprise CFO",
    provider: "Anthropic",
    model: MODELS.anthropic,
    status: "ok",
    cached: false,
    latencyMs,
    ...parsed,
  }
}

async function callOpenAIPersona(
  contextBlock: string,
  capFact: string,
  sim: SimulationResult
): Promise<BuyerPersonaResult> {
  const t0 = Date.now()
  const client = new OpenAI()
  const prompt = buildPersonaPrompt(
    "Power-User Champion",
    "You championed this product internally. You care about heavy automation workflows and not getting penalized for high adoption.",
    capFact,
    contextBlock
  )
  const res = await client.chat.completions.create({
    model: MODELS.openai,
    max_tokens: 350,
    response_format: { type: "json_object" },
    messages: [{ role: "user", content: prompt }],
  })
  const latencyMs = Date.now() - t0
  const raw = res.choices[0]?.message?.content ?? ""
  const parsed = parsePersonaJson(raw)
  if (!parsed) {
    return buildDeterministicFallbackPersona("Power-User Champion", "OpenAI", MODELS.openai, sim, latencyMs)
  }
  return {
    persona: "Power-User Champion",
    provider: "OpenAI",
    model: MODELS.openai,
    status: "ok",
    cached: false,
    latencyMs,
    ...parsed,
  }
}

async function callGeminiPersona(
  contextBlock: string,
  capFact: string,
  sim: SimulationResult
): Promise<BuyerPersonaResult> {
  const t0 = Date.now()
  const ai = new GoogleGenAI({})
  const prompt = buildPersonaPrompt(
    "Churn-Risk SMB",
    "You run a lean 3-5 person team on a tight card limit. Predictable bills matter more than raw scale.",
    capFact,
    contextBlock
  )
  const res = await ai.models.generateContent({
    model: MODELS.gemini,
    contents: prompt,
    config: {
      maxOutputTokens: 350,
      responseMimeType: "application/json",
    },
  })
  const latencyMs = Date.now() - t0
  const raw = res.text ?? ""
  const parsed = parsePersonaJson(raw)
  if (!parsed) {
    return buildDeterministicFallbackPersona("Churn-Risk SMB", "Google Gemini", MODELS.gemini, sim, latencyMs)
  }
  return {
    persona: "Churn-Risk SMB",
    provider: "Google Gemini",
    model: MODELS.gemini,
    status: "ok",
    cached: false,
    latencyMs,
    ...parsed,
  }
}

function parsePersonaJson(raw: string): ParsedPersonaJson | null {
  try {
    const cleaned = raw
      .replace(/^```json\s*/i, "")
      .replace(/^```\s*/i, "")
      .replace(/```$/i, "")
      .trim()
    const start = cleaned.indexOf("{")
    const end = cleaned.lastIndexOf("}")
    if (start === -1 || end === -1) return null
    const obj = JSON.parse(cleaned.slice(start, end + 1)) as Record<string, unknown>
    const riskRaw = String(obj.churnRisk ?? "Medium")
    const churnRisk: ParsedPersonaJson["churnRisk"] =
      riskRaw === "Low" || riskRaw === "Medium" || riskRaw === "High" || riskRaw === "Critical"
        ? riskRaw
        : "Medium"

    const topObjection = stripEmDash(String(obj.topObjection ?? "")).trim()
    const pricingLoophole = stripEmDash(String(obj.pricingLoophole ?? "")).trim()
    const migrationEmailSubject = stripEmDash(String(obj.migrationEmailSubject ?? "")).trim()
    const migrationEmailBody = stripEmDash(String(obj.migrationEmailBody ?? "")).trim()

    if (!topObjection || !migrationEmailBody) return null
    return {
      topObjection,
      pricingLoophole,
      churnRisk,
      migrationEmailSubject: migrationEmailSubject || "Upcoming hybrid pricing update",
      migrationEmailBody,
    }
  } catch {
    return null
  }
}

function stripEmDash(s: string): string {
  return s.replace(/\u2014/g, " - ")
}

function buildDeterministicFallbackPersona(
  persona: string,
  provider: BuyerPersonaResult["provider"],
  model: string,
  sim: SimulationResult,
  latencyMs: number
): BuyerPersonaResult {
  const top = sim.accounts[0]
  const shockCount = sim.kpis.billShockCount
  const capActive = sim.params.grandfatherCapPct < 100
  const locksActive = sim.params.grandfatheredAccountIds.length > 0
  const risk: BuyerPersonaResult["churnRisk"] =
    shockCount >= 8 ? "Critical" : shockCount >= 3 ? "High" : shockCount >= 1 ? "Medium" : "Low"

  const emailSubject = capActive
    ? `Your +${sim.params.grandfatherCapPct}% transition cap (${sim.params.grandfatherMonths} months)`
    : locksActive
    ? `Your locked legacy rate (${sim.params.grandfatherMonths} months)`
    : "Upcoming hybrid credit pricing update"

  const emailBody = capActive
    ? `Hi Team,\n\nWe are moving to hybrid credit pricing ($${sim.params.baseFee}/mo + $${sim.params.overagePer1k}/1k overage above ${sim.params.includedCredits.toLocaleString()} credits). Your account has a +${sim.params.grandfatherCapPct}% cap for ${sim.params.grandfatherMonths} months while we right-size your credit pool.`
    : locksActive
    ? `Hi Team,\n\nWe are moving to hybrid credit pricing ($${sim.params.baseFee}/mo + $${sim.params.overagePer1k}/1k overage above ${sim.params.includedCredits.toLocaleString()} credits). Your account is locked at its current monthly rate for ${sim.params.grandfatherMonths} months while we plan your credit tier.`
    : `Hi Team,\n\nWe are moving to hybrid credit pricing ($${sim.params.baseFee}/mo + $${sim.params.overagePer1k}/1k overage above ${sim.params.includedCredits.toLocaleString()} credits). Reply to review your current credit usage before the next billing cycle.`

  return {
    persona,
    provider,
    model,
    status: "fallback",
    cached: false,
    latencyMs,
    topObjection: top
      ? `${shockCount} accounts face >35% bill shock, led by ${top.accountName} (+${top.deltaPct}%). ${capActive ? `Even with a +${sim.params.grandfatherCapPct}% cap, renewal step-ups need advance notice.` : locksActive ? `${sim.params.grandfatheredAccountIds.length} account(s) are locked, but remaining heavy accounts face uncapped overages.` : `No grandfathering cap is active on $${sim.params.overagePer1k}/1k overages.`}`
      : `Transitioning to $${sim.params.baseFee} base + $${sim.params.overagePer1k}/1k credits needs clear usage visibility.`,
    pricingLoophole: capActive || locksActive
      ? `After the ${sim.params.grandfatherMonths}-month protection window expires, accounts hit steady-state overages unless moved onto committed credit pools.`
      : "No grandfathering cap is active; heavy users will throttle usage or evaluate flat-rate competitors.",
    churnRisk: risk,
    migrationEmailSubject: emailSubject,
    migrationEmailBody: emailBody,
  }
}
