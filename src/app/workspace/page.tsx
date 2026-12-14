import { Suspense } from "react"
import { PricingWorkspace } from "@/components/workspace/pricing-workspace"

export default function WorkspacePage() {
  return (
    <div className="mx-auto max-w-[1200px] px-4 py-8 sm:px-6 sm:py-10 ps-enter">
      <div className="mb-8 max-w-3xl">
        <h1 className="font-serif text-3xl font-normal leading-tight tracking-[-0.01em] text-[#FFFFFF] sm:text-4xl">
          Price the migration before renewal emails trigger churn.
        </h1>
      </div>
      <Suspense
        fallback={
          <div className="h-96 rounded-[24px] border border-[#292D30] bg-[#000000] animate-pulse" />
        }
      >
        <PricingWorkspace />
      </Suspense>
    </div>
  )
}
