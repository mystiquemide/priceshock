import type { Metadata } from "next"
import { IBM_Plex_Sans, IBM_Plex_Mono } from "next/font/google"
import "./globals.css"
import { Nav } from "@/components/layout/nav"
import { Footer } from "@/components/layout/footer"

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

export const metadata: Metadata = {
  metadataBase: new URL("https://priceshock.netlify.app"),
  title: "PriceShock - SaaS Pricing Migration and Bill-Shock Simulator",
  description:
    "Replay flat-seat to hybrid pricing migrations in Postgres SQL. Measure grandfathering cap costs, steady-state MRR, and account-level bill shock before launch.",
  openGraph: {
    title: "PriceShock - SaaS Pricing Migration and Bill-Shock Simulator",
    description:
      "See the bill shock and what capping it costs before you ship the price. Powered by Netlify Database and Netlify AI Gateway.",
    url: "https://priceshock.netlify.app",
    siteName: "PriceShock",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "PriceShock - SaaS Pricing Migration and Bill-Shock Simulator",
    description:
      "Replay flat-seat to hybrid pricing migrations in Postgres SQL before customers see a new invoice.",
  },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${ibmPlexSans.variable} ${ibmPlexMono.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-bg text-text flex flex-col">
        <Nav />
        <main className="flex-1">{children}</main>
        <Footer />
      </body>
    </html>
  )
}
