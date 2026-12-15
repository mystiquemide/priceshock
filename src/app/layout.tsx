import type { Metadata } from "next"
import {
  Azeret_Mono,
  Barlow,
  Barlow_Semi_Condensed,
  Spectral,
} from "next/font/google"
import "./globals.css"
import { Nav } from "@/components/layout/nav"
import { Footer } from "@/components/layout/footer"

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
  variable: "--font-azeret-mono",
  display: "swap",
})

export const metadata: Metadata = {
  metadataBase: new URL("https://priceshock.netlify.app"),
  title: "PriceShock - SaaS Pricing Migration and Bill-Shock Simulator",
  description:
    "Replay flat-seat to hybrid pricing migrations in Postgres SQL. Measure grandfathering cap costs, steady-state MRR, and account-level bill shock before launch.",
  openGraph: {
    title: "PriceShock - SaaS Pricing Migration and Bill-Shock Simulator",
    description:
      "Price the migration before renewal emails trigger churn. Deterministic Postgres SQL simulator and 3-model buyer panel.",
    url: "https://priceshock.netlify.app",
    siteName: "PriceShock",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "PriceShock - SaaS Pricing Migration and Bill-Shock Simulator",
    description:
      "Price the migration before renewal emails trigger churn. Replay hybrid pricing migrations in Postgres SQL.",
  },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${spectral.variable} ${barlowSemiCondensed.variable} ${barlow.variable} ${azeretMono.variable} h-full bg-[#000000] antialiased`}
    >
      <body className="min-h-full bg-[#000000] text-[#F0F0F0] flex flex-col pb-20">
        <Nav />
        <main className="flex-1 bg-[#000000]">{children}</main>
        <Footer />
      </body>
    </html>
  )
}
