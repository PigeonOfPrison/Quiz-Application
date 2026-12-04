-- ============================================
-- Quiz Service Database Schema
-- Database: quizdb
-- ============================================

-- Drop existing tables if they exist (optional, uncomment if needed)
-- DROP TABLE IF EXISTS quiz_question_ids CASCADE;
-- DROP TABLE IF EXISTS quiz CASCADE;

-- ============================================
-- Table: quiz
-- Description: Stores quiz metadata
-- ============================================
CREATE TABLE IF NOT EXISTS quiz (
    id SERIAL PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    category VARCHAR(100),
    number_of_questions INTEGER NOT NULL DEFAULT 0,
    duration_minutes INTEGER,
    negative_marking BOOLEAN NOT NULL DEFAULT false,
    CONSTRAINT quiz_title_not_empty CHECK (title <> ''),
    CONSTRAINT quiz_number_positive CHECK (number_of_questions >= 0),
    CONSTRAINT quiz_duration_range CHECK (duration_minutes IS NULL OR duration_minutes BETWEEN 1 AND 600)
);

-- ============================================
-- Table: quiz_question_ids
-- Description: Stores the list of question IDs associated with each quiz
-- This is an ElementCollection mapping from the Quiz entity
-- ============================================
CREATE TABLE IF NOT EXISTS quiz_question_ids (
    quiz_id INTEGER NOT NULL,
    question_ids INTEGER NOT NULL,
    CONSTRAINT fk_quiz_question_ids 
        FOREIGN KEY (quiz_id) 
        REFERENCES quiz(id) 
        ON DELETE CASCADE
        ON UPDATE CASCADE
);

-- ============================================
-- Indexes for better query performance
-- ============================================
CREATE INDEX IF NOT EXISTS idx_quiz_category ON quiz(category);
CREATE INDEX IF NOT EXISTS idx_quiz_title ON quiz(title);
CREATE INDEX IF NOT EXISTS idx_quiz_question_ids_quiz_id ON quiz_question_ids(quiz_id);
CREATE INDEX IF NOT EXISTS idx_quiz_question_ids_question_id ON quiz_question_ids(question_ids);

-- ============================================
-- Table: quiz_attempt
-- Description: One row per submitted quiz; feeds the dashboard (activity grid, accuracy)
-- quiz_title/category are copied so history survives quiz renames or deletes
-- ============================================
CREATE TABLE IF NOT EXISTS quiz_attempt (
    id SERIAL PRIMARY KEY,
    quiz_id INTEGER NOT NULL,
    user_id BIGINT,
    quiz_title VARCHAR(255),
    category VARCHAR(255),
    score NUMERIC(7,2) NOT NULL,
    correct INTEGER NOT NULL DEFAULT 0,
    wrong INTEGER NOT NULL DEFAULT 0,
    negative_marking BOOLEAN NOT NULL DEFAULT false,
    total INTEGER NOT NULL,
    submitted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    -- score is in marks: correct - wrong/3 under negative marking, so it can go below 0
    CONSTRAINT quiz_attempt_score_range CHECK (score <= total),
    CONSTRAINT quiz_attempt_counts CHECK (correct >= 0 AND wrong >= 0 AND correct + wrong <= total)
);

CREATE INDEX IF NOT EXISTS idx_quiz_attempt_user_time ON quiz_attempt(user_id, submitted_at DESC);

-- ============================================
-- Migration B2 (timed quizzes, negative marking) for databases created before it.
-- Safe to re-run. Existing attempts keep their score as correct answers.
-- ============================================
ALTER TABLE quiz ADD COLUMN IF NOT EXISTS duration_minutes INTEGER;
ALTER TABLE quiz ADD COLUMN IF NOT EXISTS negative_marking BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE quiz DROP CONSTRAINT IF EXISTS quiz_duration_range;
ALTER TABLE quiz ADD CONSTRAINT quiz_duration_range
    CHECK (duration_minutes IS NULL OR duration_minutes BETWEEN 1 AND 600);

ALTER TABLE quiz_attempt ADD COLUMN IF NOT EXISTS correct INTEGER;
UPDATE quiz_attempt SET correct = score WHERE correct IS NULL;
ALTER TABLE quiz_attempt ALTER COLUMN correct SET DEFAULT 0, ALTER COLUMN correct SET NOT NULL;
ALTER TABLE quiz_attempt ADD COLUMN IF NOT EXISTS wrong INTEGER NOT NULL DEFAULT 0;
ALTER TABLE quiz_attempt ADD COLUMN IF NOT EXISTS negative_marking BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE quiz_attempt DROP CONSTRAINT IF EXISTS quiz_attempt_score_range;
ALTER TABLE quiz_attempt ALTER COLUMN score TYPE NUMERIC(7,2);
ALTER TABLE quiz_attempt ADD CONSTRAINT quiz_attempt_score_range CHECK (score <= total);
ALTER TABLE quiz_attempt DROP CONSTRAINT IF EXISTS quiz_attempt_counts;
ALTER TABLE quiz_attempt ADD CONSTRAINT quiz_attempt_counts
    CHECK (correct >= 0 AND wrong >= 0 AND correct + wrong <= total);

-- ============================================
-- Sample Data (Optional - uncomment to insert)
-- ============================================
/*
INSERT INTO quiz (title, category, number_of_questions) VALUES
    ('Java Basics', 'Programming', 10),
    ('Spring Boot Fundamentals', 'Programming', 15),
    ('General Knowledge', 'General', 20),
    ('Mathematics', 'Math', 12);

-- Sample question IDs for the quizzes
INSERT INTO quiz_question_ids (quiz_id, question_ids) VALUES
    (1, 1), (1, 2), (1, 3), (1, 4), (1, 5),
    (2, 6), (2, 7), (2, 8), (2, 9), (2, 10);
*/

-- ============================================
-- Comments on Tables
-- ============================================
COMMENT ON TABLE quiz IS 'Stores quiz metadata including title, category, and number of questions';
COMMENT ON TABLE quiz_question_ids IS 'Junction table storing question IDs associated with each quiz';

COMMENT ON COLUMN quiz.id IS 'Auto-generated primary key';
COMMENT ON COLUMN quiz.title IS 'Title of the quiz';
COMMENT ON COLUMN quiz.category IS 'Category of the quiz (e.g., Programming, Math, General)';
COMMENT ON COLUMN quiz.number_of_questions IS 'Total number of questions in the quiz';
COMMENT ON COLUMN quiz.duration_minutes IS 'Time limit in minutes; NULL = untimed';
COMMENT ON COLUMN quiz.negative_marking IS 'A wrong answer costs 1/3 of a mark';

COMMENT ON COLUMN quiz_question_ids.quiz_id IS 'Foreign key referencing quiz.id';
COMMENT ON COLUMN quiz_question_ids.question_ids IS 'ID of a question from the question-service';

-- ============================================
-- Revision: per-question results (the mistakes queue) and personal practice quizzes.
-- Idempotent; run after the tables above exist.
-- ============================================
-- A quiz with an owner is a personal practice quiz built from mistakes or bookmarks:
-- it is left out of GET /quiz/all and /quiz/get/random.
ALTER TABLE quiz ADD COLUMN IF NOT EXISTS owner_id BIGINT;
CREATE INDEX IF NOT EXISTS idx_quiz_owner ON quiz(owner_id);

-- One row per answered question of an attempt (skipped questions are not stored).
-- user_id and answered_at are copied from the attempt for the mistakes query.
CREATE TABLE IF NOT EXISTS quiz_attempt_item (
    id SERIAL PRIMARY KEY,
    attempt_id INTEGER NOT NULL REFERENCES quiz_attempt(id) ON DELETE CASCADE,
    user_id BIGINT NOT NULL,
    question_id INTEGER NOT NULL,
    correct BOOLEAN NOT NULL,
    answered_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_quiz_attempt_item_user ON quiz_attempt_item(user_id, answered_at DESC);

COMMENT ON COLUMN quiz.owner_id IS 'Set for a personal practice quiz (hidden from the catalogue)';
COMMENT ON TABLE quiz_attempt_item IS 'Per-question result of each attempt, for the mistakes queue';
