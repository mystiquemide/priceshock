import { ScenarioViewer } from "@/components/workspace/scenario-viewer"

export default async function ScenarioPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  return (
    <div className="mx-auto max-w-[1200px] px-4 py-8 sm:px-6 sm:py-10">
      <ScenarioViewer id={id} />
    </div>
  )
}
