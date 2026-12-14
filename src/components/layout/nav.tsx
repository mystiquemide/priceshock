import Link from "next/link"
import { PriceShockLogo } from "@/components/brand/logo"

export function Nav() {
  return (
    <header className="sticky top-0 z-40 border-b border-[#292D30] bg-[#000000]">
      <div className="mx-auto flex min-h-[64px] max-w-[1200px] items-center justify-between gap-4 px-4 sm:px-6">
        <Link
          href="/"
          className="inline-flex min-h-[44px] items-center gap-3 font-display text-xl font-semibold tracking-[-0.04em] text-[#FFFFFF]"
        >
          <PriceShockLogo className="h-7 w-7 shrink-0" />
          <span>PriceShock</span>
        </Link>

        <nav aria-label="Primary" className="flex items-center gap-2 sm:gap-3">
          <Link
            href="/workspace"
            className="inline-flex min-h-[44px] items-center rounded-[6px] px-3 text-sm font-medium text-[#A1A4A5] transition-colors duration-150 ease-out hover:text-[#FFFFFF]"
          >
            Simulator
          </Link>
          <a
            href="/api/health"
            className="inline-flex min-h-[44px] items-center rounded-[6px] border border-[#292D30] px-3 font-mono text-xs text-[#A1A4A5] transition-colors duration-150 ease-out hover:border-[#FFFFFF] hover:text-[#FFFFFF]"
          >
            GET /api/health
          </a>
        </nav>
      </div>
    </header>
  )
}
