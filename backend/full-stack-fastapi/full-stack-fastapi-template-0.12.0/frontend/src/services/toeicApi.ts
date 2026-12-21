export type Part = 5 | 6 | 7

export interface AnswerOptionDto {
  id: number
  option_label: string
  content: string
  is_correct: boolean
  order_index: number
}

export interface PassageGroupDto {
  id: number
  part_number: Part
  group_label: string
  order_index: number
  title: string | null
  content_text: string | null
  images: string[]
}

export interface QuestionDetailDto {
  id: number
  part_number: Part
  passage_group_id: number | null
  question_number: number
  question_text: string
  hint: string | null
  shuffle_question: boolean
  shuffle_answers: boolean
  order_index: number
  options: AnswerOptionDto[]
}

export interface ExamPartDto {
  id: number
  part_number: Part
  shuffle_questions: boolean
}

export interface ExamSummaryDto {
  id: number
  title: string
  student_tag_prefix: string
  duration_minutes: number
  total_questions: number
  is_published: boolean
  source_filename: string | null
  created_at: string
  updated_at: string
  attempts_count: number
  avg_toeic_score: number
  avg_correct_count: number
}

export interface ExamDetailDto extends ExamSummaryDto {
  parts: ExamPartDto[]
  passage_groups: PassageGroupDto[]
  questions: QuestionDetailDto[]
}

export interface WrongQuestionStatDto {
  rank: number
  question_id: number
  question_number: number
  part_number: Part
  question_text: string
  wrong_count: number
  total_attempts: number
  wrong_rate: number
}

export interface ExamStatsDto {
  exam_id: number
  exam_title: string
  attempts_count: number
  avg_toeic_score: number
  avg_correct_count: number
  top_wrong_questions: WrongQuestionStatDto[]
}

const API_HOST = (import.meta.env.VITE_API_URL as string | undefined)?.replace(
  /\/+$/,
  "",
)
const API_BASE = `${API_HOST ?? ""}/api/v1`

export function resolveStaticUrl(path: string): string {
  if (path.startsWith("http://") || path.startsWith("https://")) return path
  return `${API_HOST ?? ""}${path.startsWith("/") ? path : `/${path}`}`
}

async function handleJson<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let msg = `Lỗi máy chủ (${res.status})`
    try {
      const data = await res.json()
      if (typeof data?.detail === "string") msg = data.detail
    } catch {
      // ignore
    }
    throw new Error(msg)
  }
  return res.json() as Promise<T>
}

export async function fetchExams(): Promise<ExamSummaryDto[]> {
  const res = await fetch(`${API_BASE}/exams/`)
  return handleJson<ExamSummaryDto[]>(res)
}

export async function fetchExamDetail(examId: number): Promise<ExamDetailDto> {
  const res = await fetch(`${API_BASE}/exams/${examId}`)
  return handleJson<ExamDetailDto>(res)
}

export async function importExamFile(
  file: File,
): Promise<{ ok: true; exam: ExamDetailDto } | { ok: false; errors: string[] }> {
  const form = new FormData()
  form.append("file", file)
  const res = await fetch(`${API_BASE}/exams/import`, {
    method: "POST",
    body: form,
  })
  const data = await res.json().catch(() => null)
  if (!res.ok) {
    const errors: string[] = Array.isArray(data?.errors)
      ? data.errors
      : [data?.detail || `Tải lên thất bại (HTTP ${res.status}).`]
    return { ok: false, errors }
  }
  return { ok: true, exam: data as ExamDetailDto }
}

export async function publishExamApi(examId: number): Promise<ExamSummaryDto> {
  const res = await fetch(`${API_BASE}/exams/${examId}/publish`, {
    method: "POST",
  })
  return handleJson<ExamSummaryDto>(res)
}

export async function updateExamApi(
  examId: number,
  payload: { title?: string; duration_minutes?: number; is_published?: boolean },
): Promise<ExamSummaryDto> {
  const res = await fetch(`${API_BASE}/exams/${examId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  })
  return handleJson<ExamSummaryDto>(res)
}

export async function deleteExamApi(examId: number): Promise<void> {
  const res = await fetch(`${API_BASE}/exams/${examId}`, {
    method: "DELETE",
  })
  await handleJson(res)
}

export async function updateQuestionApi(
  questionId: number,
  payload: {
    question_text: string
    hint: string
    shuffle_question: boolean
    shuffle_answers: boolean
    options: { id?: number; content: string; is_correct: boolean }[]
  },
): Promise<QuestionDetailDto> {
  const res = await fetch(`${API_BASE}/exams/questions/${questionId}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  })
  return handleJson<QuestionDetailDto>(res)
}

export async function fetchExamStats(examId: number): Promise<ExamStatsDto> {
  const res = await fetch(`${API_BASE}/exams/${examId}/stats`)
  return handleJson<ExamStatsDto>(res)
}
