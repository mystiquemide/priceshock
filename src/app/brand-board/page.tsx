import {
  Fira_Code,
  JetBrains_Mono,
  Newsreader,
  Source_Sans_3,
  Work_Sans,
} from "next/font/google"
import { BrandBoardView } from "@/components/brand-board/brand-board-view"

const newsreader = Newsreader({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-newsreader",
  display: "swap",
})

const sourceSans3 = Source_Sans_3({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-source-sans-3",
  display: "swap",
})

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-jetbrains-mono",
  display: "swap",
})

const workSans = Work_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-work-sans",
  display: "swap",
})

const firaCode = Fira_Code({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-fira-code",
  display: "swap",
})

export default function BrandBoardPage() {
  return (
    <div
      className={`${newsreader.variable} ${sourceSans3.variable} ${jetbrainsMono.variable} ${workSans.variable} ${firaCode.variable} mx-auto max-w-[1280px] px-4 py-8 sm:px-6`}
    >
      <div className="mb-8 max-w-3xl">
        <h1 className="text-2xl font-semibold tracking-tight text-text sm:text-3xl">
          PriceShock Brand Board
        </h1>
        <p className="mt-2 text-sm text-text-muted">
          Three distinct Unvibe brand directions with self-hosted fonts, WCAG AA calculated
          cool-palette contrast ratios, accessible state badges, and an interactive workspace
          preview. Pick A, B, or C before we deploy screens to production.
        </p>
      </div>

      <BrandBoardView />
    </div>
  )
}
