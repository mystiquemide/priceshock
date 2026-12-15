import Link from "next/link"
import { PriceShockLogo } from "@/components/brand/logo"

export function Nav() {
  return (
    <header className="sticky top-0 z-40 border-b border-[#292D30] bg-[#000000]">
      <div className="mx-auto flex min-h-[60px] max-w-[1200px] items-center justify-between gap-4 px-4 sm:px-6">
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
            className="ps-ghost-btn inline-flex min-h-[44px] items-center px-3.5 text-sm font-medium"
          >
            Simulator
          </Link>
        </nav>
      </div>
    </header>
  )
}
