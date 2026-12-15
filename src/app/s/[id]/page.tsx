import { notFound } from "next/navigation"
import { getDatabase } from "@netlify/database"
import { ScenarioViewer } from "@/components/workspace/scenario-viewer"
import { purgeExpiredCohorts } from "@/lib/cohort-auth"
import { ensureDatabaseReady } from "@/lib/db"

export const dynamic = "force-dynamic"

export default async function ScenarioPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  if (!id || id.length > 64) {
    notFound()
  }

  let exists = true
  try {
    await ensureDatabaseReady()
    await purgeExpiredCohorts()
    const { pool } = getDatabase()
    const res = await pool.query("SELECT id FROM scenarios WHERE id = $1", [id])
    exists = res.rows.length > 0
  } catch {
    // If DB is temporarily unreachable, let ScenarioViewer render its plain error state
    exists = true
  }

  if (!exists) {
    notFound()
  }

  return (
    <div className="mx-auto max-w-[1200px] px-4 py-8 sm:px-6 sm:py-10">
      <ScenarioViewer id={id} />
    </div>
  )
}
