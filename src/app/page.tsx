import { Suspense } from "react"
import { PricingWorkspace } from "@/components/workspace/pricing-workspace"

export default function HomePage() {
  return (
    <div className="mx-auto max-w-[1400px] px-4 py-6 sm:px-6 sm:py-8">
      <div className="mb-6 max-w-3xl">
        <h1 className="text-2xl font-semibold tracking-tight text-text sm:text-3xl">
          See the bill shock and what capping it costs before you ship the price.
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-text-muted sm:text-base">
          Replay a 50-account synthetic B2B AI SaaS cohort or upload your own CSV in
          Netlify Database Postgres. Adjust hybrid rules below to measure steady-state
          MRR, grandfathering window cost, and account-level risk live.
        </p>
      </div>

      <Suspense
        fallback={
          <div className="h-96 rounded-lg border border-line bg-surface animate-pulse" />
        }
      >
        <PricingWorkspace />
      </Suspense>
    </div>
  )
}
