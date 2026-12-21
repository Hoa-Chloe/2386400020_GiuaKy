from __future__ import annotations

import random

from fastapi import APIRouter, HTTPException
from sqlmodel import Session, col, select

from app.api.deps import SessionDep
from app.models import (
    AnswerOption,
    AnswerOptionOut,
    AttemptAnswer,
    AttemptDetailOut,
    AttemptReviewQuestionOut,
    AttemptSummaryOut,
    Exam,
    ExamAttempt,
    ExamPart,
    PassageGroup,
    PassageGroupOut,
    PassageImage,
    Question,
    StudentExamOut,
    StudentExamTakeOut,
    StudentOptionOut,
    StudentQuestionOut,
    SubmitExamIn,
    get_datetime_utc,
)

router = APIRouter(prefix="/student", tags=["student"])

OPTION_LABELS = ["A", "B", "C", "D"]


def compute_toeic_reading_score(correct: int, total: int) -> int:
    """Convert raw Reading score into standard TOEIC Reading scale (5–495, step 5)."""
    if total <= 0 or correct <= 0:
        return 5
    ratio = min(1.0, max(0.0, correct / total))
    scaled = round((ratio * 495) / 5) * 5
    return max(5, min(495, scaled))


def _load_passages(session: Session, exam_id: int) -> list[PassageGroupOut]:
    groups = session.exec(
        select(PassageGroup)
        .where(PassageGroup.exam_id == exam_id)
        .order_by(col(PassageGroup.order_index), col(PassageGroup.id))
    ).all()
    group_ids = [g.id for g in groups if g.id is not None]
    imgs_by_group: dict[int, list[str]] = {gid: [] for gid in group_ids}
    if group_ids:
        imgs = session.exec(
            select(PassageImage)
            .where(col(PassageImage.passage_group_id).in_(group_ids))
            .order_by(col(PassageImage.order_index), col(PassageImage.id))
        ).all()
        for img in imgs:
            imgs_by_group.setdefault(img.passage_group_id, []).append(img.image_url)
    return [
        PassageGroupOut(
            id=g.id or 0,
            part_number=g.part_number,
            group_label=g.group_label,
            order_index=g.order_index,
            title=g.title,
            content_text=g.content_text,
            images=imgs_by_group.get(g.id or 0, []),
        )
        for g in groups
    ]


@router.get("/exams", response_model=list[StudentExamOut])
def list_published_exams(session: SessionDep) -> list[StudentExamOut]:
    exams = session.exec(
        select(Exam)
        .where(Exam.is_published == True)  # noqa: E712
        .order_by(col(Exam.updated_at).desc(), col(Exam.id).desc())
    ).all()
    return [
        StudentExamOut(
            id=e.id or 0,
            title=e.title,
            duration_minutes=e.duration_minutes,
            total_questions=e.total_questions,
            updated_at=e.updated_at,
        )
        for e in exams
    ]


@router.get("/exams/{exam_id}/take", response_model=StudentExamTakeOut)
def take_exam(session: SessionDep, exam_id: int) -> StudentExamTakeOut:
    exam = session.get(Exam, exam_id)
    if not exam or not exam.is_published:
        raise HTTPException(
            status_code=404, detail="Đề thi không tồn tại hoặc chưa được xuất bản."
        )

    passages = _load_passages(session, exam_id)
    parts = session.exec(select(ExamPart).where(ExamPart.exam_id == exam_id)).all()
    part_shuffle_map = {p.part_number: p.shuffle_questions for p in parts}

    questions = session.exec(
        select(Question)
        .where(Question.exam_id == exam_id)
        .order_by(
            col(Question.part_number),
            col(Question.order_index),
            col(Question.question_number),
        )
    ).all()

    q_ids = [q.id for q in questions if q.id is not None]
    opts_by_q: dict[int, list[AnswerOption]] = {qid: [] for qid in q_ids}
    if q_ids:
        opts = session.exec(
            select(AnswerOption)
            .where(col(AnswerOption.question_id).in_(q_ids))
            .order_by(col(AnswerOption.order_index), col(AnswerOption.id))
        ).all()
        for opt in opts:
            opts_by_q.setdefault(opt.question_id, []).append(opt)

    # Group by part so Part 5 can shuffle independent questions when _SQ = 1,
    # while Part 6 & Part 7 keep questions grouped under their passages
    ordered_questions: list[Question] = []
    for part_num in (5, 6, 7):
        part_qs = [q for q in questions if q.part_number == part_num]
        if part_num == 5 and (
            part_shuffle_map.get(5, False)
            or any(q.shuffle_question for q in part_qs)
        ):
            shuffleable_indices = [
                idx
                for idx, q in enumerate(part_qs)
                if q.shuffle_question or part_shuffle_map.get(5, False)
            ]
            pool = [part_qs[i] for i in shuffleable_indices]
            random.shuffle(pool)
            for idx, q_item in zip(shuffleable_indices, pool, strict=True):
                part_qs[idx] = q_item
        ordered_questions.extend(part_qs)

    out_questions: list[StudentQuestionOut] = []
    for idx, q in enumerate(ordered_questions):
        assert q.id is not None
        q_opts = list(opts_by_q.get(q.id, []))
        if q.shuffle_answers:
            random.shuffle(q_opts)
        out_options = [
            StudentOptionOut(
                id=opt.id or 0,
                option_label=OPTION_LABELS[o_i] if o_i < 4 else opt.option_label,
                content=opt.content,
            )
            for o_i, opt in enumerate(q_opts)
        ]
        out_questions.append(
            StudentQuestionOut(
                id=q.id,
                part_number=q.part_number,
                passage_group_id=q.passage_group_id,
                question_number=(101 + idx)
                if q.part_number == 5
                else q.question_number,
                question_text=q.question_text,
                options=out_options,
            )
        )

    return StudentExamTakeOut(
        id=exam.id or 0,
        title=exam.title,
        duration_minutes=exam.duration_minutes,
        total_questions=len(out_questions),
        passage_groups=passages,
        questions=out_questions,
    )


def _build_attempt_detail(session: Session, attempt: ExamAttempt) -> AttemptDetailOut:
    assert attempt.id is not None
    exam = session.get(Exam, attempt.exam_id)
    exam_title = exam.title if exam else f"Đề thi #{attempt.exam_id}"

    passages = _load_passages(session, attempt.exam_id)
    questions = session.exec(
        select(Question)
        .where(Question.exam_id == attempt.exam_id)
        .order_by(col(Question.question_number), col(Question.order_index))
    ).all()

    q_ids = [q.id for q in questions if q.id is not None]
    opts_by_q: dict[int, list[AnswerOption]] = {qid: [] for qid in q_ids}
    if q_ids:
        opts = session.exec(
            select(AnswerOption)
            .where(col(AnswerOption.question_id).in_(q_ids))
            .order_by(col(AnswerOption.order_index), col(AnswerOption.id))
        ).all()
        for o in opts:
            opts_by_q.setdefault(o.question_id, []).append(o)

    ans_rows = session.exec(
        select(AttemptAnswer).where(AttemptAnswer.attempt_id == attempt.id)
    ).all()
    ans_by_q = {a.question_id: a for a in ans_rows}

    review_questions: list[AttemptReviewQuestionOut] = []
    for q in questions:
        assert q.id is not None
        q_opts = opts_by_q.get(q.id, [])
        correct_opt = next((o for o in q_opts if o.is_correct), None)
        ans = ans_by_q.get(q.id)
        review_questions.append(
            AttemptReviewQuestionOut(
                question_id=q.id,
                part_number=q.part_number,
                passage_group_id=q.passage_group_id,
                question_number=q.question_number,
                question_text=q.question_text,
                hint=q.hint,
                selected_option_id=ans.selected_option_id if ans else None,
                correct_option_id=correct_opt.id
                if correct_opt and correct_opt.id
                else 0,
                is_correct=ans.is_correct if ans else False,
                options=[
                    AnswerOptionOut(
                        id=o.id or 0,
                        option_label=o.option_label,
                        content=o.content,
                        is_correct=o.is_correct,
                        order_index=o.order_index,
                    )
                    for o in q_opts
                ],
            )
        )

    return AttemptDetailOut(
        id=attempt.id,
        exam_id=attempt.exam_id,
        exam_title=exam_title,
        student_name=attempt.student_name,
        submitted_at=attempt.submitted_at,
        elapsed_seconds=attempt.elapsed_seconds,
        auto_submitted=attempt.auto_submitted,
        total_questions=attempt.total_questions,
        correct_count=attempt.correct_count,
        wrong_count=attempt.wrong_count,
        skipped_count=attempt.skipped_count,
        toeic_score=attempt.toeic_score,
        passage_groups=passages,
        questions=review_questions,
    )


@router.post("/exams/{exam_id}/submit", response_model=AttemptDetailOut)
def submit_exam(
    session: SessionDep, exam_id: int, payload: SubmitExamIn
) -> AttemptDetailOut:
    exam = session.get(Exam, exam_id)
    if not exam or not exam.is_published:
        raise HTTPException(
            status_code=404, detail="Đề thi không tồn tại hoặc chưa được xuất bản."
        )

    questions = session.exec(
        select(Question)
        .where(Question.exam_id == exam_id)
        .order_by(col(Question.question_number))
    ).all()
    q_ids = [q.id for q in questions if q.id is not None]

    opts = session.exec(
        select(AnswerOption).where(col(AnswerOption.question_id).in_(q_ids))
    ).all()
    valid_opt_by_q: dict[int, set[int]] = {qid: set() for qid in q_ids}
    correct_opt_by_q: dict[int, int] = {}
    for o in opts:
        if o.id is not None:
            valid_opt_by_q.setdefault(o.question_id, set()).add(o.id)
            if o.is_correct:
                correct_opt_by_q[o.question_id] = o.id

    submitted_map: dict[int, int | None] = {
        a.question_id: a.selected_option_id for a in payload.answers
    }

    correct_count = 0
    wrong_count = 0
    skipped_count = 0
    now = get_datetime_utc()

    attempt = ExamAttempt(
        exam_id=exam_id,
        student_name=payload.student_name.strip() or "Sinh viên 2386400020",
        started_at=now,
        submitted_at=now,
        elapsed_seconds=max(0, payload.elapsed_seconds),
        auto_submitted=payload.auto_submitted,
        total_questions=len(questions),
    )
    session.add(attempt)
    session.flush()
    assert attempt.id is not None

    for q in questions:
        assert q.id is not None
        sel_id = submitted_map.get(q.id)
        if sel_id is not None and sel_id not in valid_opt_by_q.get(q.id, set()):
            sel_id = None

        if sel_id is None:
            skipped_count += 1
            is_right = False
        elif sel_id == correct_opt_by_q.get(q.id):
            correct_count += 1
            is_right = True
        else:
            wrong_count += 1
            is_right = False

        session.add(
            AttemptAnswer(
                attempt_id=attempt.id,
                question_id=q.id,
                selected_option_id=sel_id,
                is_correct=is_right,
            )
        )

    attempt.correct_count = correct_count
    attempt.wrong_count = wrong_count
    attempt.skipped_count = skipped_count
    attempt.toeic_score = compute_toeic_reading_score(correct_count, len(questions))
    session.add(attempt)
    session.commit()
    session.refresh(attempt)

    return _build_attempt_detail(session, attempt)


@router.get("/attempts", response_model=list[AttemptSummaryOut])
def list_attempts(session: SessionDep) -> list[AttemptSummaryOut]:
    attempts = session.exec(
        select(ExamAttempt).order_by(
            col(ExamAttempt.submitted_at).desc(), col(ExamAttempt.id).desc()
        )
    ).all()
    exam_ids = list({a.exam_id for a in attempts})
    exam_map: dict[int, str] = {}
    if exam_ids:
        exams = session.exec(select(Exam).where(col(Exam.id).in_(exam_ids))).all()
        exam_map = {e.id: e.title for e in exams if e.id is not None}

    return [
        AttemptSummaryOut(
            id=a.id or 0,
            exam_id=a.exam_id,
            exam_title=exam_map.get(a.exam_id, f"Đề thi #{a.exam_id}"),
            student_name=a.student_name,
            submitted_at=a.submitted_at,
            elapsed_seconds=a.elapsed_seconds,
            auto_submitted=a.auto_submitted,
            total_questions=a.total_questions,
            correct_count=a.correct_count,
            wrong_count=a.wrong_count,
            skipped_count=a.skipped_count,
            toeic_score=a.toeic_score,
        )
        for a in attempts
    ]


@router.get("/attempts/{attempt_id}", response_model=AttemptDetailOut)
def get_attempt_detail(session: SessionDep, attempt_id: int) -> AttemptDetailOut:
    attempt = session.get(ExamAttempt, attempt_id)
    if not attempt:
        raise HTTPException(status_code=404, detail="Không tìm thấy lịch sử làm bài.")
    return _build_attempt_detail(session, attempt)
