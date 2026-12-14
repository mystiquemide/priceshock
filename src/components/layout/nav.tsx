import Link from "next/link"
import { PriceShockLogo } from "@/components/brand/logo"

export function Nav() {
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-surface">
      <div className="mx-auto flex min-h-[60px] max-w-[1400px] items-center justify-between gap-4 px-4 sm:px-6">
        <Link
          href="/"
          className="inline-flex min-h-[44px] items-center gap-2.5 text-base font-semibold tracking-tight text-text"
        >
          <PriceShockLogo className="h-6 w-6 shrink-0" />
          <span>PriceShock</span>
        </Link>

        <nav aria-label="Primary" className="flex items-center gap-2 sm:gap-4">
          <Link
            href="/workspace"
            className="inline-flex min-h-[44px] items-center px-3 text-sm font-medium text-text-muted transition-colors duration-150 hover:text-text"
          >
            Simulator
          </Link>
          <a
            href="/api/health"
            className="inline-flex min-h-[44px] items-center px-3 font-mono text-xs text-text-muted transition-colors duration-150 hover:text-text"
          >
            API Health
          </a>
        </nav>
      </div>
    </header>
  )
}
