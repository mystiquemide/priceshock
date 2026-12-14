"use client"

import { useState } from "react"
import {
  AlertCircle,
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  RefreshCw,
} from "lucide-react"
import type { BacklashMatchResult, BuyerPanelResponse, BuyerPersonaResult } from "./types"

interface BuyerPanelSectionProps {
  backlash: BacklashMatchResult | null
  backlashLoading: boolean
  backlashError: string | null
  buyerPanel: BuyerPanelResponse | null
  buyerPanelLoading: boolean
  buyerPanelError: string | null
  isStalePanel: boolean
  onRunBuyerPanel: () => void
}

function ChurnRiskTag({ risk }: { risk: BuyerPersonaResult["churnRisk"] }) {
  if (risk === "Critical" || risk === "High") {
    return (
      <span className="inline-flex items-center gap-1 rounded bg-danger-bg px-2 py-0.5 text-xs font-medium text-danger">
        <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
        <span>{risk} risk</span>
      </span>
    )
  }
  if (risk === "Medium") {
    return (
      <span className="inline-flex items-center gap-1 rounded bg-watch-bg px-2 py-0.5 text-xs font-medium text-watch">
        <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Medium risk</span>
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-1 rounded bg-safe-bg px-2 py-0.5 text-xs font-medium text-safe">
      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
      <span>Low risk</span>
    </span>
  )
}

export function BuyerPanelSection({
  backlash,
  backlashLoading,
  backlashError,
  buyerPanel,
  buyerPanelLoading,
  buyerPanelError,
  isStalePanel,
  onRunBuyerPanel,
}: BuyerPanelSectionProps) {
  const [copiedPersona, setCopiedPersona] = useState<string | null>(null)

  const handleCopyEmail = async (p: BuyerPersonaResult) => {
    const full = `Subject: ${p.migrationEmailSubject}\n\n${p.migrationEmailBody}`
    await navigator.clipboard.writeText(full)
    setCopiedPersona(p.persona)
    setTimeout(() => setCopiedPersona(null), 2000)
  }

  return (
    <div className="space-y-8">
      {/* 1. Documented Backlash Pattern Match */}
      <section aria-labelledby="backlash-heading">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 id="backlash-heading" className="text-base font-semibold text-text">
              Documented pricing backlash pattern match
            </h2>
            <p className="mt-1 text-sm text-text-muted">
              Scored in Postgres via SQL metric distance (0 to 75) plus full-text search rank (0 to 25).
            </p>
          </div>
          {backlash && (
            <span className="font-mono text-xs text-text-muted">
              {backlash.cached ? "Cached in Postgres" : "Fresh Postgres query"}
            </span>
          )}
        </div>

        {backlashError && (
          <div role="alert" className="mt-3 rounded-md border border-danger/30 bg-danger-bg p-3 text-sm text-danger">
            {backlashError}
          </div>
        )}

        {backlashLoading && !backlash ? (
          <div className="mt-4 grid gap-4 md:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-44 rounded-md border border-line bg-surface-subtle animate-pulse" />
            ))}
          </div>
        ) : backlash && backlash.matches.length > 0 ? (
          <div className="mt-4 grid gap-4 md:grid-cols-3">
            {backlash.matches.map((m) => (
              <article
                key={m.id}
                className="flex flex-col justify-between rounded-md border border-line bg-surface p-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-sm font-semibold text-text">
                      {m.company} ({m.year})
                    </h3>
                    <span className="font-mono text-sm font-semibold text-text tabular-nums">
                      {m.patternMatchScore.toFixed(1)}/100
                    </span>
                  </div>
                  <p className="mt-1 font-mono text-xs text-text-muted tabular-nums">
                    Metric {m.metricScore.toFixed(1)}/75 + Text {m.textScore.toFixed(1)}/25
                  </p>
                  <p className="mt-2 text-sm font-medium text-text">{m.title}</p>
                  <p className="mt-1.5 text-xs leading-relaxed text-text-muted">
                    {m.mitigationLesson}
                  </p>
                </div>
                <div className="mt-4 pt-2">
                  <a
                    href={m.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[44px] items-center gap-1.5 text-xs font-medium text-accent hover:underline"
                  >
                    <span>Read primary source</span>
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <p className="mt-4 text-sm text-text-muted">No backlash matches returned yet.</p>
        )}
      </section>

      {/* 2. 3-Model Buyer Panel (Netlify AI Gateway) */}
      <section aria-labelledby="buyer-panel-heading">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 id="buyer-panel-heading" className="text-base font-semibold text-text">
              3-model buyer stress test (Netlify AI Gateway)
            </h2>
            <p className="mt-1 text-sm text-text-muted">
              Runs Anthropic, OpenAI, and Google Gemini in parallel against your top impacted accounts and exact cap settings.
            </p>
          </div>
          <button
            type="button"
            onClick={onRunBuyerPanel}
            disabled={buyerPanelLoading}
            className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-md border border-line-strong bg-surface px-4 text-sm font-medium text-text transition-colors duration-150 hover:bg-surface-subtle disabled:opacity-50"
          >
            <RefreshCw
              className={`h-4 w-4 ${buyerPanelLoading ? "animate-spin" : ""}`}
              aria-hidden="true"
            />
            <span>
              {buyerPanelLoading
                ? "Running 3 models..."
                : isStalePanel
                ? "Stress-test updated rules"
                : "Refresh buyer panel"}
            </span>
          </button>
        </div>

        <p className="mt-3 rounded-md border border-line bg-surface-subtle px-3.5 py-2.5 text-xs text-text-muted">
          {buyerPanel?.privacyNote ??
            "When you run the buyer panel, the top impacted accounts and summary metrics from your cohort are sent to Anthropic, OpenAI, and Google through Netlify AI Gateway; the gateway itself does not store prompts or outputs."}{" "}
          <a
            href="https://docs.netlify.com/build/ai-gateway/overview/"
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-accent hover:underline"
          >
            Netlify AI Gateway docs
          </a>
        </p>

        {isStalePanel && buyerPanel && (
          <p className="mt-2 text-xs text-watch">
            Sliders changed since this panel ran. Select &quot;Stress-test updated rules&quot; to evaluate the current numbers.
          </p>
        )}

        {buyerPanelError && (
          <div role="alert" className="mt-3 rounded-md border border-danger/30 bg-danger-bg p-3 text-sm text-danger">
            {buyerPanelError}
          </div>
        )}

        {buyerPanelLoading && !buyerPanel ? (
          <div className="mt-4 grid gap-4 lg:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-64 rounded-md border border-line bg-surface-subtle animate-pulse" />
            ))}
          </div>
        ) : buyerPanel ? (
          <div className="mt-4 space-y-3">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-xs text-text-muted tabular-nums">
              <span>Mode: {buyerPanel.mode}</span>
              <span>Response: {buyerPanel.cached ? "Cached" : "Live"} ({buyerPanel.latencyMs}ms)</span>
              <span>Hash: {buyerPanel.scenarioHash.slice(0, 12)}</span>
            </div>

            <div className="grid gap-4 lg:grid-cols-3">
              {buyerPanel.personas.map((p) => (
                <article
                  key={p.persona}
                  className="flex flex-col justify-between rounded-md border border-line bg-surface p-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-semibold text-text">{p.persona}</h3>
                        <p className="font-mono text-xs text-text-muted">
                          {p.provider} / {p.model}
                        </p>
                      </div>
                      <ChurnRiskTag risk={p.churnRisk} />
                    </div>

                    <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-text-muted tabular-nums">
                      <span>status: {p.status}</span>
                      <span>|</span>
                      <span>{p.cached ? "cached" : "live"}</span>
                      <span>|</span>
                      <span>{p.latencyMs}ms</span>
                    </div>

                    <div>
                      <p className="text-xs font-medium text-text">Main objection</p>
                      <p className="mt-1 text-xs leading-relaxed text-text-muted">
                        {p.topObjection}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs font-medium text-text">Pricing loophole</p>
                      <p className="mt-1 text-xs leading-relaxed text-text-muted">
                        {p.pricingLoophole}
                      </p>
                    </div>

                    <div className="rounded border border-line bg-bg p-3">
                      <p className="text-xs font-medium text-text">{p.migrationEmailSubject}</p>
                      <p className="mt-1.5 whitespace-pre-line text-xs leading-relaxed text-text-muted">
                        {p.migrationEmailBody}
                      </p>
                    </div>
                  </div>

                  <div className="mt-4">
                    <button
                      type="button"
                      onClick={() => handleCopyEmail(p)}
                      className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-md border border-line-strong bg-surface px-3 text-xs font-medium text-text transition-colors duration-150 hover:bg-surface-subtle"
                    >
                      {copiedPersona === p.persona ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-safe" aria-hidden="true" />
                          <span>Email copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Copy migration email</span>
                        </>
                      )}
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </div>
        ) : null}
      </section>
    </div>
  )
}
