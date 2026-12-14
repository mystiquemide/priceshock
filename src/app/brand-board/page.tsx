import {
  Fira_Code,
  IBM_Plex_Mono,
  IBM_Plex_Sans,
  JetBrains_Mono,
  Newsreader,
  Source_Sans_3,
  Work_Sans,
} from "next/font/google"
import { BrandBoardView } from "@/components/brand-board/brand-board-view"

const ibmPlexSans = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-ibm-plex-sans",
  display: "swap",
})

const ibmPlexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-ibm-plex-mono",
  display: "swap",
})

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
  variable: "--font-fira-code",
  display: "swap",
})

export default function BrandBoardPage() {
  return (
    <div
      className={`${ibmPlexSans.variable} ${ibmPlexMono.variable} ${newsreader.variable} ${sourceSans3.variable} ${jetbrainsMono.variable} ${workSans.variable} ${firaCode.variable} mx-auto max-w-[1200px] bg-[#000000] px-4 py-10 sm:px-6`}
    >
      <div className="mb-10 max-w-3xl">
        <h1 className="font-display text-3xl font-semibold tracking-[-0.04em] text-[#FFFFFF] sm:text-4xl">
          PriceShock Brand Board
        </h1>
        <p className="mt-2 text-sm text-[#A1A4A5]">
          Four Unvibe brand directions compared side by side. Direction D (Black Velvet with
          Neon) is the active system applied across the app.
        </p>
      </div>

      <BrandBoardView />
    </div>
  )
}
