"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import {
  Check,
  Copy,
  ExternalLink,
  Lock,
  Search,
  Share2,
  Trash2,
  Unlock,
  Upload,
} from "lucide-react"
import { BuyerPanelSection } from "./buyer-panel-section"
import { CsvUploadModal } from "./csv-upload-modal"
import { RiskBadge } from "./risk-badge"
import {
  formatCurrency,
  formatSignedCurrency,
  formatSignedPct,
  type BacklashMatchResult,
  type BuyerPanelResponse,
  type RiskTier,
  type SimulationParams,
  type SimulationResult,
} from "./types"

const DEFAULT_COHORT_ID = "default-synthetic-50"

const PRESETS: Array<{
  label: string
  params: Omit<SimulationParams, "cohortId" | "grandfatheredAccountIds">
}> = [
  {
    label: "Uncapped hybrid",
    params: {
      baseFee: 99,
      includedCredits: 25000,
      overagePer1k: 3.5,
      grandfatherCapPct: 100,
      grandfatherMonths: 6,
    },
  },
  {
    label: "+20% cap (6 mo)",
    params: {
      baseFee: 99,
      includedCredits: 25000,
      overagePer1k: 3.5,
      grandfatherCapPct: 20,
      grandfatherMonths: 6,
    },
  },
  {
    label: "Freeze bills (0% cap)",
    params: {
      baseFee: 99,
      includedCredits: 25000,
      overagePer1k: 3.5,
      grandfatherCapPct: 0,
      grandfatherMonths: 12,
    },
  },
]

function readInitialParams(sp: URLSearchParams): SimulationParams {
  const num = (key: string, fallback: number) => {
    const raw = sp.get(key)
    if (!raw) return fallback
    const parsed = Number(raw)
    return Number.isFinite(parsed) ? parsed : fallback
  }
  const lockedRaw = sp.get("locked")
  const locked = lockedRaw
    ? lockedRaw
        .split(",")
        .map(Number)
        .filter((n) => Number.isInteger(n) && n > 0)
    : []

  return {
    cohortId: sp.get("cohortId")?.trim() || DEFAULT_COHORT_ID,
    baseFee: num("baseFee", 99),
    includedCredits: num("includedCredits", 25000),
    overagePer1k: num("overagePer1k", 3.5),
    grandfatherCapPct: num("grandfatherCapPct", 100),
    grandfatherMonths: num("grandfatherMonths", 6),
    grandfatheredAccountIds: locked,
  }
}

export function PricingWorkspace() {
  const searchParams = useSearchParams()
  const [params, setParams] = useState<SimulationParams>(() =>
    readInitialParams(searchParams)
  )
  const [ownerToken, setOwnerToken] = useState<string | null>(() => {
    if (typeof window === "undefined") return null
    const cid = searchParams.get("cohortId")?.trim() || DEFAULT_COHORT_ID
    if (cid === DEFAULT_COHORT_ID) return null
    return window.sessionStorage.getItem(`ps_owner_${cid}`)
  })

  const [sim, setSim] = useState<SimulationResult | null>(null)
  const [simLoading, setSimLoading] = useState(true)
  const [simError, setSimError] = useState<string | null>(null)

  const [activeTab, setActiveTab] = useState<"accounts" | "analysis">("accounts")
  const [tierFilter, setTierFilter] = useState<"All" | RiskTier>("All")
  const [searchQuery, setSearchQuery] = useState("")

  const [uploadOpen, setUploadOpen] = useState(false)
  const [savingScenario, setSavingScenario] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [savedSharePath, setSavedSharePath] = useState<string | null>(null)
  const [copiedShare, setCopiedShare] = useState(false)

  const [backlash, setBacklash] = useState<BacklashMatchResult | null>(null)
  const [backlashLoading, setBacklashLoading] = useState(false)
  const [backlashError, setBacklashError] = useState<string | null>(null)

  const [buyerPanel, setBuyerPanel] = useState<BuyerPanelResponse | null>(null)
  const [buyerPanelLoading, setBuyerPanelLoading] = useState(false)
  const [buyerPanelError, setBuyerPanelError] = useState<string | null>(null)
  const [panelLoadedOnce, setPanelLoadedOnce] = useState(false)

  const simAbortRef = useRef<AbortController | null>(null)

  const buildHeaders = useCallback(
    (token: string | null): HeadersInit => {
      const h: Record<string, string> = { "Content-Type": "application/json" }
      if (token) h["x-owner-token"] = token
      return h
    },
    []
  )

  // Debounced Postgres SQL simulation whenever sliders or cohort change
  useEffect(() => {
    const timer = setTimeout(async () => {
      simAbortRef.current?.abort()
      const controller = new AbortController()
      simAbortRef.current = controller

      setSimLoading(true)
      setSimError(null)
      try {
        const res = await fetch("/api/simulate", {
          method: "POST",
          headers: buildHeaders(ownerToken),
          body: JSON.stringify(params),
          signal: controller.signal,
        })
        const json = await res.json()
        if (!res.ok) {
          setSimError(json.error || `Simulation failed (HTTP ${res.status}).`)
          return
        }
        setSim(json as SimulationResult)
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          setSimError("Could not reach the simulation API. Please retry.")
        }
      } finally {
        setSimLoading(false)
      }
    }, 140)

    return () => clearTimeout(timer)
  }, [params, ownerToken, buildHeaders])

  const fetchBacklash = useCallback(async () => {
    setBacklashLoading(true)
    setBacklashError(null)
    try {
      const res = await fetch("/api/backlash-match", {
        method: "POST",
        headers: buildHeaders(ownerToken),
        body: JSON.stringify(params),
      })
      const json = await res.json()
      if (!res.ok) {
        setBacklashError(json.error || `Backlash match failed (HTTP ${res.status}).`)
        return
      }
      setBacklash(json as BacklashMatchResult)
    } catch {
      setBacklashError("Could not load backlash pattern matches.")
    } finally {
      setBacklashLoading(false)
    }
  }, [params, ownerToken, buildHeaders])

  const fetchBuyerPanel = useCallback(async () => {
    setBuyerPanelLoading(true)
    setBuyerPanelError(null)
    try {
      const res = await fetch("/api/buyer-panel", {
        method: "POST",
        headers: buildHeaders(ownerToken),
        body: JSON.stringify(params),
      })
      const json = await res.json()
      if (!res.ok) {
        setBuyerPanelError(json.error || `Buyer panel failed (HTTP ${res.status}).`)
        return
      }
      setBuyerPanel(json as BuyerPanelResponse)
      setPanelLoadedOnce(true)
    } catch {
      setBuyerPanelError("Could not reach Netlify AI Gateway buyer panel.")
    } finally {
      setBuyerPanelLoading(false)
    }
  }, [params, ownerToken, buildHeaders])

  // Load backlash match + precomputed default buyer panel when opening the Analysis tab
  useEffect(() => {
    if (activeTab !== "analysis") return
    fetchBacklash()
    if (!panelLoadedOnce) {
      fetchBuyerPanel()
    }
  }, [activeTab, fetchBacklash, fetchBuyerPanel, panelLoadedOnce])

  const toggleAccountLock = (accountId: number) => {
    setSavedSharePath(null)
    setParams((prev) => {
      const exists = prev.grandfatheredAccountIds.includes(accountId)
      const next = exists
        ? prev.grandfatheredAccountIds.filter((id) => id !== accountId)
        : [...prev.grandfatheredAccountIds, accountId]
      return { ...prev, grandfatheredAccountIds: next }
    })
  }

  const updateParam = <K extends keyof SimulationParams>(
    key: K,
    value: SimulationParams[K]
  ) => {
    setSavedSharePath(null)
    setParams((prev) => ({ ...prev, [key]: value }))
  }

  const applyPreset = (
    presetParams: Omit<SimulationParams, "cohortId" | "grandfatheredAccountIds">
  ) => {
    setSavedSharePath(null)
    setParams((prev) => ({
      ...prev,
      ...presetParams,
      grandfatheredAccountIds: [],
    }))
  }

  const handleSaveScenario = async () => {
    setSavingScenario(true)
    setSaveError(null)
    try {
      const capLabel =
        params.grandfatherCapPct < 100
          ? `Cap +${params.grandfatherCapPct}% (${params.grandfatherMonths}m)`
          : "Uncapped"
      const res = await fetch("/api/scenarios", {
        method: "POST",
        headers: buildHeaders(ownerToken),
        body: JSON.stringify({
          ...params,
          name: `$${params.baseFee} base + $${params.overagePer1k}/1k (${capLabel})`,
        }),
      })
      const json = await res.json()
      if (!res.ok) {
        setSaveError(json.error || "Could not save scenario.")
        return
      }
      setSavedSharePath(json.sharePath)
    } catch {
      setSaveError("Network error while saving scenario.")
    } finally {
      setSavingScenario(false)
    }
  }

  const handleCopyShareLink = async () => {
    if (!savedSharePath) return
    const fullUrl = `${window.location.origin}${savedSharePath}`
    await navigator.clipboard.writeText(fullUrl)
    setCopiedShare(true)
    setTimeout(() => setCopiedShare(false), 2000)
  }

  const handleDeleteUploadedCohort = async () => {
    if (!sim || sim.cohort.isSynthetic || !ownerToken) return
    const cid = sim.cohort.id
    try {
      await fetch(`/api/cohorts?cohortId=${encodeURIComponent(cid)}`, {
        method: "DELETE",
        headers: { "x-owner-token": ownerToken },
      })
      window.sessionStorage.removeItem(`ps_owner_${cid}`)
      setOwnerToken(null)
      setSavedSharePath(null)
      setParams((prev) => ({
        ...prev,
        cohortId: DEFAULT_COHORT_ID,
        grandfatheredAccountIds: [],
      }))
    } catch {
      setSimError("Failed to delete uploaded cohort.")
    }
  }

  const filteredAccounts = useMemo(() => {
    if (!sim) return []
    const q = searchQuery.trim().toLowerCase()
    return sim.accounts.filter((a) => {
      if (tierFilter !== "All" && a.riskTier !== tierFilter) return false
      if (q && !a.accountName.toLowerCase().includes(q) && !a.segment.toLowerCase().includes(q)) {
        return false
      }
      return true
    })
  }, [sim, tierFilter, searchQuery])

  const kpis = sim?.kpis
  const isStalePanel = Boolean(buyerPanel && sim && buyerPanel.scenarioHash !== sim.scenarioHash)
  const capActive = params.grandfatherCapPct < 100 || params.grandfatheredAccountIds.length > 0

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="flex flex-col gap-3 rounded-lg border border-line bg-surface p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold text-text">
              {sim?.cohort.name ?? "Synthetic Sample Cohort (50 B2B AI SaaS Accounts)"}
            </span>
            {sim && !sim.cohort.isSynthetic && (
              <span className="rounded bg-protected-bg px-2 py-0.5 font-mono text-xs text-protected">
                Private (24h TTL)
              </span>
            )}
          </div>
          <p className="mt-0.5 font-mono text-xs text-text-muted tabular-nums">
            {sim
              ? `${sim.cohort.accountCount} accounts | Postgres SQL ${sim.latencyMs}ms | Hash ${sim.scenarioHash.slice(0, 10)}`
              : "Loading Postgres cohort..."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {sim && !sim.cohort.isSynthetic && (
            <button
              type="button"
              onClick={handleDeleteUploadedCohort}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-line-strong bg-surface px-3.5 text-sm font-medium text-danger transition-colors duration-150 hover:bg-danger-bg"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              <span>Delete upload</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setUploadOpen(true)}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-line-strong bg-surface px-4 text-sm font-medium text-text transition-colors duration-150 hover:bg-surface-subtle"
          >
            <Upload className="h-4 w-4" aria-hidden="true" />
            <span>Upload CSV</span>
          </button>
          <button
            type="button"
            onClick={handleSaveScenario}
            disabled={savingScenario || !sim}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md bg-accent px-4 text-sm font-medium text-white transition-colors duration-150 hover:bg-accent-hover disabled:opacity-50"
          >
            <Share2 className="h-4 w-4" aria-hidden="true" />
            <span>{savingScenario ? "Saving..." : "Save scenario link"}</span>
          </button>
        </div>
      </div>

      {/* Shareable Scenario Confirmation Strip */}
      {savedSharePath && (
        <div className="flex flex-col gap-3 rounded-md border border-line bg-safe-bg px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 text-sm text-safe">
            <span className="font-medium">Scenario snapshot saved in Postgres:</span>{" "}
            <Link href={savedSharePath} className="font-mono underline break-all">
              {savedSharePath}
            </Link>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopyShareLink}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-line-strong bg-surface px-3.5 text-xs font-medium text-text hover:bg-surface-subtle"
            >
              {copiedShare ? <Check className="h-3.5 w-3.5 text-safe" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copiedShare ? "Copied URL" : "Copy link"}</span>
            </button>
            <Link
              href={savedSharePath}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-line-strong bg-surface px-3.5 text-xs font-medium text-text hover:bg-surface-subtle"
            >
              <span>Inspect replay</span>
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      )}

      {(simError || saveError) && (
        <div role="alert" className="rounded-md border border-danger/30 bg-danger-bg p-3.5 text-sm text-danger">
          {simError || saveError}
        </div>
      )}

      {/* KPI Strip: Leads with Grandfathering Window Cost, then Steady-State MRR, During-Window MRR, Gross Margin, Bill Shock */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <div className="rounded-lg border border-line bg-surface p-4">
          <p className="text-xs font-medium text-text-muted">Grandfathering cap cost</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-text tabular-nums">
            {kpis ? `${formatCurrency(kpis.grandfatherCostMonthly)}/mo` : "..."}
          </p>
          <p className="mt-1 font-mono text-xs text-text-muted tabular-nums">
            {kpis
              ? capActive
                ? `${formatCurrency(kpis.grandfatherTotalWindowCost)} over ${params.grandfatherMonths} mo (${kpis.grandfatheredCount} protected)`
                : "Uncapped (no active cap or locks)"
              : ""}
          </p>
        </div>

        <div className="rounded-lg border border-line bg-surface p-4">
          <p className="text-xs font-medium text-text-muted">Steady-state MRR (post-window)</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-text tabular-nums">
            {kpis ? formatCurrency(kpis.projectedMrrSteadyState) : "..."}
          </p>
          <p
            className={`mt-1 font-mono text-xs tabular-nums ${
              kpis && kpis.netMrrDeltaSteadyState >= 0 ? "text-safe" : "text-danger"
            }`}
          >
            {kpis
              ? `${formatSignedCurrency(kpis.netMrrDeltaSteadyState)} (${formatSignedPct(kpis.netMrrDeltaSteadyStatePct)}) vs ${formatCurrency(kpis.currentMrr)}`
              : ""}
          </p>
        </div>

        <div className="rounded-lg border border-line bg-surface p-4">
          <p className="text-xs font-medium text-text-muted">During-window MRR</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-text tabular-nums">
            {kpis ? formatCurrency(kpis.projectedMrrDuringWindow) : "..."}
          </p>
          <p
            className={`mt-1 font-mono text-xs tabular-nums ${
              kpis && kpis.netMrrDeltaDuringWindow >= 0 ? "text-safe" : "text-danger"
            }`}
          >
            {kpis
              ? `${formatSignedCurrency(kpis.netMrrDeltaDuringWindow)} (${formatSignedPct(kpis.netMrrDeltaDuringWindowPct)}) while cap applies`
              : ""}
          </p>
        </div>

        <div className="rounded-lg border border-line bg-surface p-4">
          <p className="text-xs font-medium text-text-muted">Projected gross margin</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-text tabular-nums">
            {kpis ? `${kpis.projectedGrossMarginDuringWindowPct.toFixed(1)}%` : "..."}
          </p>
          <p className="mt-1 font-mono text-xs text-text-muted tabular-nums">
            {kpis
              ? `Steady ${kpis.projectedGrossMarginSteadyStatePct.toFixed(1)}% (now ${kpis.currentGrossMarginPct.toFixed(1)}%)`
              : ""}
          </p>
        </div>

        <div className="rounded-lg border border-line bg-surface p-4">
          <p className="text-xs font-medium text-text-muted">Bill shock (&gt;+35%)</p>
          <p
            className={`mt-1.5 font-mono text-2xl font-semibold tabular-nums ${
              kpis && kpis.billShockCount > 0 ? "text-danger" : "text-safe"
            }`}
          >
            {kpis ? `${kpis.billShockCount} accounts` : "..."}
          </p>
          <p className="mt-1 font-mono text-xs text-text-muted tabular-nums">
            {kpis
              ? `Break-even churn ${kpis.breakEvenChurnDuringWindowPct.toFixed(1)}% (steady ${kpis.breakEvenChurnSteadyStatePct.toFixed(1)}%)`
              : ""}
          </p>
        </div>
      </div>

      {/* Main Split: Left Pricing Sliders Rail + Right Distribution & Data Stage */}
      <div className="grid gap-6 lg:grid-cols-[330px_minmax(0,1fr)] lg:items-start">
        {/* Left Rail: Interactive Sliders */}
        <aside className="rounded-lg border border-line bg-surface p-5 space-y-5">
          <div>
            <h2 className="text-sm font-semibold text-text">Hybrid pricing rules</h2>
            <p className="mt-1 text-xs text-text-muted">
              Drag any slider to recalculate all accounts in Postgres SQL.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => applyPreset(preset.params)}
                className="inline-flex min-h-[44px] items-center rounded-md border border-line-strong bg-bg px-3 text-xs font-medium text-text transition-colors duration-150 hover:bg-surface-subtle"
              >
                {preset.label}
              </button>
            ))}
          </div>

          <div className="space-y-4">
            <div>
              <div className="flex items-baseline justify-between gap-2">
                <label htmlFor="slider-base-fee" className="text-sm font-medium text-text">
                  Base platform fee
                </label>
                <span className="font-mono text-sm font-semibold text-text tabular-nums">
                  ${params.baseFee}/mo
                </span>
              </div>
              <input
                id="slider-base-fee"
                type="range"
                min={0}
                max={500}
                step={5}
                value={params.baseFee}
                onChange={(e) => updateParam("baseFee", Number(e.target.value))}
                className="ps-slider"
              />
            </div>

            <div>
              <div className="flex items-baseline justify-between gap-2">
                <label htmlFor="slider-included-credits" className="text-sm font-medium text-text">
                  Included credits
                </label>
                <span className="font-mono text-sm font-semibold text-text tabular-nums">
                  {params.includedCredits.toLocaleString()}/mo
                </span>
              </div>
              <input
                id="slider-included-credits"
                type="range"
                min={0}
                max={200000}
                step={5000}
                value={params.includedCredits}
                onChange={(e) => updateParam("includedCredits", Number(e.target.value))}
                className="ps-slider"
              />
            </div>

            <div>
              <div className="flex items-baseline justify-between gap-2">
                <label htmlFor="slider-overage" className="text-sm font-medium text-text">
                  Overage rate (per 1k)
                </label>
                <span className="font-mono text-sm font-semibold text-text tabular-nums">
                  ${params.overagePer1k.toFixed(2)}
                </span>
              </div>
              <input
                id="slider-overage"
                type="range"
                min={0}
                max={15}
                step={0.25}
                value={params.overagePer1k}
                onChange={(e) => updateParam("overagePer1k", Number(e.target.value))}
                className="ps-slider"
              />
            </div>

            <div>
              <div className="flex items-baseline justify-between gap-2">
                <label htmlFor="slider-gf-cap" className="text-sm font-medium text-text">
                  Grandfathering cap
                </label>
                <span className="font-mono text-sm font-semibold text-text tabular-nums">
                  {params.grandfatherCapPct >= 100
                    ? "Uncapped"
                    : `+${params.grandfatherCapPct}% max`}
                </span>
              </div>
              <input
                id="slider-gf-cap"
                type="range"
                min={0}
                max={100}
                step={5}
                value={params.grandfatherCapPct}
                onChange={(e) => updateParam("grandfatherCapPct", Number(e.target.value))}
                className="ps-slider"
              />
            </div>

            <div>
              <div className="flex items-baseline justify-between gap-2">
                <label htmlFor="slider-gf-months" className="text-sm font-medium text-text">
                  Cap window duration
                </label>
                <span className="font-mono text-sm font-semibold text-text tabular-nums">
                  {params.grandfatherMonths} months
                </span>
              </div>
              <input
                id="slider-gf-months"
                type="range"
                min={1}
                max={24}
                step={1}
                value={params.grandfatherMonths}
                onChange={(e) => updateParam("grandfatherMonths", Number(e.target.value))}
                className="ps-slider"
              />
            </div>
          </div>

          {params.grandfatheredAccountIds.length > 0 && (
            <div className="rounded-md border border-line bg-protected-bg p-3 text-xs text-protected">
              <div className="flex items-center justify-between gap-2">
                <span>
                  {params.grandfatheredAccountIds.length} account(s) manually locked at current MRR
                </span>
                <button
                  type="button"
                  onClick={() => updateParam("grandfatheredAccountIds", [])}
                  className="font-medium underline"
                >
                  Clear locks
                </button>
              </div>
            </div>
          )}
        </aside>

        {/* Right Stage: Distribution + Tabs */}
        <div className="min-w-0 space-y-6">
          {/* 4-Bucket Distribution Bar */}
          {sim && (
            <section
              aria-label="Bill change distribution"
              className="rounded-lg border border-line bg-surface p-4"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="text-sm font-semibold text-text">
                  Bill change distribution ({sim.kpis.accountCount} accounts)
                </h2>
                <span className="font-mono text-xs text-text-muted tabular-nums">
                  Median change: {formatSignedPct(sim.kpis.medianDeltaPct)}
                </span>
              </div>

              <div className="mt-3 flex h-3 w-full overflow-hidden rounded bg-surface-subtle">
                {sim.distribution.map((b) => {
                  const bgClass =
                    b.key === "decrease"
                      ? "bg-safe"
                      : b.key === "safe"
                      ? "bg-accent"
                      : b.key === "watch"
                      ? "bg-watch"
                      : "bg-danger"
                  return (
                    <div
                      key={b.key}
                      style={{ width: `${b.pct}%` }}
                      className={`${bgClass} transition-all duration-200`}
                      title={`${b.label}: ${b.count} (${b.pct}%)`}
                    />
                  )
                })}
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {sim.distribution.map((b) => (
                  <div key={b.key} className="rounded border border-line bg-bg px-2.5 py-2">
                    <p className="text-xs text-text-muted">{b.label}</p>
                    <p className="mt-0.5 font-mono text-sm font-semibold text-text tabular-nums">
                      {b.count}{" "}
                      <span className="text-xs font-normal text-text-muted">({b.pct}%)</span>
                    </p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Workspace Tabs */}
          <div className="rounded-lg border border-line bg-surface">
            <div
              role="tablist"
              aria-label="Workspace views"
              className="flex border-b border-line px-2 pt-2"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "accounts"}
                onClick={() => setActiveTab("accounts")}
                className={`min-h-[44px] border-b-2 px-4 text-sm font-medium transition-colors duration-150 ${
                  activeTab === "accounts"
                    ? "border-accent text-text"
                    : "border-transparent text-text-muted hover:text-text"
                }`}
              >
                Account ledger ({sim?.kpis.accountCount ?? 50})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "analysis"}
                onClick={() => setActiveTab("analysis")}
                className={`min-h-[44px] border-b-2 px-4 text-sm font-medium transition-colors duration-150 ${
                  activeTab === "analysis"
                    ? "border-accent text-text"
                    : "border-transparent text-text-muted hover:text-text"
                }`}
              >
                Backlash &amp; buyer panel
              </button>
            </div>

            <div className="p-4 sm:p-5">
              {activeTab === "accounts" ? (
                <div className="space-y-4">
                  {/* Filters & Search */}
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex flex-wrap gap-1.5">
                      {(["All", "Bill Shock", "Watch", "Safe", "Grandfathered"] as const).map(
                        (tier) => (
                          <button
                            key={tier}
                            type="button"
                            onClick={() => setTierFilter(tier)}
                            className={`min-h-[44px] rounded-md border px-3 text-xs font-medium transition-colors duration-150 ${
                              tierFilter === tier
                                ? "border-text bg-text text-white"
                                : "border-line-strong bg-surface text-text hover:bg-surface-subtle"
                            }`}
                          >
                            {tier}
                          </button>
                        )
                      )}
                    </div>

                    <div className="relative w-full sm:w-60">
                      <Search
                        className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted"
                        aria-hidden="true"
                      />
                      <input
                        type="search"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Filter accounts..."
                        aria-label="Filter accounts by name or segment"
                        className="min-h-[44px] w-full rounded-md border border-line-strong bg-bg pl-9 pr-3 text-sm text-text"
                      />
                    </div>
                  </div>

                  {simLoading && !sim ? (
                    <div className="space-y-2">
                      {[0, 1, 2, 3, 4].map((i) => (
                        <div key={i} className="h-12 rounded bg-surface-subtle animate-pulse" />
                      ))}
                    </div>
                  ) : filteredAccounts.length === 0 ? (
                    <div className="rounded-md border border-line bg-bg p-8 text-center">
                      <p className="text-sm font-medium text-text">No accounts match this filter.</p>
                      <p className="mt-1 text-xs text-text-muted">
                        Clear the search box or switch back to &quot;All&quot; tiers to view every account.
                      </p>
                    </div>
                  ) : (
                    <>
                      {/* Desktop Ledger Table */}
                      <div className="hidden md:block overflow-x-auto">
                        <table className="w-full border-collapse text-left text-sm">
                          <thead>
                            <tr className="border-b border-line bg-bg text-xs font-medium text-text-muted">
                              <th className="px-3 py-2.5">Account</th>
                              <th className="px-3 py-2.5">Segment</th>
                              <th className="px-3 py-2.5 text-right">Credits/mo</th>
                              <th className="px-3 py-2.5 text-right">Current</th>
                              <th className="px-3 py-2.5 text-right">New bill</th>
                              <th className="px-3 py-2.5 text-right">Change</th>
                              <th className="px-3 py-2.5">Tier</th>
                              <th className="px-3 py-2.5 text-right">Rate lock</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-line">
                            {filteredAccounts.map((acc) => {
                              const manuallyLocked = params.grandfatheredAccountIds.includes(acc.id)
                              return (
                                <tr
                                  key={acc.id}
                                  className="transition-colors duration-150 hover:bg-bg"
                                >
                                  <td className="px-3 py-2.5 font-medium text-text">
                                    {acc.accountName}
                                  </td>
                                  <td className="px-3 py-2.5 text-xs text-text-muted">
                                    {acc.segment}
                                  </td>
                                  <td className="px-3 py-2.5 text-right font-mono text-xs text-text-muted tabular-nums">
                                    {acc.monthlyCredits.toLocaleString()}
                                  </td>
                                  <td className="px-3 py-2.5 text-right font-mono text-xs text-text tabular-nums">
                                    {formatCurrency(acc.currentMrr)}
                                  </td>
                                  <td className="px-3 py-2.5 text-right font-mono text-xs font-semibold text-text tabular-nums">
                                    {formatCurrency(acc.newBill)}
                                  </td>
                                  <td
                                    className={`px-3 py-2.5 text-right font-mono text-xs font-medium tabular-nums ${
                                      acc.deltaPct > 35
                                        ? "text-danger"
                                        : acc.deltaPct > 15
                                        ? "text-watch"
                                        : "text-safe"
                                    }`}
                                  >
                                    {formatSignedPct(acc.deltaPct)}
                                  </td>
                                  <td className="px-3 py-2.5">
                                    <RiskBadge tier={acc.riskTier} />
                                  </td>
                                  <td className="px-3 py-2.5 text-right">
                                    <button
                                      type="button"
                                      onClick={() => toggleAccountLock(acc.id)}
                                      className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-md border px-3 text-xs font-medium transition-colors duration-150 ${
                                        manuallyLocked
                                          ? "border-protected bg-protected text-white"
                                          : "border-line-strong bg-surface text-text hover:bg-surface-subtle"
                                      }`}
                                    >
                                      {manuallyLocked ? (
                                        <>
                                          <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                                          <span>Locked</span>
                                        </>
                                      ) : (
                                        <>
                                          <Unlock className="h-3.5 w-3.5" aria-hidden="true" />
                                          <span>Lock rate</span>
                                        </>
                                      )}
                                    </button>
                                  </td>
                                </tr>
                              )
                            })}
                          </tbody>
                        </table>
                      </div>

                      {/* Mobile Stacked Cards (zero horizontal scroll at 390px) */}
                      <div className="space-y-3 md:hidden">
                        {filteredAccounts.map((acc) => {
                          const manuallyLocked = params.grandfatheredAccountIds.includes(acc.id)
                          return (
                            <div
                              key={acc.id}
                              className="rounded-md border border-line bg-bg p-3.5 space-y-2.5"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <p className="truncate text-sm font-semibold text-text">
                                    {acc.accountName}
                                  </p>
                                  <p className="text-xs text-text-muted">
                                    {acc.segment} | {acc.monthlyCredits.toLocaleString()} credits/mo
                                  </p>
                                </div>
                                <RiskBadge tier={acc.riskTier} />
                              </div>

                              <div className="flex items-center justify-between font-mono text-xs tabular-nums">
                                <span className="text-text-muted">
                                  {formatCurrency(acc.currentMrr)} -&gt;{" "}
                                  <strong className="text-text">{formatCurrency(acc.newBill)}</strong>
                                </span>
                                <span
                                  className={`font-semibold ${
                                    acc.deltaPct > 35
                                      ? "text-danger"
                                      : acc.deltaPct > 15
                                      ? "text-watch"
                                      : "text-safe"
                                  }`}
                                >
                                  {formatSignedPct(acc.deltaPct)}
                                </span>
                              </div>

                              <button
                                type="button"
                                onClick={() => toggleAccountLock(acc.id)}
                                className={`inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-md border px-3 text-xs font-medium ${
                                  manuallyLocked
                                    ? "border-protected bg-protected text-white"
                                    : "border-line-strong bg-surface text-text"
                                }`}
                              >
                                {manuallyLocked ? (
                                  <>
                                    <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                                    <span>Locked at {formatCurrency(acc.currentMrr)}</span>
                                  </>
                                ) : (
                                  <>
                                    <Unlock className="h-3.5 w-3.5" aria-hidden="true" />
                                    <span>Lock current rate</span>
                                  </>
                                )}
                              </button>
                            </div>
                          )
                        })}
                      </div>
                    </>
                  )}
                </div>
              ) : (
                <BuyerPanelSection
                  backlash={backlash}
                  backlashLoading={backlashLoading}
                  backlashError={backlashError}
                  buyerPanel={buyerPanel}
                  buyerPanelLoading={buyerPanelLoading}
                  buyerPanelError={buyerPanelError}
                  isStalePanel={isStalePanel}
                  onRunBuyerPanel={fetchBuyerPanel}
                />
              )}
            </div>
          </div>
        </div>
      </div>

      <CsvUploadModal
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        onUploaded={(payload) => {
          window.sessionStorage.setItem(`ps_owner_${payload.cohortId}`, payload.ownerToken)
          setOwnerToken(payload.ownerToken)
          setSavedSharePath(null)
          setPanelLoadedOnce(false)
          setBuyerPanel(null)
          setParams((prev) => ({
            ...prev,
            cohortId: payload.cohortId,
            grandfatheredAccountIds: [],
          }))
        }}
      />
    </div>
  )
}
