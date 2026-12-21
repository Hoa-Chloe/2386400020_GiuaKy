import {
  AlertTriangle,
  ArrowLeft,
  BarChart3,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  CloudUpload,
  Eye,
  FileText,
  Info,
  Lightbulb,
  Pencil,
  Search,
  Send,
  Trash2,
  Upload,
  Users,
  X,
} from "lucide-react"
import {
  type FormEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react"

import { Button } from "@/components/ui/button"
import {
  deleteExamApi,
  type ExamDetailDto,
  type ExamStatsDto,
  type ExamSummaryDto,
  fetchExamDetail,
  fetchExamStats,
  fetchExams,
  importExamFile,
  type Part,
  type PassageGroupDto,
  publishExamApi,
  type QuestionDetailDto,
  resolveStaticUrl,
  updateExamApi,
  updateQuestionApi,
} from "@/services/toeicApi"

export type ToeicSection = "list" | "upload" | "stats"
type ViewMode = "list" | "upload" | "preview" | "edit" | "stats"
type UploadState =
  | { ok: true; exam: ExamDetailDto }
  | { ok: false; errors: string[] }

interface EditDraft {
  id: number
  part: Part
  n: number
  text: string
  options: { id?: number; content: string }[]
  correct: number
  hint: string
  shuffleQuestion: boolean
  shuffleOptions: boolean
}

const PARTS: Part[] = [5, 6, 7]
const LETTERS = ["A", "B", "C", "D"]

const dateLabel = (s: string) =>
  new Intl.DateTimeFormat("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(new Date(s))

function toDraft(q: QuestionDetailDto): EditDraft {
  const sorted = [...q.options].sort((a, b) => a.order_index - b.order_index)
  const correctIdx = Math.max(
    0,
    sorted.findIndex((o) => o.is_correct),
  )
  return {
    id: q.id,
    part: q.part_number,
    n: q.question_number,
    text: q.question_text,
    options: sorted.map((o) => ({ id: o.id, content: o.content })),
    correct: correctIdx,
    hint: q.hint ?? "",
    shuffleQuestion: q.shuffle_question,
    shuffleOptions: q.shuffle_answers,
  }
}

function StatusBadge({ published }: { published: boolean }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${
        published
          ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
          : "bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300"
      }`}
    >
      <span
        className={`size-1.5 rounded-full ${
          published ? "bg-emerald-600" : "bg-amber-600"
        }`}
      />
      {published ? "Đã xuất bản" : "Nháp"}
    </span>
  )
}

export function ToeicStudio({
  initialSection = "list",
}: {
  initialSection?: ToeicSection
}) {
  const [exams, setExams] = useState<ExamSummaryDto[]>([])
  const [loadingList, setLoadingList] = useState(true)
  const [listError, setListError] = useState("")

  const [view, setView] = useState<ViewMode>(initialSection)
  const [examDetail, setExamDetail] = useState<ExamDetailDto | null>(null)
  const [loadingDetail, setLoadingDetail] = useState(false)

  const [part, setPart] = useState<Part>(5)
  const [activeGroupId, setActiveGroupId] = useState<number | null>(null)
  const [zoomImage, setZoomImage] = useState<string | null>(null)

  const [query, setQuery] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")
  const [page, setPage] = useState(1)

  const [confirmModal, setConfirmModal] = useState<{
    type: "publish" | "delete"
    exam: ExamSummaryDto
  } | null>(null)
  const [notice, setNotice] = useState("")
  const [edit, setEdit] = useState<EditDraft | null>(null)
  const [savingEdit, setSavingEdit] = useState(false)

  const [file, setFile] = useState<File | null>(null)
  const [uploadResult, setUploadResult] = useState<UploadState | null>(null)
  const [busyUpload, setBusyUpload] = useState(false)
  const [drag, setDrag] = useState(false)

  const [statsExamId, setStatsExamId] = useState<number | null>(null)
  const [statsData, setStatsData] = useState<ExamStatsDto | null>(null)
  const [loadingStats, setLoadingStats] = useState(false)

  const picker = useRef<HTMLInputElement>(null)

  useEffect(() => {
    setView(initialSection)
  }, [initialSection])

  const loadExams = useCallback(async () => {
    setLoadingList(true)
    setListError("")
    try {
      const data = await fetchExams()
      setExams(data)
      if (data.length > 0) {
        setStatsExamId((prev) => prev ?? data[0].id)
      }
    } catch (err) {
      setListError(
        err instanceof Error
          ? err.message
          : "Không thể kết nối tới máy chủ backend.",
      )
    } finally {
      setLoadingList(false)
    }
  }, [])

  useEffect(() => {
    void loadExams()
  }, [loadExams])

  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(() => setNotice(""), 4500)
    return () => window.clearTimeout(timer)
  }, [notice])

  useEffect(() => {
    if (view !== "stats" || !statsExamId) return
    let alive = true
    setLoadingStats(true)
    fetchExamStats(statsExamId)
      .then((data) => {
        if (alive) setStatsData(data)
      })
      .catch(() => {
        if (alive) setStatsData(null)
      })
      .finally(() => {
        if (alive) setLoadingStats(false)
      })
    return () => {
      alive = false
    }
  }, [view, statsExamId])

  const publishedCount = exams.filter((e) => e.is_published).length
  const filtered = useMemo(
    () =>
      exams.filter(
        (e) =>
          e.title
            .toLocaleLowerCase("vi")
            .includes(query.trim().toLocaleLowerCase("vi")) &&
          (statusFilter === "all" ||
            e.is_published === (statusFilter === "published")),
      ),
    [exams, query, statusFilter],
  )
  const totalPages = Math.max(1, Math.ceil(filtered.length / 5))
  const currentPage = Math.min(page, totalPages)
  const shown = filtered.slice((currentPage - 1) * 5, currentPage * 5)

  const partGroups = useMemo<PassageGroupDto[]>(
    () =>
      examDetail
        ? examDetail.passage_groups.filter((g) => g.part_number === part)
        : [],
    [examDetail, part],
  )

  const visibleQuestions = useMemo(() => {
    if (!examDetail) return []
    const inPart = examDetail.questions.filter((q) => q.part_number === part)
    if (part === 5 || !activeGroupId) return inPart
    return inPart.filter((q) => q.passage_group_id === activeGroupId)
  }, [examDetail, part, activeGroupId])

  const currentPassage = useMemo(
    () => partGroups.find((g) => g.id === activeGroupId) ?? partGroups[0] ?? null,
    [partGroups, activeGroupId],
  )

  useEffect(() => {
    if (part === 5) {
      setActiveGroupId(null)
    } else if (partGroups.length > 0) {
      setActiveGroupId((prev) =>
        prev && partGroups.some((g) => g.id === prev) ? prev : partGroups[0].id,
      )
    } else {
      setActiveGroupId(null)
    }
  }, [part, partGroups])

  async function openExam(examId: number, screen: "preview" | "edit") {
    setLoadingDetail(true)
    setView(screen)
    try {
      const detail = await fetchExamDetail(examId)
      setExamDetail(detail)
      const firstPart = detail.questions[0]?.part_number ?? 5
      setPart(firstPart)
      if (screen === "edit" && detail.questions[0]) {
        setEdit(toDraft(detail.questions[0]))
      }
    } catch (err) {
      setNotice(
        err instanceof Error ? err.message : "Không tải được chi tiết đề thi.",
      )
      setView("list")
    } finally {
      setLoadingDetail(false)
    }
  }

  function selectFile(next: File | null) {
    if (!busyUpload) {
      setFile(next)
      setUploadResult(null)
    }
  }

  async function handleUpload() {
    if (!file || busyUpload) return
    setBusyUpload(true)
    setUploadResult(null)
    try {
      const outcome = await importExamFile(file)
      setUploadResult(outcome)
      if (outcome.ok) {
        await loadExams()
        setPage(1)
        setStatusFilter("all")
        setQuery("")
      }
    } catch (err) {
      setUploadResult({
        ok: false,
        errors: [
          err instanceof Error
            ? err.message
            : "Lỗi kết nối máy chủ khi tải đề lên.",
        ],
      })
    } finally {
      setBusyUpload(false)
    }
  }

  async function handleSaveQuestion(event: FormEvent) {
    event.preventDefault()
    if (!edit || !examDetail || savingEdit) return
    if (![edit.text, ...edit.options.map((o) => o.content)].every((x) => x.trim()))
      return
    setSavingEdit(true)
    try {
      const updated = await updateQuestionApi(edit.id, {
        question_text: edit.text.trim(),
        hint: edit.hint.trim(),
        shuffle_question: edit.shuffleQuestion,
        shuffle_answers: edit.shuffleOptions,
        options: edit.options.map((o, idx) => ({
          id: o.id,
          content: o.content.trim(),
          is_correct: idx === edit.correct,
        })),
      })
      setExamDetail((prev) =>
        prev
          ? {
              ...prev,
              questions: prev.questions.map((q) =>
                q.id === updated.id ? updated : q,
              ),
            }
          : prev,
      )
      await loadExams()
      setPart(updated.part_number)
      setView("preview")
      setNotice("Đã lưu thay đổi câu hỏi thành công.")
    } catch (err) {
      setNotice(
        err instanceof Error ? err.message : "Không thể lưu thay đổi câu hỏi.",
      )
    } finally {
      setSavingEdit(false)
    }
  }

  async function handleConfirmPublish() {
    if (!confirmModal || confirmModal.type !== "publish") return
    try {
      const updated = await publishExamApi(confirmModal.exam.id)
      setExams((items) =>
        items.map((e) => (e.id === updated.id ? updated : e)),
      )
      if (examDetail && examDetail.id === updated.id) {
        setExamDetail({
          ...examDetail,
          is_published: true,
          updated_at: updated.updated_at,
        })
      }
      setConfirmModal(null)
      setNotice(
        `Đã xuất bản đề "${updated.title}". Sinh viên có thể làm bài ngay trên ứng dụng di động.`,
      )
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Xuất bản thất bại.")
    }
  }

  async function handleToggleUnpublish(examItem: ExamDetailDto) {
    try {
      const updated = await updateExamApi(examItem.id, { is_published: false })
      setExams((items) =>
        items.map((e) => (e.id === updated.id ? updated : e)),
      )
      setExamDetail({
        ...examItem,
        is_published: false,
        updated_at: updated.updated_at,
      })
      setNotice("Đã chuyển đề thi về trạng thái Nháp.")
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Không thể đổi trạng thái.")
    }
  }

  async function handleConfirmDelete() {
    if (!confirmModal || confirmModal.type !== "delete") return
    try {
      await deleteExamApi(confirmModal.exam.id)
      setExams((items) => items.filter((e) => e.id !== confirmModal.exam.id))
      if (examDetail?.id === confirmModal.exam.id) {
        setExamDetail(null)
        setView("list")
      }
      setConfirmModal(null)
      setNotice(`Đã xóa đề thi "${confirmModal.exam.title}".`)
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Xóa đề thi thất bại.")
    }
  }

  const cardClass = "rounded-xl border bg-card text-card-foreground shadow-xs"
  const inputClass =
    "min-h-10 w-full rounded-lg border bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"

  return (
    <div className="space-y-6">
      {notice && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200"
        >
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice("")}
            className="rounded p-1 hover:bg-emerald-100 dark:hover:bg-emerald-900"
          >
            <X className="size-4" />
          </button>
        </div>
      )}

      {view === "list" && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-bold tracking-widest text-primary uppercase">
                TOEIC STUDIO · NGÂN HÀNG ĐỀ THI
              </p>
              <h1 className="mt-1 text-2xl font-bold tracking-tight">
                Quản lý đề thi Reading
              </h1>
              <p className="mt-1 text-sm text-muted-foreground">
                Nhập, rà soát, chỉnh sửa và xuất bản đề thi TOEIC Reading (Part 5, 6, 7) cho ứng dụng sinh viên.
              </p>
            </div>
            <Button onClick={() => setView("upload")}>
              <Upload className="mr-2 size-4" />
              Tải đề lên (.docx)
            </Button>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className={`${cardClass} flex items-start justify-between p-5`}>
              <div>
                <p className="text-sm text-muted-foreground">Tổng số đề thi</p>
                <p className="mt-1 text-3xl font-bold">{exams.length}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Trong ngân hàng đề
                </p>
              </div>
              <span className="rounded-lg bg-primary/10 p-2.5 text-primary">
                <FileText className="size-5" />
              </span>
            </div>
            <div className={`${cardClass} flex items-start justify-between p-5`}>
              <div>
                <p className="text-sm text-muted-foreground">Đã xuất bản</p>
                <p className="mt-1 text-3xl font-bold">{publishedCount}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Hiển thị trên app Flutter
                </p>
              </div>
              <span className="rounded-lg bg-emerald-500/10 p-2.5 text-emerald-600">
                <CheckCircle2 className="size-5" />
              </span>
            </div>
            <div className={`${cardClass} flex items-start justify-between p-5`}>
              <div>
                <p className="text-sm text-muted-foreground">Bản nháp</p>
                <p className="mt-1 text-3xl font-bold">
                  {exams.length - publishedCount}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Chờ rà soát & xuất bản
                </p>
              </div>
              <span className="rounded-lg bg-amber-500/10 p-2.5 text-amber-600">
                <Clock className="size-5" />
              </span>
            </div>
          </div>

          {listError && (
            <div className="flex items-center gap-2 rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
              <AlertTriangle className="size-4 shrink-0" />
              <span>{listError}</span>
            </div>
          )}

          <div className={`${cardClass} overflow-hidden`}>
            <div className="flex flex-wrap items-center justify-between gap-4 border-b p-5">
              <div>
                <h2 className="text-base font-bold">Danh sách đề thi</h2>
                <p className="text-sm text-muted-foreground">
                  Xem trước, sửa câu hỏi và phát hành ca thi.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <div className="relative min-w-[200px]">
                  <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                  <input
                    className={`${inputClass} pl-9`}
                    value={query}
                    placeholder="Tìm kiếm đề thi..."
                    onChange={(e) => {
                      setQuery(e.target.value)
                      setPage(1)
                    }}
                  />
                </div>
                <select
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value)
                    setPage(1)
                  }}
                  className={`${inputClass} w-auto`}
                >
                  <option value="all">Tất cả trạng thái</option>
                  <option value="draft">Nháp</option>
                  <option value="published">Đã xuất bản</option>
                </select>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] text-left text-sm">
                <thead className="border-b bg-muted/40 text-muted-foreground">
                  <tr>
                    <th className="px-5 py-3 font-semibold">Tên đề thi</th>
                    <th className="px-3 py-3 font-semibold">Số câu</th>
                    <th className="px-3 py-3 font-semibold">Thời gian</th>
                    <th className="px-3 py-3 font-semibold">Trạng thái</th>
                    <th className="px-3 py-3 font-semibold">Cập nhật</th>
                    <th className="px-5 py-3 font-semibold">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {loadingList && (
                    <tr>
                      <td
                        colSpan={6}
                        className="p-10 text-center text-muted-foreground"
                      >
                        Đang tải danh sách đề thi…
                      </td>
                    </tr>
                  )}
                  {!loadingList &&
                    shown.map((e) => (
                      <tr key={e.id} className="hover:bg-muted/30">
                        <td className="px-5 py-3.5">
                          <div className="font-semibold">{e.title}</div>
                          <div className="text-xs text-muted-foreground">
                            Tag [{e.student_tag_prefix}] · {e.attempts_count}{" "}
                            lượt thi
                          </div>
                        </td>
                        <td className="px-3 tabular-nums">{e.total_questions}</td>
                        <td className="px-3 text-muted-foreground">
                          {e.duration_minutes} phút
                        </td>
                        <td className="px-3">
                          <StatusBadge published={e.is_published} />
                        </td>
                        <td className="px-3 text-muted-foreground tabular-nums">
                          {dateLabel(e.updated_at)}
                        </td>
                        <td className="px-5">
                          <div className="flex items-center gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => void openExam(e.id, "preview")}
                            >
                              <Eye className="mr-1 size-4" />
                              Xem
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => void openExam(e.id, "edit")}
                            >
                              <Pencil className="mr-1 size-4" />
                              Sửa
                            </Button>
                            {!e.is_published && (
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() =>
                                  setConfirmModal({ type: "publish", exam: e })
                                }
                              >
                                <Send className="mr-1 size-3.5" />
                                Xuất bản
                              </Button>
                            )}
                            <Button
                              variant="ghost"
                              size="sm"
                              className="text-destructive hover:text-destructive"
                              onClick={() =>
                                setConfirmModal({ type: "delete", exam: e })
                              }
                            >
                              <Trash2 className="size-4" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  {!loadingList && shown.length === 0 && (
                    <tr>
                      <td
                        colSpan={6}
                        className="p-10 text-center text-muted-foreground"
                      >
                        {exams.length === 0
                          ? 'Chưa có đề thi nào. Hãy chọn "Tải đề lên (.docx)" để nhập đề mẫu.'
                          : "Không tìm thấy đề thi phù hợp."}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="flex items-center justify-between border-t px-5 py-3 text-sm">
              <span className="text-muted-foreground">
                Hiển thị {filtered.length ? (currentPage - 1) * 5 + 1 : 0}–
                {Math.min(currentPage * 5, filtered.length)} / {filtered.length}{" "}
                đề thi
              </span>
              <div className="flex items-center gap-1.5">
                <Button
                  variant="outline"
                  size="icon"
                  disabled={currentPage === 1}
                  onClick={() => setPage(currentPage - 1)}
                >
                  <ChevronLeft className="size-4" />
                </Button>
                <span className="px-2 font-semibold">{currentPage}</span>
                <Button
                  variant="outline"
                  size="icon"
                  disabled={currentPage === totalPages}
                  onClick={() => setPage(currentPage + 1)}
                >
                  <ChevronRight className="size-4" />
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {view === "upload" && (
        <div className="space-y-6">
          <div>
            <p className="text-xs font-bold tracking-widest text-primary uppercase">
              TOEIC STUDIO · NHẬP ĐỀ TỪ WORD
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight">
              Tải đề thi lên (.docx)
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Hệ thống kiểm tra nghiêm ngặt toàn bộ thẻ chuẩn [2386400020_...] trước khi lưu vào CSDL.
            </p>
          </div>

          <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
            <section className={`${cardClass} space-y-5 p-6`}>
              <div
                onDragOver={(e) => {
                  e.preventDefault()
                  setDrag(true)
                }}
                onDragLeave={() => setDrag(false)}
                onDrop={(e) => {
                  e.preventDefault()
                  setDrag(false)
                  if (e.dataTransfer.files[0]) selectFile(e.dataTransfer.files[0])
                }}
                className={`flex flex-col items-center gap-3 rounded-xl border-2 border-dashed px-4 py-10 text-center transition-colors ${
                  drag ? "border-primary bg-primary/5" : "border-border bg-muted/20"
                }`}
              >
                <span className="rounded-2xl bg-primary/10 p-3 text-primary">
                  <CloudUpload className="size-7" />
                </span>
                <p className="font-semibold">Kéo và thả tệp .docx vào đây</p>
                <p className="text-sm text-muted-foreground">
                  hoặc chọn từ máy tính · Tối đa 20 MB
                </p>
                <input
                  ref={picker}
                  type="file"
                  accept=".docx"
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files?.[0]) selectFile(e.target.files[0])
                    e.target.value = ""
                  }}
                />
                <Button
                  variant="outline"
                  disabled={busyUpload}
                  onClick={() => picker.current?.click()}
                >
                  <FileText className="mr-2 size-4" />
                  Chọn tệp .docx
                </Button>
              </div>

              {file && (
                <div className="flex items-center justify-between gap-3 rounded-lg border px-3 py-2 text-sm">
                  <span className="flex items-center gap-2 truncate font-medium">
                    <FileText className="size-4 shrink-0" />
                    <span className="truncate">
                      {file.name} ({(file.size / 1024 / 1024).toFixed(2)} MB)
                    </span>
                  </span>
                  <Button
                    variant="ghost"
                    size="icon"
                    disabled={busyUpload}
                    onClick={() => selectFile(null)}
                  >
                    <X className="size-4" />
                  </Button>
                </div>
              )}

              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setView("list")}>
                  Về danh sách
                </Button>
                <Button
                  disabled={!file || busyUpload || uploadResult?.ok === true}
                  onClick={() => void handleUpload()}
                >
                  <Upload className="mr-2 size-4" />
                  {busyUpload ? "Đang kiểm tra & lưu…" : "Tải lên"}
                </Button>
              </div>

              {uploadResult &&
                (!uploadResult.ok ? (
                  <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
                    <h3 className="flex items-center gap-2 font-bold">
                      <AlertTriangle className="size-4" />
                      Tải lên không thành công ({uploadResult.errors.length} lỗi)
                    </h3>
                    <ul className="my-2 max-h-60 list-disc space-y-1 overflow-auto pl-5">
                      {uploadResult.errors.map((line, i) => (
                        <li key={i}>{line}</li>
                      ))}
                    </ul>
                    <p className="font-semibold">
                      Toàn bộ dữ liệu đã được hủy bỏ — không có bản ghi nào được lưu.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200">
                    <h3 className="flex items-center gap-2 font-bold">
                      <CheckCircle2 className="size-4" />
                      Tải lên thành công
                    </h3>
                    <p>
                      Đã nhập <strong>{uploadResult.exam.total_questions} câu hỏi</strong>{" "}
                      và <strong>{uploadResult.exam.passage_groups.length} nhóm bài đọc</strong>{" "}
                      cho đề <strong>{uploadResult.exam.title}</strong> (trạng thái Nháp).
                    </p>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setExamDetail(uploadResult.exam)
                        setPart(5)
                        setView("preview")
                      }}
                    >
                      <Eye className="mr-2 size-4" />
                      Xem trước đề
                    </Button>
                  </div>
                ))}
            </section>

            <aside className={`${cardClass} space-y-3 p-5`}>
              <h2 className="flex items-center gap-2 font-bold">
                <Info className="size-4 text-primary" />
                Bộ thẻ chuẩn [2386400020_...]
              </h2>
              <p className="text-sm text-muted-foreground">
                Hỗ trợ ảnh bài đọc nhúng trực tiếp trong khối <code>_P ... _ENDP</code> của Part 6 &amp; Part 7.
              </p>
              <pre className="overflow-auto rounded-lg bg-muted p-3 text-xs leading-5">{`[2386400020_TEST] TOEIC Reading - Test 07
[2386400020_TIME] 75
[2386400020_TOTAL] 100
[2386400020_PART] 5
[2386400020_SQ] 1
[2386400020_Q] 101. Nội dung câu hỏi...
[2386400020_SA] 1
[2386400020_T] Đáp án đúng
[2386400020_F] Đáp án sai 1
[2386400020_F] Đáp án sai 2
[2386400020_F] Đáp án sai 3
[2386400020_H] Gợi ý giải thích
[2386400020_ENDPART]
[2386400020_END]`}</pre>
            </aside>
          </div>
        </div>
      )}

      {view === "preview" && (
        <div className="space-y-5">
          <Button variant="ghost" size="sm" onClick={() => setView("list")}>
            <ArrowLeft className="mr-2 size-4" />
            Về danh sách đề thi
          </Button>
          {loadingDetail || !examDetail ? (
            <div className={`${cardClass} p-10 text-center text-muted-foreground`}>
              Đang tải nội dung đề thi…
            </div>
          ) : (
            <div className="space-y-5">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <h1 className="text-2xl font-bold">{examDetail.title}</h1>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {examDetail.total_questions} câu hỏi ·{" "}
                    {examDetail.duration_minutes} phút ·{" "}
                    {examDetail.passage_groups.length} nhóm bài đọc
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge published={examDetail.is_published} />
                  {!examDetail.is_published ? (
                    <Button
                      onClick={() =>
                        setConfirmModal({ type: "publish", exam: examDetail })
                      }
                    >
                      <Send className="mr-2 size-4" />
                      Xuất bản
                    </Button>
                  ) : (
                    <Button
                      variant="outline"
                      onClick={() => void handleToggleUnpublish(examDetail)}
                    >
                      Chuyển về Nháp
                    </Button>
                  )}
                </div>
              </div>

              <div className="flex gap-2 border-b">
                {PARTS.map((p) => {
                  const cnt = examDetail.questions.filter(
                    (q) => q.part_number === p,
                  ).length
                  return (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setPart(p)}
                      className={`border-b-2 px-4 py-2.5 text-sm font-semibold ${
                        part === p
                          ? "border-primary text-primary"
                          : "border-transparent text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      Part {p} ({cnt})
                    </button>
                  )
                })}
              </div>

              {part !== 5 && partGroups.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold text-muted-foreground uppercase">
                    Nhóm bài đọc:
                  </span>
                  {partGroups.map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => setActiveGroupId(g.id)}
                      className={`rounded-full border px-3 py-1 text-xs font-semibold ${
                        currentPassage?.id === g.id
                          ? "border-primary bg-primary text-primary-foreground"
                          : "bg-background text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      Câu {g.group_label}
                    </button>
                  ))}
                </div>
              )}

              <div
                className={`grid items-start gap-5 ${
                  part !== 5 && currentPassage
                    ? "lg:grid-cols-[minmax(0,2.2fr)_minmax(0,2.8fr)]"
                    : ""
                }`}
              >
                {part !== 5 && currentPassage && (
                  <article className={`${cardClass} space-y-4 p-5 lg:sticky lg:top-20`}>
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-primary uppercase">
                        Bài đọc · Câu {currentPassage.group_label}
                      </span>
                      <span className="text-muted-foreground">
                        Nhấn vào ảnh để phóng to
                      </span>
                    </div>
                    {currentPassage.images.map((url, idx) => {
                      const resolved = resolveStaticUrl(url)
                      return (
                        <button
                          key={url}
                          type="button"
                          onClick={() => setZoomImage(resolved)}
                          className="block w-full overflow-hidden rounded-lg border bg-muted/20 hover:border-primary"
                        >
                          <img
                            src={resolved}
                            alt={`Bài đọc ${currentPassage.group_label} - hình ${idx + 1}`}
                            className="w-full object-contain"
                          />
                        </button>
                      )
                    })}
                    {currentPassage.content_text && (
                      <div className="whitespace-pre-line text-sm leading-6">
                        {currentPassage.content_text}
                      </div>
                    )}
                  </article>
                )}

                <div className={`grid gap-4 ${part === 5 ? "xl:grid-cols-2" : ""}`}>
                  {visibleQuestions.map((q) => (
                    <article key={q.id} className={`${cardClass} space-y-3 p-5`}>
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-primary">
                            Câu {q.question_number}
                          </span>
                          {q.shuffle_answers && (
                            <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary">
                              Hoán vị đáp án
                            </span>
                          )}
                        </div>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setEdit(toDraft(q))
                            setView("edit")
                          }}
                        >
                          <Pencil className="mr-1 size-3.5" />
                          Sửa
                        </Button>
                      </div>
                      <p className="text-sm font-medium leading-6">
                        {q.question_text}
                      </p>
                      <ul className="space-y-1.5 text-sm">
                        {q.options.map((option, i) => (
                          <li
                            key={option.id}
                            className={`flex items-center gap-2 rounded-lg border px-3 py-2 ${
                              option.is_correct
                                ? "border-emerald-300 bg-emerald-50 font-semibold text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200"
                                : "text-muted-foreground"
                            }`}
                          >
                            <span className="font-bold">
                              {LETTERS[i] ?? option.option_label}.
                            </span>
                            <span className="flex-1">{option.content}</span>
                            {option.is_correct && (
                              <CheckCircle2 className="size-4 shrink-0" />
                            )}
                          </li>
                        ))}
                      </ul>
                      {q.hint && (
                        <p className="flex items-start gap-2 rounded-lg bg-amber-50 p-3 text-xs leading-5 text-amber-900 dark:bg-amber-950/50 dark:text-amber-200">
                          <Lightbulb className="mt-0.5 size-4 shrink-0" />
                          <span>
                            <strong>Gợi ý:</strong> {q.hint}
                          </span>
                        </p>
                      )}
                    </article>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {view === "edit" && (
        <div className="space-y-5">
          <Button variant="ghost" size="sm" onClick={() => setView("preview")}>
            <ArrowLeft className="mr-2 size-4" />
            Về trang xem trước
          </Button>
          {loadingDetail || !examDetail || !edit ? (
            <div className={`${cardClass} p-10 text-center text-muted-foreground`}>
              Đang tải câu hỏi…
            </div>
          ) : (
            <form
              onSubmit={(e) => void handleSaveQuestion(e)}
              className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_320px]"
            >
              <section className={`${cardClass} space-y-4 p-6`}>
                <h1 className="text-xl font-bold">
                  Chỉnh sửa câu hỏi — {examDetail.title}
                </h1>
                <label className="block space-y-1.5 text-sm font-medium">
                  <span>Câu hỏi đang chỉnh sửa</span>
                  <select
                    value={edit.id}
                    className={inputClass}
                    onChange={(e) => {
                      const q = examDetail.questions.find(
                        (item) => item.id === Number(e.target.value),
                      )
                      if (q) {
                        setEdit(toDraft(q))
                        setPart(q.part_number)
                      }
                    }}
                  >
                    {examDetail.questions.map((q) => (
                      <option key={q.id} value={q.id}>
                        Part {q.part_number} · Câu {q.question_number}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1.5 text-sm font-medium">
                  <span>Nội dung câu hỏi</span>
                  <textarea
                    rows={3}
                    required
                    className={inputClass}
                    value={edit.text}
                    onChange={(e) => setEdit({ ...edit, text: e.target.value })}
                  />
                </label>

                <div className="space-y-2.5">
                  <p className="text-sm font-medium">
                    Các lựa chọn (chọn nút tròn cạnh đáp án đúng)
                  </p>
                  {edit.options.map((option, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <label className="flex items-center gap-1.5 px-2 text-sm font-semibold text-primary">
                        <input
                          type="radio"
                          name="correct"
                          checked={edit.correct === i}
                          onChange={() => setEdit({ ...edit, correct: i })}
                        />
                        {LETTERS[i]}
                      </label>
                      <input
                        required
                        value={option.content}
                        className={inputClass}
                        onChange={(e) =>
                          setEdit({
                            ...edit,
                            options: edit.options.map((o, j) =>
                              j === i ? { ...o, content: e.target.value } : o,
                            ),
                          })
                        }
                      />
                    </div>
                  ))}
                </div>

                <label className="block space-y-1.5 text-sm font-medium">
                  <span>Gợi ý giải thích</span>
                  <textarea
                    rows={3}
                    className={inputClass}
                    value={edit.hint}
                    onChange={(e) => setEdit({ ...edit, hint: e.target.value })}
                  />
                </label>

                <div className="flex justify-end gap-2 border-t pt-4">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setPart(edit.part)
                      setView("preview")
                    }}
                  >
                    Hủy
                  </Button>
                  <Button type="submit" disabled={savingEdit}>
                    <Check className="mr-2 size-4" />
                    {savingEdit ? "Đang lưu…" : "Lưu thay đổi"}
                  </Button>
                </div>
              </section>

              <aside className={`${cardClass} space-y-3 p-5`}>
                <h2 className="font-bold">Cài đặt hoán vị</h2>
                <p className="text-xs text-muted-foreground">
                  Áp dụng khi sinh viên mở đề thi trên ứng dụng di động.
                </p>
                <label className="flex items-center justify-between rounded-lg border p-3 text-sm font-medium">
                  <span>Hoán vị câu hỏi</span>
                  <input
                    type="checkbox"
                    checked={edit.shuffleQuestion}
                    onChange={(e) =>
                      setEdit({ ...edit, shuffleQuestion: e.target.checked })
                    }
                  />
                </label>
                <label className="flex items-center justify-between rounded-lg border p-3 text-sm font-medium">
                  <span>Hoán vị đáp án</span>
                  <input
                    type="checkbox"
                    checked={edit.shuffleOptions}
                    onChange={(e) =>
                      setEdit({ ...edit, shuffleOptions: e.target.checked })
                    }
                  />
                </label>
              </aside>
            </form>
          )}
        </div>
      )}

      {view === "stats" && (
        <div className="space-y-6">
          <div>
            <p className="text-xs font-bold tracking-widest text-primary uppercase">
              TOEIC STUDIO · BÁO CÁO KẾT QUẢ
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight">
              Thống kê đề thi
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Theo dõi lượt làm bài, điểm trung bình và Top 10 câu hỏi bị làm sai nhiều nhất.
            </p>
          </div>

          <div className={`${cardClass} p-5`}>
            <label className="block max-w-lg space-y-1.5 text-sm font-medium">
              <span>Chọn đề thi</span>
              <select
                className={inputClass}
                value={statsExamId ?? ""}
                onChange={(e) => setStatsExamId(Number(e.target.value))}
              >
                {exams.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.title}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className={`${cardClass} flex items-start justify-between p-5`}>
              <div>
                <p className="text-sm text-muted-foreground">Số lượt làm bài</p>
                <p className="mt-1 text-3xl font-bold">
                  {statsData ? statsData.attempts_count.toLocaleString("vi-VN") : "0"}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Lượt sinh viên đã nộp bài
                </p>
              </div>
              <span className="rounded-lg bg-primary/10 p-2.5 text-primary">
                <Users className="size-5" />
              </span>
            </div>
            <div className={`${cardClass} flex items-start justify-between p-5`}>
              <div>
                <p className="text-sm text-muted-foreground">Điểm trung bình</p>
                <p className="mt-1 text-3xl font-bold">
                  {statsData && statsData.attempts_count > 0
                    ? `${statsData.avg_toeic_score} / 495`
                    : "—"}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {statsData && statsData.attempts_count > 0
                    ? `Trung bình ${statsData.avg_correct_count} câu đúng / lượt`
                    : "Thang điểm TOEIC Reading"}
                </p>
              </div>
              <span className="rounded-lg bg-emerald-500/10 p-2.5 text-emerald-600">
                <BarChart3 className="size-5" />
              </span>
            </div>
          </div>

          <div className={`${cardClass} overflow-hidden`}>
            <div className="border-b p-5">
              <h2 className="font-bold">Top 10 câu bị làm sai nhiều nhất</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead className="border-b bg-muted/40 text-muted-foreground">
                  <tr>
                    <th className="px-5 py-3">Hạng</th>
                    <th className="px-5 py-3">Câu hỏi</th>
                    <th className="px-5 py-3">Phần thi</th>
                    <th className="px-5 py-3">Lượt sai</th>
                    <th className="px-5 py-3">Tỷ lệ sai</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {loadingStats && (
                    <tr>
                      <td
                        colSpan={5}
                        className="p-10 text-center text-muted-foreground"
                      >
                        Đang tải thống kê…
                      </td>
                    </tr>
                  )}
                  {!loadingStats &&
                    statsData?.top_wrong_questions.map((q) => (
                      <tr key={q.question_id}>
                        <td className="px-5 py-3 font-semibold text-muted-foreground">
                          #{q.rank}
                        </td>
                        <td className="px-5 py-3">
                          <div className="font-semibold">
                            Câu {q.question_number}
                          </div>
                          <div className="max-w-md truncate text-xs text-muted-foreground">
                            {q.question_text}
                          </div>
                        </td>
                        <td className="px-5">Part {q.part_number}</td>
                        <td className="px-5 tabular-nums">
                          {q.wrong_count} / {q.total_attempts}
                        </td>
                        <td className="px-5">
                          <div className="flex items-center gap-2">
                            <div className="h-2 w-24 overflow-hidden rounded-full bg-muted">
                              <div
                                className="h-full rounded-full bg-primary"
                                style={{ width: `${q.wrong_rate}%` }}
                              />
                            </div>
                            <span className="font-semibold tabular-nums">
                              {q.wrong_rate}%
                            </span>
                          </div>
                        </td>
                      </tr>
                    ))}
                  {!loadingStats &&
                    (!statsData ||
                      statsData.top_wrong_questions.length === 0) && (
                      <tr>
                        <td
                          colSpan={5}
                          className="p-10 text-center text-muted-foreground"
                        >
                          Chưa có lượt làm bài nào cho đề thi này.
                        </td>
                      </tr>
                    )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {confirmModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setConfirmModal(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border bg-background p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-lg font-bold">
              {confirmModal.type === "publish"
                ? "Xác nhận xuất bản đề thi"
                : "Xác nhận xóa đề thi"}
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              {confirmModal.type === "publish"
                ? `Xuất bản đề "${confirmModal.exam.title}" để sinh viên làm bài trên ứng dụng di động Flutter?`
                : `Xóa vĩnh viễn đề "${confirmModal.exam.title}" cùng toàn bộ câu hỏi và lượt thi liên quan?`}
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <Button variant="outline" onClick={() => setConfirmModal(null)}>
                Hủy
              </Button>
              {confirmModal.type === "publish" ? (
                <Button onClick={() => void handleConfirmPublish()}>
                  Xuất bản
                </Button>
              ) : (
                <Button
                  variant="destructive"
                  onClick={() => void handleConfirmDelete()}
                >
                  Xóa đề thi
                </Button>
              )}
            </div>
          </div>
        </div>
      )}

      {zoomImage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          onClick={() => setZoomImage(null)}
        >
          <div
            className="relative max-h-[92vh] max-w-4xl overflow-auto rounded-xl bg-background p-3 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <Button
              variant="secondary"
              size="icon"
              className="absolute top-3 right-3"
              onClick={() => setZoomImage(null)}
            >
              <X className="size-4" />
            </Button>
            <img
              src={zoomImage}
              alt="Ảnh bài đọc phóng to"
              className="w-full object-contain"
            />
          </div>
        </div>
      )}
    </div>
  )
}
