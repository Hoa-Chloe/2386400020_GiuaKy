import { Link } from '@tanstack/react-router'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import {
  deleteExamApi,
  fetchExamDetail,
  fetchExams,
  fetchExamStats,
  importExamFile,
  publishExamApi,
  updateExamApi,
  resolveStaticUrl,
  updateQuestionApi,
} from '@/services/toeicApi'
import type {
  ExamDetailDto,
  ExamStatsDto,
  ExamSummaryDto,
  Part,
  PassageGroupDto,
  QuestionDetailDto,
} from '@/services/toeicApi'

const paths = {
  book: 'M12 7v14m0-14C9 4 6 4 3 5v14c3-1 6-1 9 2 3-3 6-3 9-2V5c-3-1-6-1-9 2Z',
  files: 'M6 16H4V3h11v2M8 7h8l4 4v10H8z M16 7v5h4m-9 3h6m-6 3h5',
  upload: 'M12 16V3m-5 5 5-5 5 5M4 16v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4',
  chart: 'M4 4v16h16M9 15v-4m5 4V7m5 8V4',
  grid: 'M4 4h6v6H4zm10 0h6v6h-6zM4 14h6v6H4zm10 0h6v6h-6z',
  help: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM9.1 9a3 3 0 0 1 5.8 1c0 2-3 2.5-3 4m.1 3h.01',
  right: 'm9 18 6-6-6-6',
  left: 'm15 18-6-6 6-6',
  down: 'm6 9 6 6 6-6',
  arrow: 'M19 12H5m7 7-7-7 7-7',
  search: 'M21 21l-4.4-4.4m2.4-5.1a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0Z',
  filter: 'M4 7h16M7 12h10m-7 5h4',
  file: 'M5 3h9l5 5v13H5z M14 3v6h5m-11 4h8m-8 4h6',
  check: 'm5 12 4 4L19 6',
  circle: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM7.5 12l3 3 5.5-6',
  clock: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM12 6v6l4 2',
  eye: 'M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Zm13 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
  edit: 'm14 5 5 5M4 20l4.5-1L21 6.5 17.5 3 5 15.5 4 20Z',
  send: 'm22 2-7 20-4-9-9-4 20-7ZM22 2 11 13',
  info: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM12 11v5m0-8h.01',
  close: 'm6 6 12 12M18 6 6 18',
  cloud: 'M7 18H6a4 4 0 1 1 .6-8 6 6 0 0 1 11.7 1.1A3.5 3.5 0 0 1 18 18h-1m-5 3V12m-3 3 3-3 3 3',
  bulb: 'M9 18h6m-5 3h4m-5-6c0-2-3-3-3-7a6 6 0 1 1 12 0c0 4-3 5-3 7',
  users: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m18 0v-2a4 4 0 0 0-3-4m-4-7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Zm3-4a4 4 0 0 1 0 8',
  alert: 'M12 8v5m0 3h.01M10.3 4.5 2.7 18a1.5 1.5 0 0 0 1.3 2.2h16a1.5 1.5 0 0 0 1.3-2.2L13.7 4.5a2 2 0 0 0-3.4 0Z',
  trash: 'M3 6h18m-2 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2',
}
type IconName = keyof typeof paths

function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="shrink-0"
    >
      <path d={paths[name]} />
    </svg>
  )
}

type View = 'list' | 'upload' | 'preview' | 'edit' | 'stats'
type UploadState = { ok: true; exam: ExamDetailDto } | { ok: false; errors: string[] }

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

const parts: Part[] = [5, 6, 7]
const letters = ['A', 'B', 'C', 'D']
const nav = [
  { view: 'list', label: 'Đề thi', icon: 'files' },
  { view: 'upload', label: 'Upload đề', icon: 'upload' },
  { view: 'stats', label: 'Thống kê', icon: 'chart' },
] as const

const panel = 'rounded-2xl border border-line bg-white shadow-[0_2px_6px_#192d4b04]'
const field = 'min-h-11 w-full rounded-lg border border-line bg-white px-3 py-2.5 text-ink placeholder:text-toeic-muted hover:border-[#9eb0cb]'
const primary = 'border border-brand bg-brand text-white hover:bg-[#173e80]'
const secondary = 'border border-line bg-white text-ink hover:border-[#9eb0cb] hover:bg-slate-50'

const dateLabel = (s: string) =>
  new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' }).format(
    new Date(s),
  )
const numberLabel = (n: number) => n.toLocaleString('vi-VN')

function Button({
  children,
  onClick,
  icon,
  solid = false,
  danger = false,
  type = 'button',
  disabled = false,
}: {
  children: ReactNode
  onClick?: () => void
  icon?: IconName
  solid?: boolean
  danger?: boolean
  type?: 'button' | 'submit'
  disabled?: boolean
}) {
  const tone = danger
    ? 'border border-[#f2c8c3] bg-[#fff4f2] text-[#8a3028] hover:bg-[#fee7e7]'
    : solid
      ? primary
      : secondary
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-55 ${tone}`}
    >
      {icon && <Icon name={icon} size={18} />}
      {children}
    </button>
  )
}

function Badge({ published }: { published: boolean }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${published ? 'bg-[#e7f6ee] text-[#14613d]' : 'bg-[#fff3dc] text-[#82520e]'}`}
    >
      <span className={`size-1.5 rounded-full ${published ? 'bg-[#208552]' : 'bg-[#a36a16]'}`} />
      {published ? 'Đã xuất bản' : 'Nháp'}
    </span>
  )
}

function Heading({
  label,
  title,
  description,
  action,
}: {
  label: string
  title: string
  description: string
  action?: ReactNode
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <div className="mb-2 flex items-center gap-2 text-xs font-bold tracking-[.13em] text-brand">
          <span className="h-[2px] w-4 rounded bg-brand" />
          {label}
        </div>
        <h1 className="text-[28px] leading-tight font-bold tracking-[-.045em] sm:text-[34px]">
          {title}
        </h1>
        <p className="mt-2.5 max-w-3xl leading-6 text-toeic-muted">{description}</p>
      </div>
      {action}
    </div>
  )
}

function Metric({
  label,
  value,
  detail,
  icon,
  tone,
}: {
  label: string
  value: string | number
  detail: string
  icon: IconName
  tone: 'blue' | 'green' | 'amber'
}) {
  const colors = {
    blue: 'bg-[#eaf1ff] text-brand',
    green: 'bg-[#e7f6ee] text-[#14613d]',
    amber: 'bg-[#fff3dc] text-[#82520e]',
  }
  return (
    <div className={`${panel} flex items-start justify-between gap-3 p-5`}>
      <div>
        <p className="font-medium text-toeic-muted">{label}</p>
        <p className="mt-1.5 text-[30px] leading-tight font-bold tracking-[-.05em]">{value}</p>
        <p className="mt-2 text-sm text-toeic-muted">{detail}</p>
      </div>
      <span className={`grid size-11 shrink-0 place-items-center rounded-[12px] ${colors[tone]}`}>
        <Icon name={icon} size={22} />
      </span>
    </div>
  )
}

function Modal({
  title,
  children,
  onClose,
}: {
  title: string
  children: ReactNode
  onClose: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-labelledby="modal-title"
      onCancel={e => {
        e.preventDefault()
        onClose()
      }}
      className="m-auto w-[min(480px,calc(100%-32px))] rounded-2xl border border-line bg-white p-6 text-ink shadow-xl backdrop:bg-[#13233e70]"
    >
      <div className="mb-4 flex items-center justify-between gap-3">
        <span className="grid size-11 place-items-center rounded-xl bg-[#eaf1ff] text-brand">
          <Icon name="info" />
        </span>
        <button
          autoFocus
          type="button"
          aria-label="Đóng hộp thoại"
          className="grid size-11 place-items-center rounded-lg text-toeic-muted hover:bg-canvas"
          onClick={onClose}
        >
          <Icon name="close" />
        </button>
      </div>
      <h2 id="modal-title" className="mb-3 text-xl font-bold">
        {title}
      </h2>
      {children}
    </dialog>
  )
}

function toDraft(q: QuestionDetailDto): EditDraft {
  const sorted = [...q.options].sort((a, b) => a.order_index - b.order_index)
  const correctIdx = Math.max(0, sorted.findIndex(o => o.is_correct))
  return {
    id: q.id,
    part: q.part_number,
    n: q.question_number,
    text: q.question_text,
    options: sorted.map(o => ({ id: o.id, content: o.content })),
    correct: correctIdx,
    hint: q.hint ?? '',
    shuffleQuestion: q.shuffle_question,
    shuffleOptions: q.shuffle_answers,
  }
}

export function ToeicFigmaApp() {
  const [exams, setExams] = useState<ExamSummaryDto[]>([])
  const [loadingList, setLoadingList] = useState(true)
  const [listError, setListError] = useState('')

  const [view, setView] = useState<View>('list')
  const [examDetail, setExamDetail] = useState<ExamDetailDto | null>(null)
  const [loadingDetail, setLoadingDetail] = useState(false)

  const [part, setPart] = useState<Part>(5)
  const [activeGroupId, setActiveGroupId] = useState<number | null>(null)
  const [zoomImage, setZoomImage] = useState<string | null>(null)

  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [page, setPage] = useState(1)

  const [modal, setModal] = useState<{ type: 'publish' | 'delete'; exam: ExamSummaryDto } | 'help' | null>(null)
  const [notice, setNotice] = useState('')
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
  const main = useRef<HTMLElement>(null)
  const firstView = useRef(true)

  const navKey = view === 'upload' || view === 'stats' ? view : 'list'

  const loadExams = useCallback(async () => {
    setLoadingList(true)
    setListError('')
    try {
      const data = await fetchExams()
      setExams(data)
      if (data.length > 0) {
        setStatsExamId(prev => prev ?? data[0].id)
      }
    } catch (err) {
      setListError(err instanceof Error ? err.message : 'Không thể kết nối tới máy chủ backend.')
    } finally {
      setLoadingList(false)
    }
  }, [])

  useEffect(() => {
    void loadExams()
  }, [loadExams])

  useEffect(() => {
    if (firstView.current) {
      firstView.current = false
      return
    }
    window.scrollTo(0, 0)
    main.current?.focus({ preventScroll: true })
  }, [view])

  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(() => setNotice(''), 4500)
    return () => window.clearTimeout(timer)
  }, [notice])

  useEffect(() => {
    if (view !== 'stats' || !statsExamId) return
    let alive = true
    setLoadingStats(true)
    fetchExamStats(statsExamId)
      .then(data => {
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

  const publishedCount = exams.filter(e => e.is_published).length
  const filtered = useMemo(
    () =>
      exams.filter(
        e =>
          e.title.toLocaleLowerCase('vi').includes(query.trim().toLocaleLowerCase('vi')) &&
          (statusFilter === 'all' || e.is_published === (statusFilter === 'published')),
      ),
    [exams, query, statusFilter],
  )
  const totalPages = Math.max(1, Math.ceil(filtered.length / 5))
  const currentPage = Math.min(page, totalPages)
  const shown = filtered.slice((currentPage - 1) * 5, currentPage * 5)

  const partGroups = useMemo<PassageGroupDto[]>(
    () => (examDetail ? examDetail.passage_groups.filter(g => g.part_number === part) : []),
    [examDetail, part],
  )

  const visibleQuestions = useMemo(() => {
    if (!examDetail) return []
    const inPart = examDetail.questions.filter(q => q.part_number === part)
    if (part === 5 || !activeGroupId) return inPart
    return inPart.filter(q => q.passage_group_id === activeGroupId)
  }, [examDetail, part, activeGroupId])

  const currentPassage = useMemo(
    () => partGroups.find(g => g.id === activeGroupId) ?? partGroups[0] ?? null,
    [partGroups, activeGroupId],
  )

  useEffect(() => {
    if (part === 5) {
      setActiveGroupId(null)
    } else if (partGroups.length > 0) {
      setActiveGroupId(prev =>
        prev && partGroups.some(g => g.id === prev) ? prev : partGroups[0].id,
      )
    } else {
      setActiveGroupId(null)
    }
  }, [part, partGroups])

  async function openExam(examId: number, screen: 'preview' | 'edit') {
    setLoadingDetail(true)
    setView(screen)
    try {
      const detail = await fetchExamDetail(examId)
      setExamDetail(detail)
      const firstPart = detail.questions[0]?.part_number ?? 5
      setPart(firstPart)
      if (screen === 'edit' && detail.questions[0]) {
        setEdit(toDraft(detail.questions[0]))
      }
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Không tải được chi tiết đề thi.')
      setView('list')
    } finally {
      setLoadingDetail(false)
    }
  }

  function openEditQuestion(q: QuestionDetailDto) {
    setEdit(toDraft(q))
    setView('edit')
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
        setStatusFilter('all')
        setQuery('')
      }
    } catch (err) {
      setUploadResult({
        ok: false,
        errors: [err instanceof Error ? err.message : 'Lỗi kết nối máy chủ khi tải đề lên.'],
      })
    } finally {
      setBusyUpload(false)
    }
  }

  async function handleSaveQuestion(event: FormEvent) {
    event.preventDefault()
    if (!edit || !examDetail || savingEdit) return
    if (![edit.text, ...edit.options.map(o => o.content)].every(x => x.trim())) return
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
      setExamDetail(prev =>
        prev
          ? {
              ...prev,
              questions: prev.questions.map(q => (q.id === updated.id ? updated : q)),
            }
          : prev,
      )
      await loadExams()
      setPart(updated.part_number)
      setView('preview')
      setNotice('Đã lưu thay đổi câu hỏi vào cơ sở dữ liệu SQL Server.')
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Không thể lưu thay đổi câu hỏi.')
    } finally {
      setSavingEdit(false)
    }
  }

  async function handleConfirmPublish() {
    if (!modal || modal === 'help' || modal.type !== 'publish') return
    try {
      const updated = await publishExamApi(modal.exam.id)
      setExams(items => items.map(e => (e.id === updated.id ? updated : e)))
      if (examDetail && examDetail.id === updated.id) {
        setExamDetail({ ...examDetail, is_published: true, updated_at: updated.updated_at })
      }
      setModal(null)
      setNotice(`Đã xuất bản đề "${updated.title}". Sinh viên có thể bắt đầu làm bài ngay trên ứng dụng di động.`)
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Xuất bản thất bại.')
    }
  }

  async function handleToggleUnpublish(examItem: ExamDetailDto) {
    try {
      const updated = await updateExamApi(examItem.id, { is_published: false })
      setExams(items => items.map(e => (e.id === updated.id ? updated : e)))
      setExamDetail({ ...examItem, is_published: false, updated_at: updated.updated_at })
      setNotice('Đã chuyển đề thi về trạng thái Nháp.')
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Không thể đổi trạng thái.')
    }
  }

  async function handleConfirmDelete() {
    if (!modal || modal === 'help' || modal.type !== 'delete') return
    try {
      await deleteExamApi(modal.exam.id)
      setExams(items => items.filter(e => e.id !== modal.exam.id))
      if (examDetail?.id === modal.exam.id) {
        setExamDetail(null)
        setView('list')
      }
      setModal(null)
      setNotice(`Đã xóa đề thi "${modal.exam.title}".`)
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Xóa đề thi thất bại.')
    }
  }

  const back = (to: View, label: string) => (
    <button
      type="button"
      className="mb-3 inline-flex min-h-11 items-center gap-2 rounded-lg font-semibold text-brand hover:underline"
      onClick={() => setView(to)}
    >
      <Icon name="arrow" size={18} />
      {label}
    </button>
  )

  return (
    <div className="min-h-screen bg-canvas font-toeic text-[14px] text-ink lg:grid lg:grid-cols-[248px_minmax(0,1fr)]">
      <aside className="flex flex-col border-b border-line bg-white lg:sticky lg:top-0 lg:h-screen lg:border-r lg:border-b-0">
        <button
          onClick={() => setView('list')}
          className="flex min-h-[76px] items-center gap-3 px-6 text-left"
        >
          <span className="grid size-[42px] shrink-0 place-items-center rounded-xl bg-brand text-white shadow-[0_3px_7px_#1f4e9a30]">
            <Icon name="book" size={23} />
          </span>
          <span>
            <span className="block text-[18px] leading-tight font-bold tracking-[-.05em]">
              TOEIC Studio
            </span>
            <span className="mt-1 block text-xs font-semibold text-toeic-muted">
              Quản lý đề thi Reading
            </span>
          </span>
        </button>
        <nav aria-label="Điều hướng chính" className="px-4 py-2 lg:pt-8">
          <p className="mb-3 hidden px-3 text-xs font-bold tracking-[.12em] text-toeic-muted lg:block">
            KHÔNG GIAN LÀM VIỆC
          </p>
          <div className="flex flex-wrap gap-1.5 lg:flex-col">
            {nav.map(item => (
              <button
                key={item.view}
                type="button"
                aria-current={navKey === item.view ? 'page' : undefined}
                onClick={() => {
                  setView(item.view)
                  if (item.view === 'stats' && !statsExamId && exams[0]) {
                    setStatsExamId(exams[0].id)
                  }
                }}
                className={`relative flex min-h-12 items-center gap-3 rounded-lg px-3 text-left font-semibold ${
                  navKey === item.view
                    ? 'bg-[#eaf1ff] text-brand'
                    : 'text-toeic-muted hover:bg-canvas hover:text-ink'
                }`}
              >
                <Icon name={item.icon} size={19} />
                {item.label}
                {navKey === item.view && (
                  <span className="ml-auto hidden h-4 w-[3px] rounded-full bg-brand lg:block" />
                )}
              </button>
            ))}
          </div>
        </nav>
        <div className="mt-auto hidden px-4 pt-4 pb-6 lg:block">
          <div className="mb-3 h-px bg-line" />
          <button
            type="button"
            onClick={() => setModal('help')}
            className="flex min-h-12 w-full items-center gap-3 rounded-lg px-3 text-left font-medium text-toeic-muted hover:bg-canvas hover:text-brand"
          >
            <Icon name="help" size={19} />
            Hướng dẫn sử dụng
            <Icon name="right" size={15} />
          </button>
          <Link
            to="/login"
            className="mt-1 flex min-h-10 w-full items-center gap-3 rounded-lg px-3 text-left text-xs font-medium text-toeic-muted hover:bg-canvas hover:text-brand"
          >
            <Icon name="users" size={16} />
            Quản trị hệ thống
            <Icon name="right" size={14} />
          </Link>
        </div>
      </aside>

      <div className="min-w-0">
        <header className="flex min-h-[76px] items-center justify-between gap-3 border-b border-line bg-white px-4 sm:px-8">
          <div className="flex min-w-0 items-center gap-2.5 text-toeic-muted">
            <Icon name="grid" size={17} />
            <span className="hidden sm:inline">Không gian giảng viên</span>
            <span className="hidden sm:inline">
              <Icon name="right" size={14} />
            </span>
            <span className="truncate font-semibold text-ink">
              {nav.find(n => n.view === navKey)?.label}
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-3">
            <span
              className="grid size-10 place-items-center rounded-full bg-[#eaf1ff] font-bold text-brand"
              aria-hidden="true"
            >
              NH
            </span>
            <div className="hidden sm:block">
              <p className="font-semibold">Giảng viên TOEIC</p>
              <p className="mt-0.5 text-xs font-medium text-toeic-muted">MSSV 2386400020 · SQL Server</p>
            </div>
          </div>
        </header>

        <main
          ref={main}
          tabIndex={-1}
          className="mx-auto max-w-[1480px] px-4 py-7 outline-none sm:px-8 sm:py-8"
        >
          {view === 'list' && (
            <div className="space-y-6">
              <Heading
                label="NGÂN HÀNG ĐỀ THI"
                title="Quản lý đề thi"
                description="Quản lý, rà soát, chỉnh sửa và xuất bản đề thi TOEIC Reading (Part 5, 6, 7) lưu trên Microsoft SQL Server."
                action={
                  <Button icon="upload" solid onClick={() => setView('upload')}>
                    Tải đề lên
                  </Button>
                }
              />

              <section aria-label="Tổng quan đề thi" className="grid gap-4 sm:grid-cols-3">
                <Metric
                  label="Tổng số đề thi"
                  value={exams.length}
                  detail="Trong ngân hàng đề thi"
                  icon="files"
                  tone="blue"
                />
                <Metric
                  label="Đã xuất bản"
                  value={publishedCount}
                  detail="Sinh viên có thể thi ngay"
                  icon="circle"
                  tone="green"
                />
                <Metric
                  label="Bản nháp"
                  value={exams.length - publishedCount}
                  detail="Chờ rà soát & xuất bản"
                  icon="clock"
                  tone="amber"
                />
              </section>

              {listError && (
                <div
                  role="alert"
                  className="flex items-center gap-2 rounded-xl border border-[#f2c8c3] bg-[#fff4f2] p-4 text-[#8a3028]"
                >
                  <Icon name="alert" size={18} />
                  <span>{listError}</span>
                </div>
              )}

              <section className={`${panel} overflow-hidden`} aria-labelledby="list-title">
                <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-5">
                  <div>
                    <h2 id="list-title" className="text-[19px] font-bold tracking-[-.025em]">
                      Danh sách đề thi
                    </h2>
                    <p className="mt-1.5 text-toeic-muted">
                      Xem trước, chỉnh sửa câu hỏi và kích hoạt ca thi cho sinh viên.
                    </p>
                  </div>
                  <div className="flex w-full flex-wrap gap-2.5 xl:w-auto">
                    <label className="relative min-w-[170px] flex-1 xl:w-[237px]">
                      <span className="sr-only">Tìm kiếm đề thi</span>
                      <span className="pointer-events-none absolute inset-y-0 left-3 grid place-items-center text-toeic-muted">
                        <Icon name="search" size={17} />
                      </span>
                      <input
                        className={`${field} pl-9`}
                        value={query}
                        placeholder="Tìm kiếm đề thi..."
                        onChange={e => {
                          setQuery(e.target.value)
                          setPage(1)
                        }}
                      />
                    </label>
                    <label className="relative min-w-[174px]">
                      <span className="sr-only">Lọc theo trạng thái</span>
                      <span className="pointer-events-none absolute inset-y-0 left-3 grid place-items-center text-toeic-muted">
                        <Icon name="filter" size={16} />
                      </span>
                      <select
                        value={statusFilter}
                        onChange={e => {
                          setStatusFilter(e.target.value)
                          setPage(1)
                        }}
                        className={`${field} appearance-none pr-8 pl-9`}
                      >
                        <option value="all">Tất cả trạng thái</option>
                        <option value="draft">Nháp</option>
                        <option value="published">Đã xuất bản</option>
                      </select>
                      <span className="pointer-events-none absolute inset-y-0 right-2.5 grid place-items-center text-toeic-muted">
                        <Icon name="down" size={15} />
                      </span>
                    </label>
                  </div>
                </div>

                <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Bảng đề thi">
                  <table className="w-full min-w-[985px] text-left">
                    <thead className="border-y border-line bg-[#f8faff] text-toeic-muted">
                      <tr>
                        {['Tên đề thi', 'Số câu', 'Thời gian', 'Trạng thái', 'Cập nhật', 'Thao tác'].map(
                          (label, i) => (
                            <th
                              key={label}
                              scope="col"
                              className={`py-3.5 font-semibold whitespace-nowrap ${
                                i === 0 ? 'pl-5' : i === 5 ? 'pr-5' : 'pr-3'
                              }`}
                            >
                              {label}
                            </th>
                          ),
                        )}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {loadingList && (
                        <tr>
                          <td colSpan={6} className="p-10 text-center text-toeic-muted">
                            Đang tải danh sách đề thi từ SQL Server…
                          </td>
                        </tr>
                      )}
                      {!loadingList &&
                        shown.map(e => (
                          <tr key={e.id} className="hover:bg-[#fafcff]">
                            <th scope="row" className="py-3.5 pr-4 pl-5">
                              <div className="flex items-center gap-3">
                                <span className="grid size-10 shrink-0 place-items-center rounded-[10px] bg-[#edf3ff] text-brand">
                                  <Icon name="file" size={19} />
                                </span>
                                <div>
                                  <div className="leading-5 font-semibold">{e.title}</div>
                                  <div className="mt-0.5 text-sm font-normal text-toeic-muted">
                                    TOEIC Reading · Tag [{e.student_tag_prefix}] · {e.attempts_count} lượt thi
                                  </div>
                                </div>
                              </div>
                            </th>
                            <td className="pr-3 whitespace-nowrap tabular-nums">
                              {e.total_questions}
                            </td>
                            <td className="pr-3 whitespace-nowrap text-toeic-muted">
                              {e.duration_minutes} phút
                            </td>
                            <td className="pr-3">
                              <Badge published={e.is_published} />
                            </td>
                            <td className="pr-3 whitespace-nowrap text-toeic-muted tabular-nums">
                              {dateLabel(e.updated_at)}
                            </td>
                            <td className="pr-5">
                              <div className="flex items-center gap-1 whitespace-nowrap">
                                <button
                                  aria-label={`Xem ${e.title}`}
                                  onClick={() => void openExam(e.id, 'preview')}
                                  className="inline-flex min-h-11 items-center gap-1.5 rounded-md px-2 font-semibold text-brand hover:bg-[#eaf1ff]"
                                >
                                  <Icon name="eye" size={16} />
                                  Xem
                                </button>
                                <button
                                  aria-label={`Sửa ${e.title}`}
                                  onClick={() => void openExam(e.id, 'edit')}
                                  className="inline-flex min-h-11 items-center gap-1.5 rounded-md px-2 font-semibold text-toeic-muted hover:bg-canvas hover:text-brand"
                                >
                                  <Icon name="edit" size={15} />
                                  Sửa
                                </button>
                                {!e.is_published && (
                                  <button
                                    aria-label={`Xuất bản ${e.title}`}
                                    onClick={() => setModal({ type: 'publish', exam: e })}
                                    className="inline-flex min-h-11 items-center gap-1.5 rounded-md px-2 font-semibold text-brand hover:bg-[#eaf1ff]"
                                  >
                                    <Icon name="send" size={15} />
                                    Xuất bản
                                  </button>
                                )}
                                <button
                                  aria-label={`Xóa ${e.title}`}
                                  onClick={() => setModal({ type: 'delete', exam: e })}
                                  className="inline-flex min-h-11 items-center gap-1 rounded-md px-2 font-semibold text-toeic-muted hover:bg-[#fff4f2] hover:text-[#8a3028]"
                                >
                                  <Icon name="trash" size={15} />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      {!loadingList && !shown.length && (
                        <tr>
                          <td colSpan={6} className="p-10 text-center text-toeic-muted">
                            {exams.length === 0
                              ? 'Chưa có đề thi nào. Hãy chọn "Tải đề lên" để nhập file Word (.docx).'
                              : 'Không tìm thấy đề thi phù hợp.'}
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-3">
                  <p className="text-toeic-muted">
                    Hiển thị {filtered.length ? (currentPage - 1) * 5 + 1 : 0}–
                    {Math.min(currentPage * 5, filtered.length)} / {filtered.length} đề thi
                  </p>
                  <div className="flex gap-1.5">
                    <button
                      aria-label="Trang trước"
                      disabled={currentPage === 1}
                      onClick={() => setPage(currentPage - 1)}
                      className="grid size-11 place-items-center rounded-lg border border-line text-toeic-muted hover:bg-canvas disabled:cursor-not-allowed"
                    >
                      <Icon name="left" size={16} />
                    </button>
                    <span
                      aria-current="page"
                      className="grid size-11 place-items-center rounded-lg border border-[#d8e5fc] bg-[#eaf1ff] font-bold text-brand"
                    >
                      {currentPage}
                    </span>
                    <button
                      aria-label="Trang sau"
                      disabled={currentPage === totalPages}
                      onClick={() => setPage(currentPage + 1)}
                      className="grid size-11 place-items-center rounded-lg border border-line text-toeic-muted hover:bg-canvas disabled:cursor-not-allowed"
                    >
                      <Icon name="right" size={16} />
                    </button>
                  </div>
                </div>
              </section>
            </div>
          )}

          {view === 'upload' && (
            <div className="space-y-6">
              <Heading
                label="NGÂN HÀNG ĐỀ THI"
                title="Tải đề thi lên"
                description="Nhập đề thi TOEIC Reading từ tệp Word (.docx) theo bộ thẻ chuẩn. Hệ thống kiểm tra toàn bộ trước khi lưu vào SQL Server."
              />
              <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
                <section className={`${panel} space-y-5 p-5 sm:p-6`}>
                  <h2 className="text-lg font-bold">Tệp đề thi (.docx)</h2>
                  <div
                    onDragOver={e => {
                      e.preventDefault()
                      setDrag(true)
                    }}
                    onDragLeave={() => setDrag(false)}
                    onDrop={e => {
                      e.preventDefault()
                      setDrag(false)
                      if (e.dataTransfer.files[0]) selectFile(e.dataTransfer.files[0])
                    }}
                    className={`flex flex-col items-center gap-3 rounded-xl border-2 border-dashed px-4 py-9 text-center ${
                      drag ? 'border-brand bg-[#eaf1ff]' : 'border-[#b6c9e5] bg-[#f8faff]'
                    }`}
                  >
                    <span className="grid size-14 place-items-center rounded-2xl bg-[#eaf1ff] text-brand">
                      <Icon name="cloud" size={29} />
                    </span>
                    <p className="text-base font-bold">Kéo và thả tệp .docx vào đây</p>
                    <p className="text-toeic-muted">hoặc chọn tệp từ thiết bị của bạn · Tối đa 20 MB</p>
                    <input
                      ref={picker}
                      type="file"
                      accept=".docx"
                      className="hidden"
                      onChange={e => {
                        if (e.target.files?.[0]) selectFile(e.target.files[0])
                        e.target.value = ''
                      }}
                    />
                    <Button icon="file" disabled={busyUpload} onClick={() => picker.current?.click()}>
                      Chọn tệp
                    </Button>
                  </div>

                  {file && (
                    <div className="flex items-center justify-between gap-3 rounded-lg border border-line px-3 py-1.5">
                      <span className="flex min-w-0 items-center gap-2 font-medium">
                        <Icon name="file" size={18} />
                        <span className="break-all">
                          {file.name} ({(file.size / 1024 / 1024).toFixed(2)} MB)
                        </span>
                      </span>
                      <button
                        aria-label="Bỏ tệp"
                        disabled={busyUpload}
                        className="grid size-11 shrink-0 place-items-center rounded-lg text-toeic-muted hover:bg-canvas"
                        onClick={() => selectFile(null)}
                      >
                        <Icon name="close" size={18} />
                      </button>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-end gap-2">
                    <Button onClick={() => setView('list')}>Về danh sách</Button>
                    <Button
                      solid
                      icon="upload"
                      disabled={!file || busyUpload || uploadResult?.ok === true}
                      onClick={() => void handleUpload()}
                    >
                      {busyUpload ? 'Đang kiểm tra & lưu…' : 'Tải lên'}
                    </Button>
                  </div>

                  {uploadResult &&
                    (!uploadResult.ok ? (
                      <div
                        role="alert"
                        className="rounded-xl border border-[#f2c8c3] bg-[#fff4f2] p-4 text-[#8a3028]"
                      >
                        <h3 className="flex items-center gap-2 font-bold">
                          <Icon name="alert" size={18} />
                          Tải lên không thành công ({uploadResult.errors.length} lỗi)
                        </h3>
                        <ul className="my-3 max-h-64 list-disc space-y-1 overflow-auto pl-6">
                          {uploadResult.errors.map((line, i) => (
                            <li key={i}>{line}</li>
                          ))}
                        </ul>
                        <p className="font-bold">
                          Toàn bộ dữ liệu đã được hủy bỏ — không có bản ghi nào được lưu vào CSDL.
                        </p>
                      </div>
                    ) : (
                      <div
                        role="status"
                        className="space-y-3 rounded-xl border border-[#bde4ce] bg-[#eef9f2] p-4 text-[#14613d]"
                      >
                        <h3 className="flex items-center gap-2 font-bold">
                          <Icon name="circle" size={18} />
                          Tải lên và lưu SQL Server thành công
                        </h3>
                        <p>
                          Đã nhập <strong>{uploadResult.exam.total_questions} câu hỏi</strong> và{' '}
                          <strong>{uploadResult.exam.passage_groups.length} nhóm bài đọc</strong> cho đề{' '}
                          <strong>{uploadResult.exam.title}</strong> (trạng thái Nháp).
                        </p>
                        <Button
                          icon="eye"
                          onClick={() => {
                            setExamDetail(uploadResult.exam)
                            setPart(5)
                            setView('preview')
                          }}
                        >
                          Xem trước đề
                        </Button>
                      </div>
                    ))}
                </section>

                <aside className={`${panel} space-y-4 p-5`}>
                  <h2 className="flex items-center gap-2 text-base font-bold">
                    <Icon name="info" size={19} />
                    Định dạng bộ thẻ chuẩn (MSSV)
                  </h2>
                  <p className="leading-6 text-toeic-muted">
                    Mỗi thẻ bắt đầu bằng mã sinh viên <code>[2386400020_...]</code>. Hỗ trợ ảnh bài đọc nhúng trực tiếp trong khối <code>_P ... _ENDP</code> của Part 6 &amp; Part 7.
                  </p>
                  <pre className="overflow-auto rounded-lg bg-canvas p-3 text-xs leading-6">{`[2386400020_TEST] TOEIC Reading - Test 07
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
[2386400020_PART] 6
[2386400020_SQ]
[2386400020_G] 131-134
[2386400020_P]
  (Ảnh hoặc văn bản bài đọc)
[2386400020_ENDP]
...
[2386400020_ENDG]
[2386400020_ENDPART]
[2386400020_END]`}</pre>
                </aside>
              </div>
            </div>
          )}

          {view === 'preview' && (
            <div>
              {back('list', 'Về danh sách đề thi')}
              {loadingDetail || !examDetail ? (
                <div className={`${panel} p-10 text-center text-toeic-muted`}>
                  Đang tải nội dung đề thi…
                </div>
              ) : (
                <div className="space-y-6">
                  <Heading
                    label="XEM TRƯỚC ĐỀ THI"
                    title={examDetail.title}
                    description={`${examDetail.total_questions} câu hỏi · ${examDetail.duration_minutes} phút · ${examDetail.passage_groups.length} bài đọc (Part 6 & 7)`}
                    action={
                      <div className="flex flex-wrap items-center gap-3">
                        <Badge published={examDetail.is_published} />
                        {!examDetail.is_published ? (
                          <Button
                            solid
                            icon="send"
                            onClick={() => setModal({ type: 'publish', exam: examDetail })}
                          >
                            Xuất bản
                          </Button>
                        ) : (
                          <Button onClick={() => void handleToggleUnpublish(examDetail)}>
                            Chuyển về Nháp
                          </Button>
                        )}
                      </div>
                    }
                  />

                  <div
                    role="tablist"
                    aria-label="Các phần của đề thi"
                    className="flex gap-3 border-b border-line"
                  >
                    {parts.map(p => {
                      const cnt = examDetail.questions.filter(q => q.part_number === p).length
                      return (
                        <button
                          key={p}
                          id={`tab-${p}`}
                          role="tab"
                          aria-selected={part === p}
                          onClick={() => setPart(p)}
                          className={`min-h-12 border-b-2 px-4 font-semibold ${
                            part === p
                              ? 'border-brand text-brand'
                              : 'border-transparent text-toeic-muted hover:text-brand'
                          }`}
                        >
                          Part {p} ({cnt})
                        </button>
                      )
                    })}
                  </div>

                  {part !== 5 && partGroups.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold tracking-wider text-toeic-muted uppercase">
                        Chọn nhóm bài đọc:
                      </span>
                      {partGroups.map(g => (
                        <button
                          key={g.id}
                          type="button"
                          onClick={() => setActiveGroupId(g.id)}
                          className={`min-h-9 rounded-full border px-3 text-xs font-semibold transition-colors ${
                            currentPassage?.id === g.id
                              ? 'border-brand bg-brand text-white'
                              : 'border-line bg-white text-toeic-muted hover:border-[#9eb0cb] hover:text-ink'
                          }`}
                        >
                          Câu {g.group_label}
                        </button>
                      ))}
                    </div>
                  )}

                  <section
                    role="tabpanel"
                    className={`grid items-start gap-5 ${
                      part !== 5 && currentPassage
                        ? 'lg:grid-cols-[minmax(0,2.2fr)_minmax(0,2.8fr)]'
                        : ''
                    }`}
                  >
                    {part !== 5 && currentPassage && (
                      <article className={`${panel} space-y-4 p-5 lg:sticky lg:top-5`}>
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-xs font-bold tracking-[.1em] text-brand">
                            BÀI ĐỌC · CÂU {currentPassage.group_label}
                          </p>
                          <span className="text-xs text-toeic-muted">Nhấn vào ảnh để phóng to</span>
                        </div>
                        {currentPassage.images.length > 0 && (
                          <div className="space-y-3">
                            {currentPassage.images.map((url, idx) => (
                              <button
                                key={url}
                                type="button"
                                onClick={() => setZoomImage(resolveStaticUrl(url))}
                                className="block w-full overflow-hidden rounded-xl border border-line bg-[#fafcff] text-left transition hover:border-brand"
                              >
                                <img
                                  src={resolveStaticUrl(url)}
                                  alt={`Bài đọc ${currentPassage.group_label} - hình ${idx + 1}`}
                                  className="w-full object-contain"
                                />
                              </button>
                            ))}
                          </div>
                        )}
                        {currentPassage.content_text && (
                          <div
                            lang="en"
                            className="whitespace-pre-line leading-7 text-ink"
                          >
                            {currentPassage.content_text}
                          </div>
                        )}
                      </article>
                    )}

                    <div className={`grid gap-4 ${part === 5 ? 'xl:grid-cols-2' : ''}`}>
                      {visibleQuestions.map(q => (
                        <article key={q.id} className={`${panel} space-y-4 p-5`}>
                          <div className="flex items-center justify-between gap-3">
                            <div className="flex items-center gap-2">
                              <h2 className="font-bold text-brand">Câu {q.question_number}</h2>
                              {q.shuffle_answers && (
                                <span className="rounded-full bg-[#edf3ff] px-2 py-0.5 text-[11px] font-semibold text-brand">
                                  Hoán vị đáp án
                                </span>
                              )}
                            </div>
                            <Button icon="edit" onClick={() => openEditQuestion(q)}>
                              Sửa
                            </Button>
                          </div>
                          <p lang="en" className="leading-6 font-semibold">
                            {q.question_text}
                          </p>
                          <ul className="space-y-2">
                            {q.options.map((option, i) => (
                              <li
                                key={option.id}
                                className={`flex items-center gap-2 rounded-lg border px-3 py-2.5 ${
                                  option.is_correct
                                    ? 'border-[#bde4ce] bg-[#eef9f2] font-semibold text-[#14613d]'
                                    : 'border-line text-toeic-muted'
                                }`}
                              >
                                <span className="font-bold">{letters[i] ?? option.option_label}.</span>
                                <span lang="en" className="min-w-0 flex-1 break-words">
                                  {option.content}
                                </span>
                                {option.is_correct && <Icon name="circle" size={17} />}
                              </li>
                            ))}
                          </ul>
                          {q.hint && (
                            <p className="flex items-start gap-2 rounded-lg bg-[#fff6e6] p-3 leading-6 text-[#75501a]">
                              <Icon name="bulb" size={18} />
                              <span>
                                <strong>Gợi ý:</strong> {q.hint}
                              </span>
                            </p>
                          )}
                        </article>
                      ))}
                      {!visibleQuestions.length && (
                        <p className={`${panel} p-8 text-center text-toeic-muted`}>
                          Đề thi này không có câu hỏi trong Part {part}.
                        </p>
                      )}
                    </div>
                  </section>
                </div>
              )}
            </div>
          )}

          {view === 'edit' && (
            <div>
              {back('preview', 'Về trang xem trước')}
              {loadingDetail || !examDetail || !edit ? (
                <div className={`${panel} p-10 text-center text-toeic-muted`}>
                  Đang tải câu hỏi để chỉnh sửa…
                </div>
              ) : (
                <>
                  <Heading
                    label="BIÊN TẬP ĐỀ THI"
                    title="Chỉnh sửa câu hỏi"
                    description={examDetail.title}
                  />
                  <form
                    onSubmit={e => void handleSaveQuestion(e)}
                    className="mt-6 grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_330px]"
                  >
                    <section className={`${panel} space-y-5 p-5 sm:p-6`}>
                      <label className="block space-y-2 font-semibold">
                        <span>Câu hỏi đang chỉnh sửa</span>
                        <select
                          value={edit.id}
                          className={field}
                          onChange={e => {
                            const q = examDetail.questions.find(
                              item => item.id === Number(e.target.value),
                            )
                            if (q) {
                              setEdit(toDraft(q))
                              setPart(q.part_number)
                            }
                          }}
                        >
                          {examDetail.questions.map(q => (
                            <option key={q.id} value={q.id}>
                              Part {q.part_number} · Câu {q.question_number}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="block space-y-2 font-semibold">
                        <span>Nội dung câu hỏi</span>
                        <textarea
                          rows={3}
                          required
                          className={`${field} font-normal`}
                          value={edit.text}
                          onChange={e => setEdit({ ...edit, text: e.target.value })}
                        />
                      </label>

                      <fieldset className="space-y-3">
                        <legend className="mb-2 font-semibold">Các lựa chọn</legend>
                        <p className="text-toeic-muted">Chọn nút tròn cạnh đáp án đúng.</p>
                        {edit.options.map((option, i) => (
                          <div key={i} className="flex items-center gap-2">
                            <label className="flex min-h-11 shrink-0 items-center gap-2 rounded-lg px-2 font-semibold text-brand">
                              <input
                                type="radio"
                                name="correct"
                                aria-label={`Đáp án đúng: ${letters[i]}`}
                                checked={edit.correct === i}
                                onChange={() => setEdit({ ...edit, correct: i })}
                                className="size-4 accent-brand"
                              />
                              {letters[i]}
                            </label>
                            <input
                              aria-label={`Nội dung đáp án ${letters[i]}`}
                              required
                              value={option.content}
                              className={field}
                              onChange={e =>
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
                      </fieldset>

                      <label className="block space-y-2 font-semibold">
                        <span>
                          Gợi ý <span className="font-normal text-toeic-muted">(tùy chọn)</span>
                        </span>
                        <textarea
                          rows={3}
                          className={`${field} font-normal`}
                          value={edit.hint}
                          onChange={e => setEdit({ ...edit, hint: e.target.value })}
                        />
                      </label>

                      <div className="flex justify-end gap-2 border-t border-line pt-4">
                        <Button
                          onClick={() => {
                            setPart(edit.part)
                            setView('preview')
                          }}
                        >
                          Hủy
                        </Button>
                        <Button
                          solid
                          type="submit"
                          icon="check"
                          disabled={
                            savingEdit ||
                            ![edit.text, ...edit.options.map(o => o.content)].every(x => x.trim())
                          }
                        >
                          {savingEdit ? 'Đang lưu…' : 'Lưu'}
                        </Button>
                      </div>
                    </section>

                    <aside className={`${panel} space-y-3 p-5`}>
                      <h2 className="text-lg font-bold">Cài đặt hoán vị</h2>
                      <p className="leading-6 text-toeic-muted">
                        Thiết lập thứ tự câu hỏi và lựa chọn khi sinh viên làm bài trên ứng dụng di động.
                      </p>
                      {(
                        [
                          { key: 'shuffleQuestion', label: 'Hoán vị câu hỏi' },
                          { key: 'shuffleOptions', label: 'Hoán vị đáp án' },
                        ] as const
                      ).map(item => (
                        <label
                          key={item.key}
                          className="flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-lg border border-line px-3 font-semibold"
                        >
                          <span>{item.label}</span>
                          <input
                            type="checkbox"
                            role="switch"
                            checked={edit[item.key]}
                            onChange={e => setEdit({ ...edit, [item.key]: e.target.checked })}
                            className="relative h-6 w-11 shrink-0 cursor-pointer appearance-none rounded-full border border-[#9aabc4] bg-[#dae3ef] before:absolute before:top-[3px] before:left-[3px] before:size-4 before:rounded-full before:bg-white checked:border-brand checked:bg-brand checked:before:translate-x-5"
                          />
                        </label>
                      ))}
                    </aside>
                  </form>
                </>
              )}
            </div>
          )}

          {view === 'stats' && (
            <div className="space-y-6">
              <Heading
                label="BÁO CÁO KẾT QUẢ"
                title="Thống kê đề thi"
                description="Theo dõi số lượt làm bài, điểm trung bình và Top 10 câu hỏi nhiều sinh viên làm sai nhất."
              />

              <div className={`${panel} p-5`}>
                <label className="block max-w-lg space-y-2 font-semibold">
                  <span>Chọn đề thi</span>
                  <select
                    className={field}
                    value={statsExamId ?? ''}
                    onChange={e => setStatsExamId(Number(e.target.value))}
                  >
                    {exams.map(e => (
                      <option key={e.id} value={e.id}>
                        {e.title}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <section aria-label="Tổng quan kết quả" className="grid gap-4 sm:grid-cols-2">
                <Metric
                  label="Số lượt làm bài"
                  value={statsData ? numberLabel(statsData.attempts_count) : '0'}
                  detail="Lượt sinh viên đã nộp bài"
                  icon="users"
                  tone="blue"
                />
                <Metric
                  label="Điểm trung bình"
                  value={
                    statsData && statsData.attempts_count > 0
                      ? `${statsData.avg_toeic_score} / 495`
                      : '—'
                  }
                  detail={
                    statsData && statsData.attempts_count > 0
                      ? `Trung bình ${statsData.avg_correct_count} câu đúng / lượt`
                      : 'Thang điểm TOEIC Reading'
                  }
                  icon="chart"
                  tone="green"
                />
              </section>

              <section className={`${panel} overflow-hidden`}>
                <div className="p-5">
                  <h2 className="text-lg font-bold">Top 10 câu bị làm sai nhiều nhất</h2>
                  <p className="mt-1.5 text-toeic-muted">
                    Xếp theo số lượt trả lời sai (bao gồm bỏ qua) từ dữ liệu thực tế trên SQL Server
                  </p>
                </div>
                <div
                  className="overflow-x-auto"
                  role="region"
                  aria-label="Bảng thống kê câu sai"
                  tabIndex={0}
                >
                  <table className="w-full min-w-[680px] text-left">
                    <thead className="border-y border-line bg-[#f8faff] text-toeic-muted">
                      <tr>
                        {['Hạng', 'Câu hỏi', 'Phần thi', 'Lượt sai', 'Tỷ lệ sai'].map(label => (
                          <th key={label} scope="col" className="px-5 py-3 font-semibold">
                            {label}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {loadingStats && (
                        <tr>
                          <td colSpan={5} className="p-10 text-center text-toeic-muted">
                            Đang tải dữ liệu thống kê…
                          </td>
                        </tr>
                      )}
                      {!loadingStats &&
                        statsData &&
                        statsData.top_wrong_questions.map(q => (
                          <tr key={q.question_id}>
                            <td className="px-5 py-3 font-semibold text-toeic-muted">{q.rank}</td>
                            <th scope="row" className="px-5 py-3 font-semibold">
                              <div>Câu {q.question_number}</div>
                              <div className="mt-0.5 max-w-md truncate text-xs font-normal text-toeic-muted">
                                {q.question_text}
                              </div>
                            </th>
                            <td className="px-5">Part {q.part_number}</td>
                            <td className="px-5 tabular-nums">
                              {q.wrong_count} / {q.total_attempts}
                            </td>
                            <td className="px-5">
                              <div className="flex items-center gap-2.5">
                                <div
                                  className="h-2 w-24 overflow-hidden rounded-full bg-[#eaf1ff]"
                                  aria-hidden="true"
                                >
                                  <div
                                    className="h-full rounded-full bg-brand"
                                    style={{ width: `${q.wrong_rate}%` }}
                                  />
                                </div>
                                <span className="font-semibold text-brand tabular-nums">
                                  {q.wrong_rate}%
                                </span>
                              </div>
                            </td>
                          </tr>
                        ))}
                      {!loadingStats &&
                        (!statsData || statsData.top_wrong_questions.length === 0) && (
                          <tr>
                            <td colSpan={5} className="p-10 text-center text-toeic-muted">
                              Chưa có lượt làm bài cho đề thi này.
                            </td>
                          </tr>
                        )}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          )}
        </main>
      </div>

      {modal && modal !== 'help' && modal.type === 'publish' && (
        <Modal title="Xác nhận xuất bản đề thi" onClose={() => setModal(null)}>
          <p className="leading-6 text-toeic-muted">
            Bạn có muốn xuất bản đề <strong className="text-ink">{modal.exam.title}</strong>? Khi
            xuất bản, đề thi sẽ hiển thị ngay trên ứng dụng di động Flutter để sinh viên bắt đầu làm
            bài.
          </p>
          <div className="mt-6 flex justify-end gap-2">
            <Button onClick={() => setModal(null)}>Hủy</Button>
            <Button solid icon="send" onClick={() => void handleConfirmPublish()}>
              Xuất bản
            </Button>
          </div>
        </Modal>
      )}

      {modal && modal !== 'help' && modal.type === 'delete' && (
        <Modal title="Xác nhận xóa đề thi" onClose={() => setModal(null)}>
          <p className="leading-6 text-toeic-muted">
            Bạn có chắc chắn muốn xóa đề <strong className="text-ink">{modal.exam.title}</strong>?
            Toàn bộ câu hỏi, bài đọc và lịch sử thi của đề này sẽ bị xóa khỏi SQL Server.
          </p>
          <div className="mt-6 flex justify-end gap-2">
            <Button onClick={() => setModal(null)}>Hủy</Button>
            <Button danger icon="trash" onClick={() => void handleConfirmDelete()}>
              Xóa đề thi
            </Button>
          </div>
        </Modal>
      )}

      {modal === 'help' && (
        <Modal title="Hướng dẫn sử dụng" onClose={() => setModal(null)}>
          <ol className="list-decimal space-y-2 pl-5 leading-6 text-toeic-muted">
            <li>
              Vào mục <strong>Upload đề</strong> để tải tệp Word <code>.docx</code> đã gắn bộ thẻ{' '}
              <code>[2386400020_...]</code>.
            </li>
            <li>
              Chọn <strong>Xem</strong> hoặc <strong>Sửa</strong> để rà soát lỗi chính tả, kiểm tra
              ảnh bài đọc Part 6–7 và tùy chỉnh hoán vị.
            </li>
            <li>
              Nhấn <strong>Xuất bản</strong> để kích hoạt ca thi cho ứng dụng di động sinh viên, và
              theo dõi kết quả trong mục <strong>Thống kê</strong>.
            </li>
          </ol>
          <div className="mt-6 flex justify-end">
            <Button
              solid
              onClick={() => {
                setModal(null)
                setView('upload')
              }}
            >
              Đến trang tải đề
            </Button>
          </div>
        </Modal>
      )}

      {zoomImage && (
        <div
          role="dialog"
          aria-label="Phóng to ảnh bài đọc"
          onClick={() => setZoomImage(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#13233ecc] p-4"
        >
          <div
            className="relative max-h-[92vh] max-w-4xl overflow-auto rounded-2xl bg-white p-3 shadow-2xl"
            onClick={e => e.stopPropagation()}
          >
            <button
              type="button"
              aria-label="Đóng ảnh"
              onClick={() => setZoomImage(null)}
              className="absolute top-3 right-3 grid size-10 place-items-center rounded-full bg-white/95 text-ink shadow hover:bg-canvas"
            >
              <Icon name="close" />
            </button>
            <img src={zoomImage} alt="Ảnh bài đọc phóng to" className="w-full object-contain" />
          </div>
        </div>
      )}

      {notice && (
        <div
          role="status"
          className="fixed right-4 bottom-4 z-10 flex max-w-[calc(100%-32px)] items-center gap-3 rounded-xl border border-[#bde4ce] bg-[#eef9f2] px-4 py-2 font-semibold text-[#14613d] shadow-lg sm:right-8 sm:bottom-8"
        >
          <Icon name="circle" />
          <span>{notice}</span>
          <button
            aria-label="Đóng thông báo"
            onClick={() => setNotice('')}
            className="grid size-11 shrink-0 place-items-center rounded-lg hover:bg-[#dff2e7]"
          >
            <Icon name="close" size={17} />
          </button>
        </div>
      )}
    </div>
  )
}
