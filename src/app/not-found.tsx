import Link from "next/link"
import { ArrowLeft } from "lucide-react"

export default function NotFound() {
  return (
    <div className="mx-auto max-w-xl px-4 py-24">
      <p className="font-mono text-sm text-text-muted tabular-nums">404</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-text">
        Page or scenario not found
      </h1>
      <p className="mt-3 text-base text-text-muted">
        This link does not match an active page or saved pricing scenario. Uploaded
        cohorts and their saved scenarios expire automatically after 24 hours.
      </p>
      <div className="mt-8">
        <Link
          href="/"
          className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-accent px-5 py-2.5 text-sm font-medium text-white transition-colors duration-150 hover:bg-accent-hover"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Return to PriceShock simulator
        </Link>
      </div>
    </div>
  )
}
