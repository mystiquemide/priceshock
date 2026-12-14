import Link from "next/link"
import { ArrowLeft } from "lucide-react"

export default function NotFound() {
  return (
    <div className="mx-auto max-w-[1200px] px-4 py-24 sm:px-6">
      <div className="max-w-xl rounded-[24px] border border-[#292D30] bg-[#000000] p-8 ps-enter">
        <p className="font-mono text-sm text-[#00E5FF] tabular-nums">HTTP 404</p>
        <h1 className="mt-3 font-serif text-3xl font-normal tracking-[-0.01em] text-[#FFFFFF]">
          Page or scenario not found
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-[#A1A4A5]">
          This link does not match an active page or saved pricing scenario. Uploaded
          cohorts and their saved scenarios expire automatically after 24 hours.
        </p>
        <div className="mt-8">
          <Link
            href="/"
            className="ps-ghost-btn inline-flex min-h-[44px] items-center gap-2 px-5 text-sm font-medium"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Return to simulator</span>
          </Link>
        </div>
      </div>
    </div>
  )
}
