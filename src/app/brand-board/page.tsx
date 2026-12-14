import {
  Azeret_Mono,
  Barlow,
  Barlow_Semi_Condensed,
  Fira_Code,
  JetBrains_Mono,
  Newsreader,
  Source_Sans_3,
  Spectral,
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

const spectral = Spectral({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-spectral",
  display: "swap",
})

const barlowSemiCondensed = Barlow_Semi_Condensed({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-barlow-semi-condensed",
  display: "swap",
})

const barlow = Barlow({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-barlow",
  display: "swap",
})

const azeretMono = Azeret_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-azeret-mono",
  display: "swap",
})

export default function BrandBoardPage() {
  return (
    <div
      className={`${newsreader.variable} ${sourceSans3.variable} ${jetbrainsMono.variable} ${workSans.variable} ${firaCode.variable} ${spectral.variable} ${barlowSemiCondensed.variable} ${barlow.variable} ${azeretMono.variable} mx-auto max-w-[1200px] px-4 py-8 sm:px-6`}
    >
      <div className="mb-8 max-w-3xl">
        <h1 className="text-2xl font-semibold tracking-tight text-text sm:text-3xl">
          PriceShock Brand Board
        </h1>
        <p className="mt-2 text-sm text-text-muted">
          Four distinct Unvibe brand directions with self-hosted fonts, WCAG AA calculated
          contrast ratios, accessible state indicators, and an interactive workspace preview.
          Pick A, B, C, or D before we deploy screens to production.
        </p>
      </div>

      <BrandBoardView />
    </div>
  )
}
