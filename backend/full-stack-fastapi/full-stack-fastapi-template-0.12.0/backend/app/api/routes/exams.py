from __future__ import annotations

import shutil
from pathlib import Path
from typing import Any, Literal

from fastapi import APIRouter, File, HTTPException, Query, UploadFile, status
from fastapi.responses import JSONResponse
from sqlmodel import Session, col, func, select

from app.api.deps import SessionDep
from app.core.config import settings
from app.models import (
    AnswerOption,
    AnswerOptionOut,
    AttemptAnswer,
    Exam,
    ExamAttempt,
    ExamDetailOut,
    ExamPart,
    ExamPartOut,
    ExamStatsOut,
    ExamSummaryOut,
    ExamUpdateIn,
    Message,
    PassageGroup,
    PassageGroupOut,
    PassageImage,
    PassageUpdateIn,
    Question,
    QuestionDetailOut,
    QuestionUpdateIn,
    WrongQuestionStatOut,
    get_datetime_utc,
)
from app.services.docx_parser import DocxValidationError, parse_toeic_docx

router = APIRouter(prefix="/exams", tags=["exams"])

MAX_UPLOAD_BYTES = 20 * 1024 * 1024  # 20 MB (supports high-res passage images)
OPTION_LABELS = ["A", "B", "C", "D"]


def _build_exam_summary(session: Session, exam: Exam) -> ExamSummaryOut:
    assert exam.id is not None
    attempts = session.exec(
        select(ExamAttempt).where(ExamAttempt.exam_id == exam.id)
    ).all()
    attempts_count = len(attempts)
    avg_toeic = (
        round(sum(a.toeic_score for a in attempts) / attempts_count)
        if attempts_count
        else 0
    )
    avg_correct = (
        round(sum(a.correct_count for a in attempts) / attempts_count, 1)
        if attempts_count
        else 0.0
    )
    return ExamSummaryOut(
        id=exam.id,
        title=exam.title,
        student_tag_prefix=exam.student_tag_prefix,
        duration_minutes=exam.duration_minutes,
        total_questions=exam.total_questions,
        is_published=exam.is_published,
        source_filename=exam.source_filename,
        created_at=exam.created_at,
        updated_at=exam.updated_at,
        attempts_count=attempts_count,
        avg_toeic_score=avg_toeic,
        avg_correct_count=avg_correct,
    )


def _build_exam_detail(session: Session, exam: Exam) -> ExamDetailOut:
    assert exam.id is not None
    summary = _build_exam_summary(session, exam)

    parts = session.exec(
        select(ExamPart)
        .where(ExamPart.exam_id == exam.id)
        .order_by(col(ExamPart.part_number))
    ).all()

    groups = session.exec(
        select(PassageGroup)
        .where(PassageGroup.exam_id == exam.id)
        .order_by(col(PassageGroup.order_index), col(PassageGroup.id))
    ).all()

    group_ids = [g.id for g in groups if g.id is not None]
    images_by_group: dict[int, list[str]] = {gid: [] for gid in group_ids}
    if group_ids:
        imgs = session.exec(
            select(PassageImage)
            .where(col(PassageImage.passage_group_id).in_(group_ids))
            .order_by(col(PassageImage.order_index), col(PassageImage.id))
        ).all()
        for img in imgs:
            images_by_group.setdefault(img.passage_group_id, []).append(img.image_url)

    questions = session.exec(
        select(Question)
        .where(Question.exam_id == exam.id)
        .order_by(col(Question.question_number), col(Question.order_index))
    ).all()

    q_ids = [q.id for q in questions if q.id is not None]
    options_by_q: dict[int, list[AnswerOptionOut]] = {qid: [] for qid in q_ids}
    if q_ids:
        opts = session.exec(
            select(AnswerOption)
            .where(col(AnswerOption.question_id).in_(q_ids))
            .order_by(col(AnswerOption.order_index), col(AnswerOption.id))
        ).all()
        for opt in opts:
            assert opt.id is not None
            options_by_q.setdefault(opt.question_id, []).append(
                AnswerOptionOut(
                    id=opt.id,
                    option_label=opt.option_label,
                    content=opt.content,
                    is_correct=opt.is_correct,
                    order_index=opt.order_index,
                )
            )

    return ExamDetailOut(
        **summary.model_dump(),
        parts=[
            ExamPartOut(
                id=p.id or 0,
                part_number=p.part_number,
                shuffle_questions=p.shuffle_questions,
            )
            for p in parts
        ],
        passage_groups=[
            PassageGroupOut(
                id=g.id or 0,
                part_number=g.part_number,
                group_label=g.group_label,
                order_index=g.order_index,
                title=g.title,
                content_text=g.content_text,
                images=images_by_group.get(g.id or 0, []),
            )
            for g in groups
        ],
        questions=[
            QuestionDetailOut(
                id=q.id or 0,
                part_number=q.part_number,
                passage_group_id=q.passage_group_id,
                question_number=q.question_number,
                question_text=q.question_text,
                hint=q.hint,
                shuffle_question=q.shuffle_question,
                shuffle_answers=q.shuffle_answers,
                order_index=q.order_index,
                options=options_by_q.get(q.id or 0, []),
            )
            for q in questions
        ],
    )


@router.get("/", response_model=list[ExamSummaryOut])
def list_exams(
    session: SessionDep,
    q: str | None = Query(default=None),
    status_filter: Literal["all", "draft", "published"] = Query(
        default="all", alias="status"
    ),
) -> list[ExamSummaryOut]:
    stmt = select(Exam).order_by(col(Exam.updated_at).desc(), col(Exam.id).desc())
    if status_filter == "published":
        stmt = stmt.where(Exam.is_published == True)  # noqa: E712
    elif status_filter == "draft":
        stmt = stmt.where(Exam.is_published == False)  # noqa: E712
    exams = session.exec(stmt).all()
    if q and q.strip():
        needle = q.strip().lower()
        exams = [e for e in exams if needle in e.title.lower()]
    return [_build_exam_summary(session, e) for e in exams]


@router.post(
    "/import", response_model=ExamDetailOut, status_code=status.HTTP_201_CREATED
)
async def import_exam_docx(
    session: SessionDep,
    file: UploadFile = File(...),
) -> Any:
    filename = file.filename or "exam.docx"
    if not filename.lower().endswith(".docx"):
        return JSONResponse(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            content={
                "detail": "Tệp không đúng định dạng.",
                "errors": ["Tệp không đúng định dạng. Chỉ hỗ trợ tệp Word (.docx)."],
            },
        )

    raw = await file.read()
    if len(raw) == 0:
        return JSONResponse(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            content={
                "detail": "Tệp rỗng.",
                "errors": ["Tệp tải lên bị trống."],
            },
        )
    if len(raw) > MAX_UPLOAD_BYTES:
        return JSONResponse(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            content={
                "detail": "Tệp vượt quá dung lượng cho phép.",
                "errors": ["Tệp vượt quá giới hạn 20 MB."],
            },
        )

    # Strict validation BEFORE writing anything to PostgreSQL or disk
    try:
        parsed = parse_toeic_docx(raw)
    except DocxValidationError as exc:
        return JSONResponse(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            content={
                "detail": "Tệp đề thi không đúng định dạng yêu cầu. Không có dữ liệu nào được lưu.",
                "errors": exc.errors,
            },
        )

    exam_upload_dir: Path | None = None
    try:
        now = get_datetime_utc()
        exam = Exam(
            title=parsed.title,
            student_tag_prefix=parsed.student_tag_prefix,
            duration_minutes=parsed.duration_minutes,
            total_questions=len(parsed.questions),
            is_published=False,
            source_filename=filename,
            created_at=now,
            updated_at=now,
        )
        session.add(exam)
        session.flush()
        assert exam.id is not None

        for part in parsed.parts:
            session.add(
                ExamPart(
                    exam_id=exam.id,
                    part_number=part.part_number,
                    shuffle_questions=part.shuffle_questions,
                )
            )

        exam_upload_dir = settings.UPLOAD_DIR / f"exam_{exam.id}"
        db_group_ids: list[int] = []
        img_counter = 0

        for g_idx, grp in enumerate(parsed.passage_groups):
            db_grp = PassageGroup(
                exam_id=exam.id,
                part_number=grp.part_number,
                group_label=grp.group_label,
                order_index=g_idx,
                title=f"Questions {grp.group_label}",
                content_text="\n".join(grp.text_lines) if grp.text_lines else None,
            )
            session.add(db_grp)
            session.flush()
            assert db_grp.id is not None
            db_group_ids.append(db_grp.id)

            if grp.images:
                exam_upload_dir.mkdir(parents=True, exist_ok=True)
                for i_idx, img in enumerate(grp.images):
                    img_counter += 1
                    img_name = (
                        f"p{grp.part_number}_g{g_idx + 1}_{img_counter:02d}{img.ext}"
                    )
                    (exam_upload_dir / img_name).write_bytes(img.data)
                    session.add(
                        PassageImage(
                            passage_group_id=db_grp.id,
                            image_url=f"/static/uploads/exam_{exam.id}/{img_name}",
                            order_index=i_idx,
                        )
                    )

        for q_idx, pq in enumerate(parsed.questions):
            pg_id = (
                db_group_ids[pq.passage_group_index]
                if pq.passage_group_index is not None
                else None
            )
            db_q = Question(
                exam_id=exam.id,
                part_number=pq.part_number,
                passage_group_id=pg_id,
                question_number=pq.question_number,
                question_text=pq.question_text,
                hint=pq.hint,
                shuffle_question=pq.shuffle_question,
                shuffle_answers=pq.shuffle_answers,
                order_index=q_idx,
            )
            session.add(db_q)
            session.flush()
            assert db_q.id is not None

            for o_idx, opt in enumerate(pq.options):
                session.add(
                    AnswerOption(
                        question_id=db_q.id,
                        option_label=OPTION_LABELS[o_idx],
                        content=opt.content,
                        is_correct=opt.is_correct,
                        order_index=o_idx,
                    )
                )

        session.commit()
        session.refresh(exam)
        return _build_exam_detail(session, exam)
    except Exception as exc:
        session.rollback()
        if exam_upload_dir and exam_upload_dir.exists():
            shutil.rmtree(exam_upload_dir, ignore_errors=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Lỗi khi lưu đề thi vào cơ sở dữ liệu: {exc}",
        )


@router.get("/{exam_id}", response_model=ExamDetailOut)
def get_exam_detail(session: SessionDep, exam_id: int) -> ExamDetailOut:
    exam = session.get(Exam, exam_id)
    if not exam:
        raise HTTPException(status_code=404, detail="Không tìm thấy đề thi.")
    return _build_exam_detail(session, exam)


@router.patch("/{exam_id}", response_model=ExamSummaryOut)
def update_exam(
    session: SessionDep, exam_id: int, payload: ExamUpdateIn
) -> ExamSummaryOut:
    exam = session.get(Exam, exam_id)
    if not exam:
        raise HTTPException(status_code=404, detail="Không tìm thấy đề thi.")
    if payload.title is not None:
        cleaned = payload.title.strip()
        if not cleaned:
            raise HTTPException(status_code=400, detail="Tên đề thi không được trống.")
        exam.title = cleaned
    if payload.duration_minutes is not None:
        if payload.duration_minutes <= 0:
            raise HTTPException(
                status_code=400, detail="Thời gian thi phải lớn hơn 0."
            )
        exam.duration_minutes = payload.duration_minutes
    if payload.is_published is not None:
        exam.is_published = payload.is_published
    exam.updated_at = get_datetime_utc()
    session.add(exam)
    session.commit()
    session.refresh(exam)
    return _build_exam_summary(session, exam)


@router.post("/{exam_id}/publish", response_model=ExamSummaryOut)
def publish_exam(session: SessionDep, exam_id: int) -> ExamSummaryOut:
    exam = session.get(Exam, exam_id)
    if not exam:
        raise HTTPException(status_code=404, detail="Không tìm thấy đề thi.")
    exam.is_published = True
    exam.updated_at = get_datetime_utc()
    session.add(exam)
    session.commit()
    session.refresh(exam)
    return _build_exam_summary(session, exam)


@router.delete("/{exam_id}", response_model=Message)
def delete_exam(session: SessionDep, exam_id: int) -> Message:
    exam = session.get(Exam, exam_id)
    if not exam:
        raise HTTPException(status_code=404, detail="Không tìm thấy đề thi.")

    attempts = session.exec(
        select(ExamAttempt).where(ExamAttempt.exam_id == exam_id)
    ).all()
    for a in attempts:
        session.delete(a)
    session.flush()

    questions = session.exec(select(Question).where(Question.exam_id == exam_id)).all()
    for q in questions:
        session.delete(q)
    session.flush()

    session.delete(exam)
    session.commit()

    upload_dir = settings.UPLOAD_DIR / f"exam_{exam_id}"
    if upload_dir.exists():
        shutil.rmtree(upload_dir, ignore_errors=True)
    return Message(message="Đã xóa đề thi thành công.")


@router.put("/questions/{question_id}", response_model=QuestionDetailOut)
def update_question(
    session: SessionDep, question_id: int, payload: QuestionUpdateIn
) -> QuestionDetailOut:
    q = session.get(Question, question_id)
    if not q:
        raise HTTPException(status_code=404, detail="Không tìm thấy câu hỏi.")

    if not payload.question_text.strip():
        raise HTTPException(
            status_code=400, detail="Nội dung câu hỏi không được trống."
        )
    if len(payload.options) != 4:
        raise HTTPException(status_code=400, detail="Câu hỏi phải có đúng 4 đáp án.")
    if sum(1 for o in payload.options if o.is_correct) != 1:
        raise HTTPException(status_code=400, detail="Phải chọn đúng 1 đáp án đúng.")
    if any(not o.content.strip() for o in payload.options):
        raise HTTPException(
            status_code=400, detail="Nội dung các đáp án không được trống."
        )

    q.question_text = payload.question_text.strip()
    q.hint = payload.hint.strip() if payload.hint else None
    q.shuffle_question = payload.shuffle_question
    q.shuffle_answers = payload.shuffle_answers

    existing_opts = session.exec(
        select(AnswerOption)
        .where(AnswerOption.question_id == question_id)
        .order_by(col(AnswerOption.order_index), col(AnswerOption.id))
    ).all()

    if len(existing_opts) == 4:
        for idx, (db_opt, in_opt) in enumerate(
            zip(existing_opts, payload.options, strict=True)
        ):
            db_opt.option_label = OPTION_LABELS[idx]
            db_opt.content = in_opt.content.strip()
            db_opt.is_correct = in_opt.is_correct
            db_opt.order_index = idx
            session.add(db_opt)
    else:
        for db_opt in existing_opts:
            session.delete(db_opt)
        session.flush()
        for idx, in_opt in enumerate(payload.options):
            session.add(
                AnswerOption(
                    question_id=question_id,
                    option_label=OPTION_LABELS[idx],
                    content=in_opt.content.strip(),
                    is_correct=in_opt.is_correct,
                    order_index=idx,
                )
            )

    exam = session.get(Exam, q.exam_id)
    if exam:
        exam.updated_at = get_datetime_utc()
        session.add(exam)

    session.add(q)
    session.commit()
    session.refresh(q)

    refreshed_opts = session.exec(
        select(AnswerOption)
        .where(AnswerOption.question_id == question_id)
        .order_by(col(AnswerOption.order_index), col(AnswerOption.id))
    ).all()

    return QuestionDetailOut(
        id=q.id or 0,
        part_number=q.part_number,
        passage_group_id=q.passage_group_id,
        question_number=q.question_number,
        question_text=q.question_text,
        hint=q.hint,
        shuffle_question=q.shuffle_question,
        shuffle_answers=q.shuffle_answers,
        order_index=q.order_index,
        options=[
            AnswerOptionOut(
                id=o.id or 0,
                option_label=o.option_label,
                content=o.content,
                is_correct=o.is_correct,
                order_index=o.order_index,
            )
            for o in refreshed_opts
        ],
    )


@router.put("/passages/{group_id}", response_model=PassageGroupOut)
def update_passage(
    session: SessionDep, group_id: int, payload: PassageUpdateIn
) -> PassageGroupOut:
    grp = session.get(PassageGroup, group_id)
    if not grp:
        raise HTTPException(status_code=404, detail="Không tìm thấy bài đọc.")
    if payload.title is not None:
        grp.title = payload.title.strip() or None
    if payload.content_text is not None:
        grp.content_text = payload.content_text
    exam = session.get(Exam, grp.exam_id)
    if exam:
        exam.updated_at = get_datetime_utc()
        session.add(exam)
    session.add(grp)
    session.commit()
    session.refresh(grp)

    imgs = session.exec(
        select(PassageImage)
        .where(PassageImage.passage_group_id == group_id)
        .order_by(col(PassageImage.order_index))
    ).all()
    return PassageGroupOut(
        id=grp.id or 0,
        part_number=grp.part_number,
        group_label=grp.group_label,
        order_index=grp.order_index,
        title=grp.title,
        content_text=grp.content_text,
        images=[i.image_url for i in imgs],
    )


@router.get("/{exam_id}/stats", response_model=ExamStatsOut)
def get_exam_stats(session: SessionDep, exam_id: int) -> ExamStatsOut:
    exam = session.get(Exam, exam_id)
    if not exam:
        raise HTTPException(status_code=404, detail="Không tìm thấy đề thi.")

    attempts = session.exec(
        select(ExamAttempt).where(ExamAttempt.exam_id == exam_id)
    ).all()
    attempts_count = len(attempts)
    if attempts_count == 0:
        return ExamStatsOut(
            exam_id=exam_id,
            exam_title=exam.title,
            attempts_count=0,
            avg_toeic_score=0,
            avg_correct_count=0.0,
            top_wrong_questions=[],
        )

    avg_toeic = round(sum(a.toeic_score for a in attempts) / attempts_count)
    avg_correct = round(sum(a.correct_count for a in attempts) / attempts_count, 1)

    attempt_ids = [a.id for a in attempts if a.id is not None]
    wrong_rows = session.exec(
        select(
            AttemptAnswer.question_id,
            func.count(col(AttemptAnswer.id)).label("wrong_cnt"),
        )
        .where(
            col(AttemptAnswer.attempt_id).in_(attempt_ids),
            AttemptAnswer.is_correct == False,  # noqa: E712
        )
        .group_by(col(AttemptAnswer.question_id))
        .order_by(func.count(col(AttemptAnswer.id)).desc())
        .limit(10)
    ).all()

    top_q_ids = [row[0] for row in wrong_rows]
    q_map: dict[int, Question] = {}
    if top_q_ids:
        qs = session.exec(select(Question).where(col(Question.id).in_(top_q_ids))).all()
        q_map = {q.id: q for q in qs if q.id is not None}

    top_wrong: list[WrongQuestionStatOut] = []
    for idx, (q_id, wrong_cnt) in enumerate(wrong_rows, start=1):
        q = q_map.get(q_id)
        if not q:
            continue
        rate = round((wrong_cnt / attempts_count) * 100)
        top_wrong.append(
            WrongQuestionStatOut(
                rank=idx,
                question_id=q_id,
                question_number=q.question_number,
                part_number=q.part_number,
                question_text=q.question_text,
                wrong_count=int(wrong_cnt),
                total_attempts=attempts_count,
                wrong_rate=rate,
            )
        )

    return ExamStatsOut(
        exam_id=exam_id,
        exam_title=exam.title,
        attempts_count=attempts_count,
        avg_toeic_score=avg_toeic,
        avg_correct_count=avg_correct,
        top_wrong_questions=top_wrong,
    )
