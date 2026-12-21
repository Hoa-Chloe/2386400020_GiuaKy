-- ============================================================================
-- Microsoft SQL Server Database Schema
-- Project: TOEIC Reading Exam System (MSSV: 2386400020)
-- ============================================================================

IF DB_ID(N'TOEIC_2386400020') IS NULL
BEGIN
    CREATE DATABASE TOEIC_2386400020;
END
GO

USE TOEIC_2386400020;
GO

-- 1. Users (Giang vien / Quan tri)
CREATE TABLE users (
    id NVARCHAR(36) NOT NULL PRIMARY KEY,
    email NVARCHAR(255) NOT NULL UNIQUE,
    full_name NVARCHAR(255) NULL,
    hashed_password NVARCHAR(255) NOT NULL,
    is_active BIT NOT NULL DEFAULT 1,
    is_superuser BIT NOT NULL DEFAULT 0,
    created_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
);
GO

-- 2. Exams (De thi TOEIC Reading)
CREATE TABLE exams (
    id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
    title NVARCHAR(255) NOT NULL,
    student_tag_prefix NVARCHAR(50) NOT NULL DEFAULT N'2386400020',
    duration_minutes INT NOT NULL DEFAULT 75,
    total_questions INT NOT NULL DEFAULT 100,
    is_published BIT NOT NULL DEFAULT 0,
    source_filename NVARCHAR(255) NULL,
    created_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
    updated_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
);
GO

-- 3. Exam Parts (Cau hinh tung phan Part 5, 6, 7 va co hoan vi cau hoi _SQ)
CREATE TABLE exam_parts (
    id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
    exam_id INT NOT NULL,
    part_number INT NOT NULL CHECK (part_number IN (5, 6, 7)),
    shuffle_questions BIT NOT NULL DEFAULT 0,
    CONSTRAINT FK_exam_parts_exams FOREIGN KEY (exam_id) REFERENCES exams(id) ON DELETE CASCADE
);
GO

-- 4. Passage Groups (Level 2: Nhom bai doc cho Part 6 va Part 7 - The _G / _P)
CREATE TABLE passage_groups (
    id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
    exam_id INT NOT NULL,
    part_number INT NOT NULL CHECK (part_number IN (6, 7)),
    group_label NVARCHAR(50) NOT NULL,
    order_index INT NOT NULL DEFAULT 0,
    title NVARCHAR(255) NULL,
    content_text NVARCHAR(MAX) NULL,
    CONSTRAINT FK_passage_groups_exams FOREIGN KEY (exam_id) REFERENCES exams(id) ON DELETE CASCADE
);
GO

-- 5. Passage Images (Hinh anh trich xuat tu file Word trong the _P ... _ENDP)
CREATE TABLE passage_images (
    id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
    passage_group_id INT NOT NULL,
    image_url NVARCHAR(500) NOT NULL,
    order_index INT NOT NULL DEFAULT 0,
    CONSTRAINT FK_passage_images_groups FOREIGN KEY (passage_group_id) REFERENCES passage_groups(id) ON DELETE CASCADE
);
GO

-- 6. Questions (Level 1: Part 5 doc lap | Level 2: Part 6 & 7 phu thuoc passage_group_id)
CREATE TABLE questions (
    id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
    exam_id INT NOT NULL,
    part_number INT NOT NULL CHECK (part_number IN (5, 6, 7)),
    passage_group_id INT NULL,
    question_number INT NOT NULL,
    question_text NVARCHAR(MAX) NOT NULL,
    hint NVARCHAR(MAX) NULL,
    shuffle_question BIT NOT NULL DEFAULT 0,
    shuffle_answers BIT NOT NULL DEFAULT 0,
    order_index INT NOT NULL DEFAULT 0,
    CONSTRAINT FK_questions_exams FOREIGN KEY (exam_id) REFERENCES exams(id) ON DELETE CASCADE,
    CONSTRAINT FK_questions_passage_groups FOREIGN KEY (passage_group_id) REFERENCES passage_groups(id) ON DELETE NO ACTION
);
GO

-- 7. Answer Options (4 dap an A/B/C/D cho moi cau hoi - The _T / _F)
CREATE TABLE answer_options (
    id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
    question_id INT NOT NULL,
    option_label NVARCHAR(10) NOT NULL,
    content NVARCHAR(MAX) NOT NULL,
    is_correct BIT NOT NULL DEFAULT 0,
    order_index INT NOT NULL DEFAULT 0,
    CONSTRAINT FK_answer_options_questions FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE CASCADE
);
GO

-- 8. Exam Attempts (Luot lam bai cua sinh vien)
CREATE TABLE exam_attempts (
    id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
    exam_id INT NOT NULL,
    student_name NVARCHAR(150) NOT NULL DEFAULT N'Sinh viên 2386400020',
    started_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
    submitted_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
    elapsed_seconds INT NOT NULL DEFAULT 0,
    auto_submitted BIT NOT NULL DEFAULT 0,
    total_questions INT NOT NULL DEFAULT 100,
    correct_count INT NOT NULL DEFAULT 0,
    wrong_count INT NOT NULL DEFAULT 0,
    skipped_count INT NOT NULL DEFAULT 0,
    toeic_score INT NOT NULL DEFAULT 5,
    CONSTRAINT FK_exam_attempts_exams FOREIGN KEY (exam_id) REFERENCES exams(id) ON DELETE CASCADE
);
GO

-- 9. Attempt Answers (Chi tiet tung cau tra loi de cham diem & thong ke Top 10 cau sai)
CREATE TABLE attempt_answers (
    id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
    attempt_id INT NOT NULL,
    question_id INT NOT NULL,
    selected_option_id INT NULL,
    is_correct BIT NOT NULL DEFAULT 0,
    CONSTRAINT FK_attempt_answers_attempts FOREIGN KEY (attempt_id) REFERENCES exam_attempts(id) ON DELETE CASCADE,
    CONSTRAINT FK_attempt_answers_questions FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE NO ACTION,
    CONSTRAINT FK_attempt_answers_options FOREIGN KEY (selected_option_id) REFERENCES answer_options(id) ON DELETE NO ACTION
);
GO
