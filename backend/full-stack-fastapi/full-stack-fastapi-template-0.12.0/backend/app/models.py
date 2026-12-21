import uuid
from datetime import UTC, datetime

from pydantic import EmailStr
from sqlalchemy import (
    Column,
    DateTime,
    ForeignKey,
    Integer,
    Unicode,
    UnicodeText,
)
from sqlmodel import Field, Relationship, SQLModel


def get_datetime_utc() -> datetime:
    return datetime.now(UTC)


# Shared properties
class UserBase(SQLModel):
    email: EmailStr = Field(unique=True, index=True, max_length=255)
    is_active: bool = True
    is_superuser: bool = False
    full_name: str | None = Field(default=None, max_length=255)


# Properties to receive via API on creation
class UserCreate(UserBase):
    password: str = Field(min_length=8, max_length=128)


class UserRegister(SQLModel):
    email: EmailStr = Field(max_length=255)
    password: str = Field(min_length=8, max_length=128)
    full_name: str | None = Field(default=None, max_length=255)


# Properties to receive via API on update, all are optional
class UserUpdate(SQLModel):
    email: EmailStr | None = Field(default=None, max_length=255)
    is_active: bool | None = None
    is_superuser: bool | None = None
    full_name: str | None = Field(default=None, max_length=255)
    password: str | None = Field(default=None, min_length=8, max_length=128)


class UserUpdateMe(SQLModel):
    full_name: str | None = Field(default=None, max_length=255)
    email: EmailStr | None = Field(default=None, max_length=255)


class UpdatePassword(SQLModel):
    current_password: str = Field(min_length=8, max_length=128)
    new_password: str = Field(min_length=8, max_length=128)


# Database model, database table inferred from class name
class User(UserBase, table=True):
    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    hashed_password: str
    created_at: datetime | None = Field(
        default_factory=get_datetime_utc,
        sa_type=DateTime(timezone=True),  # type: ignore
    )
    items: list["Item"] = Relationship(back_populates="owner", cascade_delete=True)


# Properties to return via API, id is always required
class UserPublic(UserBase):
    id: uuid.UUID
    created_at: datetime | None = None


class UsersPublic(SQLModel):
    data: list[UserPublic]
    count: int


# Shared properties
class ItemBase(SQLModel):
    title: str = Field(min_length=1, max_length=255)
    description: str | None = Field(default=None, max_length=255)


# Properties to receive on item creation
class ItemCreate(ItemBase):
    pass


# Properties to receive on item update
class ItemUpdate(SQLModel):
    title: str | None = Field(default=None, min_length=1, max_length=255)
    description: str | None = Field(default=None, max_length=255)


# Database model, database table inferred from class name
class Item(ItemBase, table=True):
    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    created_at: datetime | None = Field(
        default_factory=get_datetime_utc,
        sa_type=DateTime(timezone=True),  # type: ignore
    )
    owner_id: uuid.UUID = Field(
        foreign_key="user.id", nullable=False, ondelete="CASCADE"
    )
    owner: User | None = Relationship(back_populates="items")


# Properties to return via API, id is always required
class ItemPublic(ItemBase):
    id: uuid.UUID
    owner_id: uuid.UUID
    created_at: datetime | None = None


class ItemsPublic(SQLModel):
    data: list[ItemPublic]
    count: int


# Generic message
class Message(SQLModel):
    message: str


# JSON payload containing access token
class Token(SQLModel):
    access_token: str
    token_type: str = "bearer"


# Contents of JWT token
class TokenPayload(SQLModel):
    sub: str | None = None


class NewPassword(SQLModel):
    token: str
    new_password: str = Field(min_length=8, max_length=128)


# ---------------------------------------------------------------------------
# TOEIC Reading Exam Domain Models (PostgreSQL)
# ---------------------------------------------------------------------------
class Exam(SQLModel, table=True):
    __tablename__ = "exams"

    id: int | None = Field(default=None, primary_key=True)
    title: str = Field(sa_column=Column(Unicode(255), nullable=False))
    student_tag_prefix: str = Field(
        default="2386400020", sa_column=Column(Unicode(50), nullable=False)
    )
    duration_minutes: int = Field(default=75)
    total_questions: int = Field(default=100)
    is_published: bool = Field(default=False, index=True)
    source_filename: str | None = Field(
        default=None, sa_column=Column(Unicode(255), nullable=True)
    )
    created_at: datetime = Field(
        default_factory=get_datetime_utc,
        sa_type=DateTime(timezone=True),  # type: ignore
    )
    updated_at: datetime = Field(
        default_factory=get_datetime_utc,
        sa_type=DateTime(timezone=True),  # type: ignore
    )

    parts: list["ExamPart"] = Relationship(
        back_populates="exam",
        sa_relationship_kwargs={"cascade": "all, delete-orphan"},
    )
    passage_groups: list["PassageGroup"] = Relationship(
        back_populates="exam",
        sa_relationship_kwargs={"cascade": "all, delete-orphan"},
    )
    questions: list["Question"] = Relationship(
        back_populates="exam",
        sa_relationship_kwargs={"cascade": "all, delete-orphan"},
    )
    attempts: list["ExamAttempt"] = Relationship(
        back_populates="exam",
        sa_relationship_kwargs={"cascade": "all, delete-orphan"},
    )


class ExamPart(SQLModel, table=True):
    __tablename__ = "exam_parts"

    id: int | None = Field(default=None, primary_key=True)
    exam_id: int = Field(
        sa_column=Column(
            Integer, ForeignKey("exams.id", ondelete="CASCADE"), nullable=False, index=True
        )
    )
    part_number: int = Field(nullable=False)  # 5, 6, or 7
    shuffle_questions: bool = Field(default=False)

    exam: Exam | None = Relationship(back_populates="parts")


class PassageGroup(SQLModel, table=True):
    __tablename__ = "passage_groups"

    id: int | None = Field(default=None, primary_key=True)
    exam_id: int = Field(
        sa_column=Column(
            Integer, ForeignKey("exams.id", ondelete="CASCADE"), nullable=False, index=True
        )
    )
    part_number: int = Field(nullable=False)  # 6 or 7
    group_label: str = Field(sa_column=Column(Unicode(50), nullable=False))  # e.g. "131-134"
    order_index: int = Field(default=0)
    title: str | None = Field(default=None, sa_column=Column(Unicode(255), nullable=True))
    content_text: str | None = Field(default=None, sa_column=Column(UnicodeText, nullable=True))

    exam: Exam | None = Relationship(back_populates="passage_groups")
    images: list["PassageImage"] = Relationship(
        back_populates="passage_group",
        sa_relationship_kwargs={"cascade": "all, delete-orphan"},
    )
    questions: list["Question"] = Relationship(back_populates="passage_group")


class PassageImage(SQLModel, table=True):
    __tablename__ = "passage_images"

    id: int | None = Field(default=None, primary_key=True)
    passage_group_id: int = Field(
        sa_column=Column(
            Integer,
            ForeignKey("passage_groups.id", ondelete="CASCADE"),
            nullable=False,
            index=True,
        )
    )
    image_url: str = Field(sa_column=Column(Unicode(500), nullable=False))
    order_index: int = Field(default=0)

    passage_group: PassageGroup | None = Relationship(back_populates="images")


class Question(SQLModel, table=True):
    __tablename__ = "questions"

    id: int | None = Field(default=None, primary_key=True)
    exam_id: int = Field(
        sa_column=Column(
            Integer, ForeignKey("exams.id", ondelete="CASCADE"), nullable=False, index=True
        )
    )
    part_number: int = Field(nullable=False, index=True)  # 5, 6, 7
    passage_group_id: int | None = Field(
        default=None,
        sa_column=Column(
            Integer,
            ForeignKey("passage_groups.id", ondelete="NO ACTION"),
            nullable=True,
            index=True,
        ),
    )
    question_number: int = Field(nullable=False)  # 101..200
    question_text: str = Field(sa_column=Column(UnicodeText, nullable=False))
    hint: str | None = Field(default=None, sa_column=Column(UnicodeText, nullable=True))
    shuffle_question: bool = Field(default=False)
    shuffle_answers: bool = Field(default=False)
    order_index: int = Field(default=0)

    exam: Exam | None = Relationship(back_populates="questions")
    passage_group: PassageGroup | None = Relationship(back_populates="questions")
    options: list["AnswerOption"] = Relationship(
        back_populates="question",
        sa_relationship_kwargs={"cascade": "all, delete-orphan"},
    )


class AnswerOption(SQLModel, table=True):
    __tablename__ = "answer_options"

    id: int | None = Field(default=None, primary_key=True)
    question_id: int = Field(
        sa_column=Column(
            Integer, ForeignKey("questions.id", ondelete="CASCADE"), nullable=False, index=True
        )
    )
    option_label: str = Field(sa_column=Column(Unicode(10), nullable=False))  # A, B, C, D
    content: str = Field(sa_column=Column(UnicodeText, nullable=False))
    is_correct: bool = Field(default=False)
    order_index: int = Field(default=0)

    question: Question | None = Relationship(back_populates="options")


class ExamAttempt(SQLModel, table=True):
    __tablename__ = "exam_attempts"

    id: int | None = Field(default=None, primary_key=True)
    exam_id: int = Field(
        sa_column=Column(
            Integer, ForeignKey("exams.id", ondelete="CASCADE"), nullable=False, index=True
        )
    )
    student_name: str = Field(
        default="Sinh viên 2386400020",
        sa_column=Column(Unicode(150), nullable=False),
    )
    started_at: datetime = Field(
        default_factory=get_datetime_utc,
        sa_type=DateTime(timezone=True),  # type: ignore
    )
    submitted_at: datetime = Field(
        default_factory=get_datetime_utc,
        sa_type=DateTime(timezone=True),  # type: ignore
    )
    elapsed_seconds: int = Field(default=0)
    auto_submitted: bool = Field(default=False)
    total_questions: int = Field(default=100)
    correct_count: int = Field(default=0)
    wrong_count: int = Field(default=0)
    skipped_count: int = Field(default=0)
    toeic_score: int = Field(default=5)

    exam: Exam | None = Relationship(back_populates="attempts")
    answers: list["AttemptAnswer"] = Relationship(
        back_populates="attempt",
        sa_relationship_kwargs={"cascade": "all, delete-orphan"},
    )


class AttemptAnswer(SQLModel, table=True):
    __tablename__ = "attempt_answers"

    id: int | None = Field(default=None, primary_key=True)
    attempt_id: int = Field(
        sa_column=Column(
            Integer,
            ForeignKey("exam_attempts.id", ondelete="CASCADE"),
            nullable=False,
            index=True,
        )
    )
    question_id: int = Field(
        sa_column=Column(
            Integer, ForeignKey("questions.id", ondelete="NO ACTION"), nullable=False, index=True
        )
    )
    selected_option_id: int | None = Field(
        default=None,
        sa_column=Column(
            Integer, ForeignKey("answer_options.id", ondelete="NO ACTION"), nullable=True
        ),
    )
    is_correct: bool = Field(default=False)

    attempt: ExamAttempt | None = Relationship(back_populates="answers")


# ---------------------------------------------------------------------------
# TOEIC API DTO Schemas
# ---------------------------------------------------------------------------
class AnswerOptionOut(SQLModel):
    id: int
    option_label: str
    content: str
    is_correct: bool
    order_index: int


class PassageGroupOut(SQLModel):
    id: int
    part_number: int
    group_label: str
    order_index: int
    title: str | None = None
    content_text: str | None = None
    images: list[str] = []


class QuestionDetailOut(SQLModel):
    id: int
    part_number: int
    passage_group_id: int | None = None
    question_number: int
    question_text: str
    hint: str | None = None
    shuffle_question: bool
    shuffle_answers: bool
    order_index: int
    options: list[AnswerOptionOut] = []


class ExamPartOut(SQLModel):
    id: int
    part_number: int
    shuffle_questions: bool


class ExamSummaryOut(SQLModel):
    id: int
    title: str
    student_tag_prefix: str
    duration_minutes: int
    total_questions: int
    is_published: bool
    source_filename: str | None = None
    created_at: datetime
    updated_at: datetime
    attempts_count: int = 0
    avg_toeic_score: int = 0
    avg_correct_count: float = 0.0


class ExamDetailOut(ExamSummaryOut):
    parts: list[ExamPartOut] = []
    passage_groups: list[PassageGroupOut] = []
    questions: list[QuestionDetailOut] = []


class ExamUpdateIn(SQLModel):
    title: str | None = None
    duration_minutes: int | None = None
    is_published: bool | None = None


class QuestionOptionEditIn(SQLModel):
    id: int | None = None
    content: str
    is_correct: bool


class QuestionUpdateIn(SQLModel):
    question_text: str
    hint: str | None = None
    shuffle_question: bool = False
    shuffle_answers: bool = False
    options: list[QuestionOptionEditIn]


class PassageUpdateIn(SQLModel):
    title: str | None = None
    content_text: str | None = None


class WrongQuestionStatOut(SQLModel):
    rank: int
    question_id: int
    question_number: int
    part_number: int
    question_text: str
    wrong_count: int
    total_attempts: int
    wrong_rate: int


class ExamStatsOut(SQLModel):
    exam_id: int
    exam_title: str
    attempts_count: int
    avg_toeic_score: int
    avg_correct_count: float
    top_wrong_questions: list[WrongQuestionStatOut] = []


# --- Student Mobile Schemas ---
class StudentExamOut(SQLModel):
    id: int
    title: str
    duration_minutes: int
    total_questions: int
    updated_at: datetime


class StudentOptionOut(SQLModel):
    id: int
    option_label: str
    content: str


class StudentQuestionOut(SQLModel):
    id: int
    part_number: int
    passage_group_id: int | None = None
    question_number: int
    question_text: str
    options: list[StudentOptionOut] = []


class StudentExamTakeOut(SQLModel):
    id: int
    title: str
    duration_minutes: int
    total_questions: int
    passage_groups: list[PassageGroupOut] = []
    questions: list[StudentQuestionOut] = []


class SubmitAnswerItemIn(SQLModel):
    question_id: int
    selected_option_id: int | None = None


class SubmitExamIn(SQLModel):
    student_name: str = "Sinh viên 2386400020"
    elapsed_seconds: int = 0
    auto_submitted: bool = False
    answers: list[SubmitAnswerItemIn] = []


class AttemptReviewQuestionOut(SQLModel):
    question_id: int
    part_number: int
    passage_group_id: int | None = None
    question_number: int
    question_text: str
    hint: str | None = None
    selected_option_id: int | None = None
    correct_option_id: int
    is_correct: bool
    options: list[AnswerOptionOut] = []


class AttemptSummaryOut(SQLModel):
    id: int
    exam_id: int
    exam_title: str
    student_name: str
    submitted_at: datetime
    elapsed_seconds: int
    auto_submitted: bool
    total_questions: int
    correct_count: int
    wrong_count: int
    skipped_count: int
    toeic_score: int


class AttemptDetailOut(AttemptSummaryOut):
    passage_groups: list[PassageGroupOut] = []
    questions: list[AttemptReviewQuestionOut] = []
