import { createFileRoute } from "@tanstack/react-router"

import { ToeicStudio } from "@/components/Toeic/ToeicStudio"

export const Route = createFileRoute("/_layout/stats")({
  component: ExamStatsPage,
  head: () => ({
    meta: [{ title: "Thống kê - TOEIC Studio" }],
  }),
})

function ExamStatsPage() {
  return <ToeicStudio initialSection="stats" />
}
