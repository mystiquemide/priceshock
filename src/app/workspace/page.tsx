import { Suspense } from "react"
import { PricingWorkspace } from "@/components/workspace/pricing-workspace"

export default function WorkspacePage() {
  return (
    <div className="mx-auto max-w-[1400px] px-4 py-6 sm:px-6 sm:py-8">
      <h1 className="mb-5 text-xl font-semibold tracking-tight text-text sm:text-2xl">
        Pricing migration simulator
      </h1>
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
