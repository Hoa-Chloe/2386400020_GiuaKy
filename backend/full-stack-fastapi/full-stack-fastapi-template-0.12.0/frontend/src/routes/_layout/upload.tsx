import { createFileRoute } from "@tanstack/react-router"

import { ToeicStudio } from "@/components/Toeic/ToeicStudio"

export const Route = createFileRoute("/_layout/upload")({
  component: UploadExamPage,
  head: () => ({
    meta: [{ title: "Upload đề - TOEIC Studio" }],
  }),
})

function UploadExamPage() {
  return <ToeicStudio initialSection="upload" />
}
