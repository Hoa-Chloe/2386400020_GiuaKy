import { createFileRoute } from "@tanstack/react-router"

import { ToeicFigmaApp } from "@/components/Toeic/ToeicFigmaApp"

export const Route = createFileRoute("/")({
  component: ToeicHomePage,
  head: () => ({
    meta: [
      {
        title: "TOEIC Studio — Quản lý đề thi Reading",
      },
    ],
  }),
})

function ToeicHomePage() {
  return <ToeicFigmaApp />
}
