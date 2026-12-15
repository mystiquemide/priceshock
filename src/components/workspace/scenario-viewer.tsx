"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { ArrowLeft, ArrowUpRight, Check, Copy, KeyRound } from "lucide-react"
import { RiskBadge } from "./risk-badge"
import {
  formatCurrency,
  formatSignedCurrency,
  formatSignedPct,
  formatUserFacingApiError,
  type SimulationKpis,
  type SimulationResult,
} from "./types"

interface ScenarioApiResponse {
  scenario: {
    id: string
    name: string
    createdAt: string
  }
  snapshot: {
    scenarioHash?: string
    kpis?: SimulationKpis
  }
  replayCheck: {
    matched: boolean
    snapshotHash: string | null
    replayHash: string
    recomputedKpis: SimulationKpis
  }
  simulation: SimulationResult
}

export function ScenarioViewer({ id }: { id: string }) {
  const [data, setData] = useState<ScenarioApiResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [status, setStatus] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [tokenInput, setTokenInput] = useState("")
  const [unlockError, setUnlockError] = useState<string | null>(null)
  const [copiedUrl, setCopiedUrl] = useState(false)

  const loadScenario = useCallback(
    async (explicitToken?: string) => {
      setLoading(true)
      setError(null)
      setUnlockError(null)
      try {
        const headers: Record<string, string> = {}
        const storedToken =
          explicitToken ??
          (typeof window !== "undefined"
            ? window.sessionStorage.getItem(`ps_scenario_tok_${id}`)
            : null)
        if (storedToken) {
          headers["x-owner-token"] = storedToken
        }

        const res = await fetch(`/api/scenarios/${encodeURIComponent(id)}`, {
          headers,
        })
        setStatus(res.status)
        const json = await res.json().catch(() => ({}))

        if (!res.ok) {
          if (res.status === 401) {
            if (explicitToken) {
              setUnlockError(
                formatUserFacingApiError(
                  res.status,
                  json.error,
                  "Owner token did not match this private cohort."
                )
              )
            }
            return
          }
          setError(
            formatUserFacingApiError(
              res.status,
              json.error,
              "Couldn't load this scenario. Try again."
            )
          )
          return
        }

        if (explicitToken && typeof window !== "undefined") {
          window.sessionStorage.setItem(`ps_scenario_tok_${id}`, explicitToken)
          if (json.simulation?.cohort?.id) {
            window.sessionStorage.setItem(
              `ps_owner_${json.simulation.cohort.id}`,
              explicitToken
            )
          }
        }
        setData(json as ScenarioApiResponse)
      } catch {
        setError("Network error while loading scenario replay.")
      } finally {
        setLoading(false)
      }
    },
    [id]
  )

  useEffect(() => {
    loadScenario()
  }, [loadScenario])

  const handleUnlockSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = tokenInput.trim()
    if (!trimmed) {
      setUnlockError("Enter the owner token returned when this CSV cohort was uploaded.")
      return
    }
    loadScenario(trimmed)
  }

  const handleCopyUrl = async () => {
    await navigator.clipboard.writeText(window.location.href)
    setCopiedUrl(true)
    setTimeout(() => setCopiedUrl(false), 2000)
  }

  if (loading && !data) {
    return (
      <div className="space-y-6">
        <div className="h-32 rounded-[24px] border border-[#292D30] bg-[#000000] animate-pulse" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {[0, 1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-28 rounded-[16px] border border-[#292D30] bg-[#000000] animate-pulse"
            />
          ))}
        </div>
      </div>
    )
  }

  if (status === 401 && !data) {
    return (
      <div className="max-w-xl rounded-[24px] border border-[#292D30] bg-[#000000] p-8 ps-enter">
        <div className="flex items-center gap-2 font-mono text-xs text-[#60A5FA]">
          <span className="h-2 w-2 rounded-full bg-[#60A5FA]" aria-hidden="true" />
          <span>PRIVATE_COHORT_LOCKED</span>
        </div>
        <h1 className="mt-3 font-serif text-3xl font-normal tracking-[-0.01em] text-[#FFFFFF]">
          Owner token required to replay this scenario
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-[#A1A4A5]">
          Scenario <span className="font-mono text-[#00E5FF]">{id}</span> belongs to a private
          uploaded CSV cohort. Paste the owner token below; it is sent only in the{" "}
          <code className="font-mono text-[#F0F0F0]">x-owner-token</code> header.
        </p>

        <form onSubmit={handleUnlockSubmit} className="mt-6 space-y-4">
          <div>
            <label htmlFor="owner-token-input" className="block text-sm font-medium text-[#F0F0F0]">
              Owner token
            </label>
            <input
              id="owner-token-input"
              type="password"
              value={tokenInput}
              onChange={(e) => {
                setTokenInput(e.target.value)
                if (unlockError) setUnlockError(null)
              }}
              placeholder="ps_tok_..."
              className="mt-2 min-h-[44px] w-full rounded-[6px] border border-[#292D30] bg-[#000000] px-3 font-mono text-xs text-[#FFFFFF] placeholder:text-[#6E727A] focus:border-[#FFFFFF]"
            />
            {unlockError && (
              <p role="alert" className="mt-2 text-xs text-[#F87171]">
                {unlockError}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              className="ps-ghost-btn inline-flex min-h-[44px] items-center gap-2 px-5 text-sm font-medium"
            >
              <KeyRound className="h-4 w-4" aria-hidden="true" />
              <span>Unlock scenario</span>
            </button>
            <Link
              href="/"
              className="ps-ghost-btn inline-flex min-h-[44px] items-center gap-2 px-4 text-sm font-medium text-[#A1A4A5]"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Return to simulator</span>
            </Link>
          </div>
        </form>
      </div>
    )
  }

  if (error || !data) {
    return (
      <div className="max-w-xl rounded-[24px] border border-[#292D30] bg-[#000000] p-8 ps-enter">
        <p className="font-mono text-sm text-[#F87171] tabular-nums">
          HTTP {status ?? 404}
        </p>
        <h1 className="mt-3 font-serif text-3xl font-normal tracking-[-0.01em] text-[#FFFFFF]">
          Scenario not found
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-[#A1A4A5]">
          {error ||
            "This scenario ID does not exist. Uploaded cohorts and their scenarios are purged on the next request after 24 hours."}
        </p>
        <div className="mt-8">
          <Link
            href="/"
            className="ps-ghost-btn inline-flex min-h-[44px] items-center gap-2 px-5 text-sm font-medium"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Open simulator</span>
          </Link>
        </div>
      </div>
    )
  }

  const { scenario, snapshot, replayCheck, simulation } = data
  const kpis = snapshot.kpis ?? simulation.kpis
  const p = simulation.params
  const capActive = p.grandfatherCapPct < 100 || p.grandfatheredAccountIds.length > 0

  const simQuery = new URLSearchParams({
    cohortId: p.cohortId,
    baseFee: String(p.baseFee),
    includedCredits: String(p.includedCredits),
    overagePer1k: String(p.overagePer1k),
    grandfatherCapPct: String(p.grandfatherCapPct),
    grandfatherMonths: String(p.grandfatherMonths),
  })
  if (p.grandfatheredAccountIds.length > 0) {
    simQuery.set("locked", p.grandfatheredAccountIds.join(","))
  }

  return (
    <div className="space-y-6 ps-enter">
      {/* Header & Actions */}
      <div className="rounded-[24px] border border-[#292D30] bg-[#000000] p-8">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
          <div className="max-w-2xl">
            <p className="font-mono text-xs text-[#A1A4A5]">
              SCENARIO{" "}
              <span className="text-[#00E5FF]">{scenario.id}</span> /{" "}
              {new Date(scenario.createdAt).toLocaleString()}
            </p>
            <h1 className="mt-2 font-serif text-3xl font-normal tracking-[-0.01em] text-[#FFFFFF]">
              {scenario.name}
            </h1>
            <p className="mt-2 font-mono text-xs text-[#A1A4A5] tabular-nums">
              cohort: {simulation.cohort.name} ({simulation.cohort.accountCount} accounts) / GET
              /api/scenarios/{scenario.id}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleCopyUrl}
              className="ps-ghost-btn inline-flex min-h-[44px] items-center gap-1.5 px-4 text-sm font-medium"
            >
              {copiedUrl ? (
                <Check className="h-4 w-4 text-[#34D399]" aria-hidden="true" />
              ) : (
                <Copy className="h-4 w-4" aria-hidden="true" />
              )}
              <span>{copiedUrl ? "Copied URL" : "Copy link"}</span>
            </button>
            <Link
              href={`/workspace?${simQuery.toString()}`}
              className="ps-ghost-btn inline-flex min-h-[44px] items-center gap-1.5 px-4 text-sm font-medium"
            >
              <span>Open in simulator</span>
              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>

        {/* Deterministic Replay Verification Bar */}
        <div className="mt-6 rounded-[16px] border border-[#292D30] bg-[#000000] p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex items-center gap-2">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: replayCheck.matched ? "#34D399" : "#F87171" }}
                aria-hidden="true"
              />
              <span
                className="font-mono text-xs font-medium"
                style={{ color: replayCheck.matched ? "#34D399" : "#F87171" }}
              >
                {replayCheck.matched
                  ? "REPLAY_VERIFIED: Stored snapshot matches live Postgres SQL"
                  : "REPLAY_DRIFT: Recomputed SQL differs from stored snapshot"}
              </span>
            </div>
            <span className="font-mono text-xs text-[#A1A4A5] tabular-nums">
              {simulation.latencyMs}ms live replay
            </span>
          </div>
          <div className="mt-3 grid gap-2 font-mono text-xs text-[#A1A4A5] sm:grid-cols-2">
            <p className="truncate">
              snapshotHash:{" "}
              <span className="text-[#00E5FF]">{replayCheck.snapshotHash ?? "none"}</span>
            </p>
            <p className="truncate">
              replayHash:{" "}
              <span className="text-[#00E5FF]">{replayCheck.replayHash}</span>
            </p>
          </div>
        </div>
      </div>

      {/* Snapshot KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="rounded-[16px] border border-[#292D30] bg-[#000000] p-5">
          <p className="text-[13px] text-[#A1A4A5]">Grandfathering cap cost</p>
          <p
            className={`mt-2 font-mono text-xl font-medium tabular-nums ${
              kpis.grandfatherCostMonthly > 0 ? "text-[#00E5FF]" : "text-[#FFFFFF]"
            }`}
          >
            {formatCurrency(kpis.grandfatherCostMonthly)}/mo
          </p>
          <p className="mt-1.5 font-mono text-xs text-[#A1A4A5] tabular-nums">
            {capActive
              ? `${formatCurrency(kpis.grandfatherTotalWindowCost)} / ${p.grandfatherMonths}m (${kpis.grandfatheredCount} protected)`
              : "Uncapped"}
          </p>
        </div>

        <div className="rounded-[16px] border border-[#292D30] bg-[#000000] p-5">
          <p className="text-[13px] text-[#A1A4A5]">Steady-state MRR (post-window)</p>
          <p className="mt-2 font-mono text-xl font-medium text-[#FFFFFF] tabular-nums">
            {formatCurrency(kpis.projectedMrrSteadyState)}
          </p>
          <p
            className={`mt-1.5 font-mono text-xs tabular-nums ${
              kpis.netMrrDeltaSteadyState >= 0 ? "text-[#34D399]" : "text-[#F87171]"
            }`}
          >
            {formatSignedCurrency(kpis.netMrrDeltaSteadyState)} (
            {formatSignedPct(kpis.netMrrDeltaSteadyStatePct)})
          </p>
        </div>

        <div className="rounded-[16px] border border-[#292D30] bg-[#000000] p-5">
          <p className="text-[13px] text-[#A1A4A5]">During-window MRR</p>
          <p className="mt-2 font-mono text-xl font-medium text-[#F0F0F0] tabular-nums">
            {formatCurrency(kpis.projectedMrrDuringWindow)}
          </p>
          <p
            className={`mt-1.5 font-mono text-xs tabular-nums ${
              kpis.netMrrDeltaDuringWindow >= 0 ? "text-[#34D399]" : "text-[#F87171]"
            }`}
          >
            {formatSignedCurrency(kpis.netMrrDeltaDuringWindow)} (
            {formatSignedPct(kpis.netMrrDeltaDuringWindowPct)})
          </p>
        </div>

        <div className="rounded-[16px] border border-[#292D30] bg-[#000000] p-5">
          <p className="text-[13px] text-[#A1A4A5]">Projected gross margin</p>
          <p className="mt-2 font-mono text-xl font-medium text-[#FFFFFF] tabular-nums">
            {kpis.projectedGrossMarginDuringWindowPct.toFixed(1)}%
          </p>
          <p className="mt-1.5 font-mono text-xs text-[#A1A4A5] tabular-nums">
            steady {kpis.projectedGrossMarginSteadyStatePct.toFixed(1)}% / now{" "}
            {kpis.currentGrossMarginPct.toFixed(1)}%
          </p>
        </div>

        <div className="rounded-[16px] border border-[#292D30] bg-[#000000] p-5">
          <p className="text-[13px] text-[#A1A4A5]">Bill shock (&gt;+35%)</p>
          <p
            className={`mt-2 font-mono text-xl font-medium tabular-nums ${
              kpis.billShockCount > 0 ? "text-[#F87171]" : "text-[#34D399]"
            }`}
          >
            {kpis.billShockCount} accounts
          </p>
          <p className="mt-1.5 font-mono text-xs text-[#A1A4A5] tabular-nums">
            break-even churn {kpis.breakEvenChurnDuringWindowPct.toFixed(1)}%
          </p>
        </div>
      </div>

      {/* Pricing Rule Parameters */}
      <section className="rounded-[16px] border border-[#292D30] bg-[#000000] p-6">
        <h2 className="font-display text-xl font-semibold tracking-[-0.04em] text-[#FFFFFF]">
          Pricing rule parameters
        </h2>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <div className="rounded-[16px] border border-[#292D30] p-3.5">
            <p className="text-xs text-[#A1A4A5]">Base fee</p>
            <p className="mt-1 font-mono text-sm text-[#FFFFFF] tabular-nums">${p.baseFee}/mo</p>
          </div>
          <div className="rounded-[16px] border border-[#292D30] p-3.5">
            <p className="text-xs text-[#A1A4A5]">Included credits</p>
            <p className="mt-1 font-mono text-sm text-[#FFFFFF] tabular-nums">
              {p.includedCredits.toLocaleString()}
            </p>
          </div>
          <div className="rounded-[16px] border border-[#292D30] p-3.5">
            <p className="text-xs text-[#A1A4A5]">Overage / 1k</p>
            <p className="mt-1 font-mono text-sm text-[#FFFFFF] tabular-nums">
              ${p.overagePer1k.toFixed(2)}
            </p>
          </div>
          <div className="rounded-[16px] border border-[#292D30] p-3.5">
            <p className="text-xs text-[#A1A4A5]">Grandfather cap</p>
            <p className="mt-1 font-mono text-sm text-[#00E5FF] tabular-nums">
              {p.grandfatherCapPct >= 100 ? "UNCAPPED" : `+${p.grandfatherCapPct}%`}
            </p>
          </div>
          <div className="rounded-[16px] border border-[#292D30] p-3.5">
            <p className="text-xs text-[#A1A4A5]">Cap window</p>
            <p className="mt-1 font-mono text-sm text-[#FFFFFF] tabular-nums">
              {p.grandfatherMonths} months
            </p>
          </div>
          <div className="rounded-[16px] border border-[#292D30] p-3.5">
            <p className="text-xs text-[#A1A4A5]">Manual locks</p>
            <p className="mt-1 font-mono text-sm text-[#FFFFFF] tabular-nums">
              {p.grandfatheredAccountIds.length} accounts
            </p>
          </div>
        </div>
      </section>

      {/* Account Replay Ledger */}
      <section className="rounded-[24px] border border-[#292D30] bg-[#000000] p-6 sm:p-8">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-display text-2xl font-semibold tracking-[-0.04em] text-[#FFFFFF]">
            Replayed account ledger ({simulation.accounts.length} accounts)
          </h2>
          <span className="font-mono text-xs text-[#A1A4A5] tabular-nums">
            sorted by delta desc
          </span>
        </div>

        <div className="mt-5 hidden md:block overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#292D30] text-[#A1A4A5]">
                <th className="py-3 pr-3 font-medium">ID</th>
                <th className="py-3 pr-3 font-medium">Account</th>
                <th className="py-3 pr-3 text-right font-medium">Credits/mo</th>
                <th className="py-3 pr-3 text-right font-medium">Current</th>
                <th className="py-3 pr-3 text-right font-medium">New bill</th>
                <th className="py-3 pr-3 text-right font-medium">Delta</th>
                <th className="py-3 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#292D30]">
              {simulation.accounts.map((acc) => (
                <tr key={acc.id}>
                  <td className="py-3 pr-3 font-mono text-[#A1A4A5] tabular-nums">#{acc.id}</td>
                  <td className="py-3 pr-3">
                    <p className="text-sm font-medium text-[#FFFFFF]">{acc.accountName}</p>
                    <p className="text-xs text-[#A1A4A5]">{acc.segment}</p>
                  </td>
                  <td className="py-3 pr-3 text-right font-mono text-[#A1A4A5] tabular-nums">
                    {acc.monthlyCredits.toLocaleString()}
                  </td>
                  <td className="py-3 pr-3 text-right font-mono text-[#F0F0F0] tabular-nums">
                    {formatCurrency(acc.currentMrr)}
                  </td>
                  <td className="py-3 pr-3 text-right font-mono font-medium text-[#FFFFFF] tabular-nums">
                    {formatCurrency(acc.newBill)}
                  </td>
                  <td
                    className={`py-3 pr-3 text-right font-mono font-medium tabular-nums ${
                      acc.deltaPct > 35
                        ? "text-[#00E5FF]"
                        : acc.deltaPct > 15
                        ? "text-[#60A5FA]"
                        : "text-[#34D399]"
                    }`}
                  >
                    {formatSignedPct(acc.deltaPct)}
                  </td>
                  <td className="py-3">
                    <RiskBadge tier={acc.riskTier} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-5 space-y-3 md:hidden">
          {simulation.accounts.map((acc) => (
            <div
              key={acc.id}
              className="rounded-[16px] border border-[#292D30] bg-[#000000] p-4 space-y-2.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-[#FFFFFF]">
                    <span className="font-mono text-xs text-[#A1A4A5] mr-1.5">#{acc.id}</span>
                    {acc.accountName}
                  </p>
                  <p className="font-mono text-xs text-[#A1A4A5] tabular-nums">
                    {acc.segment} / {acc.monthlyCredits.toLocaleString()} credits/mo
                  </p>
                </div>
                <RiskBadge tier={acc.riskTier} />
              </div>
              <div className="flex items-center justify-between font-mono text-xs tabular-nums">
                <span className="text-[#A1A4A5]">
                  {formatCurrency(acc.currentMrr)} -&gt;{" "}
                  <strong className="font-medium text-[#FFFFFF]">
                    {formatCurrency(acc.newBill)}
                  </strong>
                </span>
                <span
                  className={`font-medium ${
                    acc.deltaPct > 35
                      ? "text-[#00E5FF]"
                      : acc.deltaPct > 15
                      ? "text-[#60A5FA]"
                      : "text-[#34D399]"
                  }`}
                >
                  {formatSignedPct(acc.deltaPct)}
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}
