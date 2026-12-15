import Link from "next/link"
import { ArrowRight, ExternalLink } from "lucide-react"
import { VERIFIED_BACKLASH_CASES } from "@/lib/seed-data"

const PROBLEM_ACCOUNTS = [
  {
    id: "acct_39",
    name: "Apex AI Holdings",
    segment: "Enterprise",
    oldBill: "$1,499.00",
    newBill: "$3,021.50",
    delta: "+101.6%",
    status: "Bill shock",
    color: "#F87171",
    highlightDelta: true,
  },
  {
    id: "acct_15",
    name: "Driftwood AI",
    segment: "Starter",
    oldBill: "$149.00",
    newBill: "$288.00",
    delta: "+93.3%",
    status: "Bill shock",
    color: "#F87171",
    highlightDelta: true,
  },
  {
    id: "acct_22",
    name: "Beacon Health",
    segment: "Growth",
    oldBill: "$499.00",
    newBill: "$396.50",
    delta: "-20.5%",
    status: "Safe",
    color: "#34D399",
    highlightDelta: false,
  },
]

const WORKFLOW_ROWS = [
  {
    step: "Load cohort",
    detail:
      "Start on the pre-seeded 50-account synthetic B2B AI SaaS cohort or upload 1 to 500 of your own accounts as a private CSV. Uploaded cohorts and their scenarios are purged on the next request after 24 hours.",
    endpoint: "POST /api/cohorts",
  },
  {
    step: "Simulate in Postgres SQL",
    detail:
      "Drag base platform fee, included credits, overage rate, and grandfathering cap sliders. A deterministic Postgres CTE computes steady-state MRR, window cap cost, gross margin, and break-even churn.",
    endpoint: "POST /api/simulate",
  },
  {
    step: "Save and verify replay",
    detail:
      "Each time you open a saved link, PriceShock recalculates the numbers and checks them against the saved version.",
    endpoint: "POST /api/scenarios",
  },
  {
    step: "Match backlash and stress-test",
    detail:
      "Score your shock profile against 6 documented SaaS pricing backlashes in Postgres (metric distance + full-text rank), then optionally run Anthropic, OpenAI, and Google Gemini in parallel.",
    endpoint: "POST /api/buyer-panel",
  },
]

export default function LandingPage() {
  return (
    <div className="mx-auto max-w-[1200px] px-4 py-6 sm:px-6 sm:py-16 space-y-16 sm:space-y-24 ps-enter">
      {/* 1. Asymmetric Opening Statement + Live Sample Proof Panel */}
      <section aria-labelledby="hero-heading" className="grid gap-8 sm:gap-10 lg:grid-cols-[1.05fr_1fr] lg:items-start">
        <div className="min-w-0 space-y-4 sm:space-y-6">
          <h1
            id="hero-heading"
            className="font-serif text-[28px] font-normal leading-[1.15] tracking-[-0.01em] text-[#FFFFFF] sm:text-5xl sm:leading-[1.1]"
          >
            Price the migration before renewal emails trigger churn.
          </h1>

          <p className="max-w-xl text-sm leading-relaxed text-[#F0F0F0] sm:text-base">
            Replay seat-to-hybrid pricing migrations in Postgres over a 50-account sample cohort
            or your own CSV. Measure grandfathering cap cost and bill shock before launch.
          </p>

          <div className="pt-1">
            <Link
              href="/workspace"
              className="ps-ghost-btn inline-flex min-h-[44px] items-center gap-2 px-5 text-sm font-medium"
            >
              <span>Open simulator</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>

        {/* Real-Data Proof Panel (Synthetic 50-Account Cohort) */}
        <div className="min-w-0 rounded-[24px] border border-[#292D30] bg-[#000000] p-6 sm:p-7 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#292D30] pb-4">
            <span className="font-mono text-xs text-[#A1A4A5]">
              cohort: <span className="text-[#F0F0F0]">synthetic_50</span> (demo data)
            </span>
            <span className="font-mono text-xs text-[#A1A4A5]">
              $99 base + 25k credits + $3.50/1k
            </span>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="min-w-0 rounded-[16px] border border-[#292D30] bg-[#000000] p-5 space-y-3">
              <div className="space-y-1.5">
                <p className="font-mono text-[13px] text-[#A1A4A5]">Uncapped hybrid</p>
                <span className="inline-flex items-center gap-1.5 font-mono text-xs text-[#F87171]">
                  <span className="h-2 w-2 shrink-0 rounded-full bg-[#F87171]" aria-hidden="true" />
                  <span>Bill shock</span>
                </span>
              </div>
              <div>
                <p className="text-[13px] text-[#A1A4A5]">Steady-state MRR</p>
                <p className="mt-1 font-mono text-xl font-medium text-[#FFFFFF] tabular-nums">
                  $37,349.50
                </p>
              </div>
              <div className="space-y-1 font-mono text-[13px] tabular-nums">
                <p className="text-[#F87171]">9 accounts &gt;+35% increase</p>
                <p className="text-[#A1A4A5]">Cap cost: $0.00/mo</p>
              </div>
            </div>

            <div className="min-w-0 rounded-[16px] border border-[#292D30] bg-[#000000] p-5 space-y-3">
              <div className="space-y-1.5">
                <p className="font-mono text-[13px] text-[#A1A4A5]">Cap +20%, 6 months</p>
                <span className="inline-flex items-center gap-1.5 font-mono text-xs text-[#34D399]">
                  <span className="h-2 w-2 shrink-0 rounded-full bg-[#34D399]" aria-hidden="true" />
                  <span>Safe</span>
                </span>
              </div>
              <div>
                <p className="text-[13px] text-[#A1A4A5]">Grandfathering cap cost</p>
                <p className="mt-1 font-mono text-xl font-medium text-[#00E5FF] tabular-nums">
                  $4,566.60/mo
                </p>
              </div>
              <div className="space-y-1 font-mono text-[13px] tabular-nums">
                <p className="text-[#F0F0F0]">$27,399.60 over 6 months</p>
                <p className="text-[#34D399]">0 accounts in bill shock</p>
              </div>
            </div>
          </div>

          <p className="font-mono text-[13px] text-[#A1A4A5] tabular-nums">
            During-window MRR: <span className="text-[#F0F0F0]">$32,782.90</span> / Post-window
            steady state: <span className="text-[#FFFFFF]">$37,349.50</span>
          </p>
        </div>
      </section>

      {/* 2. The Problem */}
      <section aria-labelledby="problem-heading" className="grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:items-start">
        <div className="space-y-4">
          <h2
            id="problem-heading"
            className="font-display text-3xl font-semibold tracking-[-0.04em] text-[#FFFFFF] sm:text-4xl"
          >
            Why seat-to-hybrid launches trigger customer revolt
          </h2>
          <p className="text-sm leading-relaxed text-[#F0F0F0]">
            Variable LLM and compute usage compresses flat-seat margins, pushing SaaS teams
            toward hybrid credit pricing. Billing platforms only meter after you commit, and
            spreadsheets break once you layer included allowances, overage tiers, and temporary
            grandfathering ceilings.
          </p>
          <p className="text-sm leading-relaxed text-[#A1A4A5]">
            A pricing change that looks balanced in aggregate often drops bills for quiet accounts
            while doubling invoices for your loudest power users.
          </p>
        </div>

        <div className="min-w-0 rounded-[24px] border border-[#292D30] bg-[#000000] p-6 sm:p-8">
          <div className="flex flex-wrap items-baseline justify-between gap-2 pb-4 border-b border-[#292D30]">
            <h3 className="font-display text-xl font-semibold tracking-[-0.04em] text-[#FFFFFF]">
              One rule change, opposite outcomes
            </h3>
            <span className="font-mono text-xs text-[#A1A4A5]">synthetic_50 sample</span>
          </div>

          {/* Desktop / Tablet Table */}
          <div className="mt-4 hidden sm:block overflow-x-auto">
            <table className="w-full border-collapse text-left text-[13px]">
              <thead>
                <tr className="border-b border-[#292D30] text-[#A1A4A5]">
                  <th className="py-2.5 pr-3 font-medium">Account</th>
                  <th className="py-2.5 pr-3 text-right font-medium">Current</th>
                  <th className="py-2.5 pr-3 text-right font-medium">New bill</th>
                  <th className="py-2.5 pr-3 text-right font-medium">Delta</th>
                  <th className="py-2.5 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#292D30]">
                {PROBLEM_ACCOUNTS.map((acc) => (
                  <tr key={acc.id}>
                    <td className="py-3.5 pr-3">
                      <p className="text-sm font-medium text-[#FFFFFF]">{acc.name}</p>
                      <p className="font-mono text-xs text-[#A1A4A5]">
                        {acc.id} / {acc.segment}
                      </p>
                    </td>
                    <td className="py-3.5 pr-3 text-right font-mono text-[#F0F0F0] tabular-nums">
                      {acc.oldBill}
                    </td>
                    <td className="py-3.5 pr-3 text-right font-mono font-medium text-[#FFFFFF] tabular-nums">
                      {acc.newBill}
                    </td>
                    <td
                      className={`py-3.5 pr-3 text-right font-mono font-medium tabular-nums ${
                        acc.highlightDelta ? "text-[#00E5FF]" : "text-[#34D399]"
                      }`}
                    >
                      {acc.delta}
                    </td>
                    <td className="py-3.5">
                      <span className="inline-flex items-center gap-2 rounded-[6px] border border-[#292D30] px-2.5 py-1">
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: acc.color }}
                          aria-hidden="true"
                        />
                        <span className="font-mono text-xs" style={{ color: acc.color }}>
                          {acc.status}
                        </span>
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile Stacked Cards (zero horizontal overflow at 390px) */}
          <div className="mt-4 space-y-3 sm:hidden">
            {PROBLEM_ACCOUNTS.map((acc) => (
              <div
                key={acc.id}
                className="rounded-[16px] border border-[#292D30] bg-[#000000] p-4 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#FFFFFF]">{acc.name}</p>
                    <p className="font-mono text-xs text-[#A1A4A5]">
                      {acc.id} / {acc.segment}
                    </p>
                  </div>
                  <span className="inline-flex shrink-0 items-center gap-1.5 rounded-[6px] border border-[#292D30] px-2.5 py-1">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: acc.color }}
                      aria-hidden="true"
                    />
                    <span className="font-mono text-xs" style={{ color: acc.color }}>
                      {acc.status}
                    </span>
                  </span>
                </div>
                <div className="flex items-center justify-between font-mono text-[13px] tabular-nums">
                  <span className="text-[#A1A4A5]">
                    {acc.oldBill} -&gt;{" "}
                    <strong className="font-medium text-[#FFFFFF]">{acc.newBill}</strong>
                  </span>
                  <span
                    className={`font-medium ${
                      acc.highlightDelta ? "text-[#00E5FF]" : "text-[#34D399]"
                    }`}
                  >
                    {acc.delta}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 3. How It Works (Compact Hairline Ledger) */}
      <section aria-labelledby="how-heading" className="space-y-6">
        <div className="max-w-2xl">
          <h2
            id="how-heading"
            className="font-display text-3xl font-semibold tracking-[-0.04em] text-[#FFFFFF] sm:text-4xl"
          >
            How PriceShock works
          </h2>
          <p className="mt-2 text-sm text-[#A1A4A5]">
            Every calculation runs in Postgres SQL. No login wall, no billing-stack migration.
          </p>
        </div>

        <div className="rounded-[24px] border border-[#292D30] bg-[#000000] overflow-hidden">
          <div className="divide-y divide-[#292D30]">
            {WORKFLOW_ROWS.map((row) => (
              <div
                key={row.step}
                className="grid gap-3 p-6 sm:p-8 lg:grid-cols-[220px_minmax(0,1fr)] lg:items-baseline"
              >
                <h3 className="font-display text-xl font-semibold tracking-[-0.04em] text-[#FFFFFF]">
                  {row.step}
                </h3>
                <div>
                  <p className="text-sm leading-relaxed text-[#F0F0F0]">{row.detail}</p>
                  <p className="mt-1.5 font-mono text-xs text-[#A1A4A5]">{row.endpoint}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 4. Proof From Real Pricing Backlash Cases */}
      <section aria-labelledby="backlash-proof-heading" className="space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl">
            <h2
              id="backlash-proof-heading"
              className="font-display text-3xl font-semibold tracking-[-0.04em] text-[#FFFFFF] sm:text-4xl"
            >
              Documented pricing backlashes seeded in Postgres
            </h2>
            <p className="mt-2 text-sm text-[#A1A4A5]">
              Every scenario you test is scored against these 6 real, documented cases using SQL
              metric distance plus Postgres full-text search rank.
            </p>
          </div>
          <span className="font-mono text-xs text-[#A1A4A5]">
            6 verified cases / POST /api/backlash-match
          </span>
        </div>

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {VERIFIED_BACKLASH_CASES.map((item) => (
            <article
              key={item.id}
              className="flex flex-col justify-between rounded-[16px] border border-[#292D30] bg-[#000000] p-6"
            >
              <div>
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="text-base font-semibold text-[#FFFFFF]">{item.company}</h3>
                  <span className="font-mono text-xs text-[#A1A4A5] tabular-nums">
                    {item.year}
                  </span>
                </div>
                <p className="mt-2 text-sm font-medium text-[#F0F0F0]">{item.title}</p>
                <p className="mt-2 text-xs leading-relaxed text-[#A1A4A5]">
                  {item.mitigation_lesson}
                </p>
              </div>
              <div className="mt-5 pt-2">
                <a
                  href={item.source_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[44px] items-center gap-1.5 font-mono text-xs text-[#F0F0F0] underline underline-offset-4 transition-colors duration-150 ease-out hover:text-[#FFFFFF]"
                >
                  <span>Read primary source</span>
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* 5. Architecture Honesty Strip (SQL vs AI) */}
      <section aria-labelledby="architecture-heading" className="space-y-6">
        <h2
          id="architecture-heading"
          className="font-display text-3xl font-semibold tracking-[-0.04em] text-[#FFFFFF] sm:text-4xl"
        >
          Where Postgres SQL ends and AI begins
        </h2>

        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-[16px] border border-[#292D30] bg-[#000000] p-8 space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="font-display text-2xl font-semibold tracking-[-0.04em] text-[#FFFFFF]">
                100% deterministic pricing math
              </h3>
              <span className="font-mono text-xs text-[#00E5FF]">Netlify Database</span>
            </div>
            <p className="text-sm leading-relaxed text-[#F0F0F0]">
              All account bills, steady-state vs. window grandfathering costs, gross margin,
              break-even churn, scenario replay hashes, and backlash pattern scores are computed
              directly in Postgres SQL. No language model touches arithmetic.
            </p>
          </div>

          <div className="rounded-[16px] border border-[#292D30] bg-[#000000] p-8 space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="font-display text-2xl font-semibold tracking-[-0.04em] text-[#FFFFFF]">
                3-model adversarial buyer panel
              </h3>
              <span className="font-mono text-xs text-[#A1A4A5]">Netlify AI Gateway</span>
            </div>
            <p className="text-sm leading-relaxed text-[#F0F0F0]">
              On demand, PriceShock calls Anthropic, OpenAI, and Google Gemini in parallel to
              surface buyer objections, pricing loopholes, and short migration emails grounded in
              your exact SQL figures. When run, top impacted accounts and summary metrics are sent
              to those providers; Netlify AI Gateway does not store prompts or outputs.
            </p>
            <div>
              <a
                href="https://docs.netlify.com/build/ai-gateway/overview/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center gap-1.5 font-mono text-xs text-[#FFFFFF] underline underline-offset-4 transition-colors duration-150 ease-out hover:text-[#00E5FF]"
              >
                <span>Netlify AI Gateway docs</span>
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* 6. Final CTA Band */}
      <section
        aria-labelledby="final-cta-heading"
        className="rounded-[24px] border border-[#292D30] bg-[#000000] p-8 sm:p-10"
      >
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl">
            <h2
              id="final-cta-heading"
              className="font-serif text-2xl font-normal tracking-[-0.01em] text-[#FFFFFF] sm:text-3xl"
            >
              Test a pricing change on 50 accounts in under 10 seconds, no login required.
            </h2>
            <p className="mt-2 text-sm text-[#A1A4A5]">
              The 50-account sample cohort is ready in the simulator.
            </p>
          </div>
          <Link
            href="/workspace"
            className="ps-ghost-btn inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 px-6 text-sm font-medium"
          >
            <span>Open simulator</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </section>
    </div>
  )
}
