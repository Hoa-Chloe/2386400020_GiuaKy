import { createFileRoute } from "@tanstack/react-router"

import { ToeicStudio } from "@/components/Toeic/ToeicStudio"

export const Route = createFileRoute("/_layout/exams")({
  component: ExamsPage,
  head: () => ({
    meta: [{ title: "Đề thi TOEIC - TOEIC Studio" }],
  }),
})

function ExamsPage() {
  return <ToeicStudio initialSection="list" />
}
