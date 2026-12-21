-- ============================================================================
-- PostgreSQL Database Schema
-- Project: TOEIC Reading Exam System (MSSV: 2386400020)
-- Base Template: full-stack-fastapi-template-0.12.0 (User + Item preserved)
-- Synchronized 1-to-1 with SQLModel (app/models.py) & Alembic migrations
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ----------------------------------------------------------------------------
-- 1. Template Base Tables (kept intact from full-stack-fastapi-template)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS "user" (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    email VARCHAR(255) NOT NULL UNIQUE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    is_superuser BOOLEAN NOT NULL DEFAULT FALSE,
    full_name VARCHAR(255) NULL,
    hashed_password VARCHAR NOT NULL,
    created_at TIMESTAMPTZ NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS ix_user_email ON "user" (email);

CREATE TABLE IF NOT EXISTS item (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    title VARCHAR(255) NOT NULL,
    description VARCHAR(255) NULL,
    created_at TIMESTAMPTZ NULL DEFAULT NOW(),
    owner_id UUID NOT NULL REFERENCES "user"(id) ON DELETE CASCADE
);

-- ----------------------------------------------------------------------------
-- 2. TOEIC Reading Exam Domain Tables (added in Alembic rev a1b2c3d4e5f6)
-- ----------------------------------------------------------------------------

-- 2.1 Exams (De thi TOEIC Reading)
CREATE TABLE IF NOT EXISTS exams (
    id SERIAL PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    student_tag_prefix VARCHAR(50) NOT NULL DEFAULT '2386400020',
    duration_minutes INTEGER NOT NULL DEFAULT 75,
    total_questions INTEGER NOT NULL DEFAULT 100,
    is_published BOOLEAN NOT NULL DEFAULT FALSE,
    source_filename VARCHAR(255) NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS ix_exams_is_published ON exams (is_published);

-- 2.2 Exam Parts (Cau hinh tung phan Part 5, 6, 7 va co hoan vi cau hoi _SQ)
CREATE TABLE IF NOT EXISTS exam_parts (
    id SERIAL PRIMARY KEY,
    exam_id INTEGER NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
    part_number INTEGER NOT NULL CHECK (part_number IN (5, 6, 7)),
    shuffle_questions BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE INDEX IF NOT EXISTS ix_exam_parts_exam_id ON exam_parts (exam_id);

-- 2.3 Passage Groups (Nhom bai doc cho Part 6 va Part 7 - The _G / _P)
CREATE TABLE IF NOT EXISTS passage_groups (
    id SERIAL PRIMARY KEY,
    exam_id INTEGER NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
    part_number INTEGER NOT NULL CHECK (part_number IN (6, 7)),
    group_label VARCHAR(50) NOT NULL,
    order_index INTEGER NOT NULL DEFAULT 0,
    title VARCHAR(255) NULL,
    content_text TEXT NULL
);

CREATE INDEX IF NOT EXISTS ix_passage_groups_exam_id ON passage_groups (exam_id);

-- 2.4 Passage Images (Hinh anh trich xuat tu file Word trong the _P ... _ENDP)
CREATE TABLE IF NOT EXISTS passage_images (
    id SERIAL PRIMARY KEY,
    passage_group_id INTEGER NOT NULL REFERENCES passage_groups(id) ON DELETE CASCADE,
    image_url VARCHAR(500) NOT NULL,
    order_index INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS ix_passage_images_passage_group_id ON passage_images (passage_group_id);

-- 2.5 Questions (Part 5 doc lap | Part 6 & 7 thuoc passage_group_id)
CREATE TABLE IF NOT EXISTS questions (
    id SERIAL PRIMARY KEY,
    exam_id INTEGER NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
    part_number INTEGER NOT NULL CHECK (part_number IN (5, 6, 7)),
    passage_group_id INTEGER NULL REFERENCES passage_groups(id) ON DELETE SET NULL,
    question_number INTEGER NOT NULL,
    question_text TEXT NOT NULL,
    hint TEXT NULL,
    shuffle_question BOOLEAN NOT NULL DEFAULT FALSE,
    shuffle_answers BOOLEAN NOT NULL DEFAULT FALSE,
    order_index INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS ix_questions_exam_id ON questions (exam_id);
CREATE INDEX IF NOT EXISTS ix_questions_part_number ON questions (part_number);
CREATE INDEX IF NOT EXISTS ix_questions_passage_group_id ON questions (passage_group_id);

-- 2.6 Answer Options (4 dap an A/B/C/D cho moi cau hoi - The _T / _F)
CREATE TABLE IF NOT EXISTS answer_options (
    id SERIAL PRIMARY KEY,
    question_id INTEGER NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
    option_label VARCHAR(10) NOT NULL,
    content TEXT NOT NULL,
    is_correct BOOLEAN NOT NULL DEFAULT FALSE,
    order_index INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS ix_answer_options_question_id ON answer_options (question_id);

-- 2.7 Exam Attempts (Luot lam bai cua sinh vien)
CREATE TABLE IF NOT EXISTS exam_attempts (
    id SERIAL PRIMARY KEY,
    exam_id INTEGER NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
    student_name VARCHAR(150) NOT NULL DEFAULT 'Sinh viên 2386400020',
    started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    elapsed_seconds INTEGER NOT NULL DEFAULT 0,
    auto_submitted BOOLEAN NOT NULL DEFAULT FALSE,
    total_questions INTEGER NOT NULL DEFAULT 100,
    correct_count INTEGER NOT NULL DEFAULT 0,
    wrong_count INTEGER NOT NULL DEFAULT 0,
    skipped_count INTEGER NOT NULL DEFAULT 0,
    toeic_score INTEGER NOT NULL DEFAULT 5
);

CREATE INDEX IF NOT EXISTS ix_exam_attempts_exam_id ON exam_attempts (exam_id);

-- 2.8 Attempt Answers (Chi tiet tung cau tra loi de cham diem & thong ke Top 10 cau sai)
CREATE TABLE IF NOT EXISTS attempt_answers (
    id SERIAL PRIMARY KEY,
    attempt_id INTEGER NOT NULL REFERENCES exam_attempts(id) ON DELETE CASCADE,
    question_id INTEGER NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
    selected_option_id INTEGER NULL REFERENCES answer_options(id) ON DELETE SET NULL,
    is_correct BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE INDEX IF NOT EXISTS ix_attempt_answers_attempt_id ON attempt_answers (attempt_id);
CREATE INDEX IF NOT EXISTS ix_attempt_answers_question_id ON attempt_answers (question_id);
