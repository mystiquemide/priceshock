import Link from "next/link"
import { ArrowLeft } from "lucide-react"

export default function NotFound() {
  return (
    <div className="mx-auto max-w-[1200px] px-4 py-24 sm:px-6">
      <div className="max-w-xl rounded-[24px] border border-[#292D30] bg-[#000000] p-8 ps-enter">
        <p className="font-mono text-sm text-[#00E5FF] tabular-nums">HTTP 404</p>
        <h1 className="mt-3 font-serif text-3xl font-normal tracking-[-0.01em] text-[#FFFFFF]">
          This page isn&apos;t available.
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-[#A1A4A5]">
          The page doesn&apos;t exist, or the saved scenario is gone. Uploaded cohorts and their
          scenarios are purged on the next request after 24 hours.
        </p>
        <div className="mt-8">
          <Link
            href="/workspace"
            className="ps-ghost-btn inline-flex min-h-[44px] items-center gap-2 px-5 text-sm font-medium"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to simulator</span>
          </Link>
        </div>
      </div>
    </div>
  )
}
