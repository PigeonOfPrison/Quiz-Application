-- ============================================
-- Question Service Database Schema
-- Database: questiondb
-- ============================================

-- Drop existing types and tables if they exist (optional, uncomment if needed)
-- DROP TABLE IF EXISTS question CASCADE;
-- DROP TYPE IF EXISTS difficulty CASCADE;

-- ============================================
-- Custom Type: difficulty
-- Description: Enum for question difficulty levels
-- ============================================
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'difficulty') THEN
        CREATE TYPE difficulty AS ENUM ('easy', 'medium', 'hard', 'insane');
    END IF;
END $$;

-- ============================================
-- Create CAST for varchar to difficulty conversion
-- This allows implicit casting from varchar to difficulty enum
-- Required for JPA/Hibernate compatibility
-- ============================================
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_cast 
        WHERE castsource = 'varchar'::regtype 
        AND casttarget = 'difficulty'::regtype
    ) THEN
        CREATE CAST (varchar AS difficulty) WITH INOUT AS IMPLICIT;
    END IF;
END $$;

-- ============================================
-- Table: question
-- Description: Stores questions with multiple choice options
-- ============================================
CREATE TABLE IF NOT EXISTS question (
    id SERIAL PRIMARY KEY,
    category VARCHAR(45),
    difficulty_level difficulty NOT NULL,
    question_title TEXT NOT NULL,
    option1 VARCHAR(255) NOT NULL,
    option2 VARCHAR(255) NOT NULL,
    option3 VARCHAR(255) NOT NULL,
    option4 VARCHAR(255) NOT NULL,
    answer VARCHAR(255) NOT NULL,
    hint TEXT,
    CONSTRAINT question_title_not_empty CHECK (question_title <> ''),
    CONSTRAINT question_option1_not_empty CHECK (option1 <> ''),
    CONSTRAINT question_option2_not_empty CHECK (option2 <> ''),
    CONSTRAINT question_option3_not_empty CHECK (option3 <> ''),
    CONSTRAINT question_option4_not_empty CHECK (option4 <> ''),
    CONSTRAINT question_answer_not_empty CHECK (answer <> '')
);

-- ============================================
-- Indexes for better query performance
-- ============================================
CREATE INDEX IF NOT EXISTS idx_question_category ON question(category);
CREATE INDEX IF NOT EXISTS idx_question_difficulty ON question(difficulty_level);
CREATE INDEX IF NOT EXISTS idx_question_category_difficulty ON question(category, difficulty_level);

-- ============================================
-- Sample Data (Optional - uncomment to insert)
-- ============================================
/*
INSERT INTO question (category, difficulty_level, question_title, option1, option2, option3, option4, answer, hint) VALUES
    ('Java', 'easy', 'What is the default value of a boolean variable in Java?', 'true', 'false', 'null', '0', 'false', 'Think about primitive types'),
    ('Java', 'medium', 'Which keyword is used to prevent inheritance in Java?', 'static', 'final', 'private', 'protected', 'final', 'This keyword has multiple uses'),
    ('Java', 'hard', 'What is the time complexity of HashMap get() operation?', 'O(1)', 'O(n)', 'O(log n)', 'O(n²)', 'O(1)', 'Average case scenario'),
    ('Spring Boot', 'easy', 'Which annotation is used to mark a class as a REST controller?', '@Controller', '@RestController', '@Service', '@Component', '@RestController', 'Combines @Controller and @ResponseBody'),
    ('Spring Boot', 'medium', 'What is the default port for Spring Boot applications?', '8080', '8000', '3000', '9090', '8080', 'Most common development port'),
    ('Database', 'easy', 'What does SQL stand for?', 'Structured Query Language', 'Simple Query Language', 'Standard Query Language', 'Structured Question Language', 'Structured Query Language', 'Standard database language'),
    ('Database', 'hard', 'Which normal form eliminates transitive dependencies?', '1NF', '2NF', '3NF', 'BCNF', '3NF', 'Think about indirect dependencies'),
    ('General', 'easy', 'What does HTTP stand for?', 'HyperText Transfer Protocol', 'High Transfer Text Protocol', 'HyperText Transmission Protocol', 'High Text Transfer Protocol', 'HyperText Transfer Protocol', 'Web protocol'),
    ('General', 'medium', 'Which design pattern ensures only one instance of a class exists?', 'Factory', 'Singleton', 'Builder', 'Prototype', 'Singleton', 'One instance globally'),
    ('General', 'insane', 'What is the maximum value of a signed 32-bit integer?', '2147483647', '4294967295', '2147483648', '4294967296', '2147483647', '2^31 - 1');
*/

-- ============================================
-- Comments on Tables and Columns
-- ============================================
COMMENT ON TABLE question IS 'Stores quiz questions with multiple choice options and answers';
COMMENT ON TYPE difficulty IS 'Enumeration for question difficulty levels: easy, medium, hard, insane';

COMMENT ON COLUMN question.id IS 'Auto-generated primary key';
COMMENT ON COLUMN question.category IS 'Category of the question (e.g., Java, Spring Boot, Database)';
COMMENT ON COLUMN question.difficulty_level IS 'Difficulty level of the question';
COMMENT ON COLUMN question.question_title IS 'The actual question text';
COMMENT ON COLUMN question.option1 IS 'First multiple choice option';
COMMENT ON COLUMN question.option2 IS 'Second multiple choice option';
COMMENT ON COLUMN question.option3 IS 'Third multiple choice option';
COMMENT ON COLUMN question.option4 IS 'Fourth multiple choice option';
COMMENT ON COLUMN question.answer IS 'Correct answer to the question';
COMMENT ON COLUMN question.hint IS 'Optional hint to help answer the question';

-- ============================================
-- Useful Queries
-- ============================================

-- Get questions by category and difficulty
-- SELECT * FROM question WHERE category = 'Java' AND difficulty_level = 'medium';

-- Get random questions for a quiz
-- SELECT * FROM question WHERE category = 'Java' ORDER BY RANDOM() LIMIT 10;

-- Count questions by difficulty
-- SELECT difficulty_level, COUNT(*) as count FROM question GROUP BY difficulty_level;

-- Count questions by category
-- SELECT category, COUNT(*) as count FROM question GROUP BY category;

-- ============================================
-- B3: question types, option-number answers, NAT ranges, explanations
-- Idempotent; run after the table above exists.
--   MCQ: one right option.  MSQ: one or more, all-or-nothing.
--   NAT: a typed number, right when answer_min <= x <= answer_max.
-- question_title, the options and explanation are Markdown with $inline$ /
-- $$display$$ maths (KaTeX) and fenced code blocks.
-- ============================================
ALTER TABLE question ADD COLUMN IF NOT EXISTS question_type VARCHAR(3) NOT NULL DEFAULT 'MCQ';
ALTER TABLE question ADD COLUMN IF NOT EXISTS answer_options VARCHAR(20);
ALTER TABLE question ADD COLUMN IF NOT EXISTS answer_min NUMERIC(12,4);
ALTER TABLE question ADD COLUMN IF NOT EXISTS answer_max NUMERIC(12,4);
ALTER TABLE question ADD COLUMN IF NOT EXISTS explanation TEXT;

-- Existing MCQs: the right option number, from the answer text
UPDATE question
SET answer_options = CASE trim(answer)
        WHEN trim(option1) THEN '1' WHEN trim(option2) THEN '2'
        WHEN trim(option3) THEN '3' WHEN trim(option4) THEN '4' END
WHERE question_type = 'MCQ' AND answer_options IS NULL;

-- NAT questions have no options (the <> '' checks above still allow NULL)
ALTER TABLE question ALTER COLUMN option1 DROP NOT NULL;
ALTER TABLE question ALTER COLUMN option2 DROP NOT NULL;
ALTER TABLE question ALTER COLUMN option3 DROP NOT NULL;
ALTER TABLE question ALTER COLUMN option4 DROP NOT NULL;
-- hint is optional (as in CREATE TABLE above); some live DBs were created with it NOT NULL
ALTER TABLE question ALTER COLUMN hint DROP NOT NULL;

ALTER TABLE question DROP CONSTRAINT IF EXISTS question_type_valid;
ALTER TABLE question ADD CONSTRAINT question_type_valid CHECK (question_type IN ('MCQ', 'MSQ', 'NAT'));

ALTER TABLE question DROP CONSTRAINT IF EXISTS question_answer_key;
ALTER TABLE question ADD CONSTRAINT question_answer_key CHECK (
    (question_type = 'MCQ' AND answer_options ~ '^[1-4]$'
        AND option1 IS NOT NULL AND option2 IS NOT NULL AND option3 IS NOT NULL AND option4 IS NOT NULL)
 OR (question_type = 'MSQ' AND answer_options ~ '^[1-4](,[1-4]){0,3}$'
        AND option1 IS NOT NULL AND option2 IS NOT NULL AND option3 IS NOT NULL AND option4 IS NOT NULL)
 OR (question_type = 'NAT' AND answer_min IS NOT NULL AND answer_max IS NOT NULL AND answer_min <= answer_max)
);

COMMENT ON COLUMN question.question_type IS 'MCQ, MSQ or NAT';
COMMENT ON COLUMN question.answer_options IS 'MCQ/MSQ: right option numbers, sorted, comma separated (e.g. 1,3)';
COMMENT ON COLUMN question.answer_min IS 'NAT: lowest accepted answer (inclusive)';
COMMENT ON COLUMN question.answer_max IS 'NAT: highest accepted answer (inclusive)';
COMMENT ON COLUMN question.explanation IS 'Markdown shown on the result page after submitting';

-- B3 sample (optional, uncomment): one question of each type, with maths, code and explanations.
-- Then create a quiz from category 'GATE sample' (Create page, 3 questions).
/*
INSERT INTO question (category, difficulty_level, question_type, question_title, option1, option2, option3, option4,
                      answer, answer_options, answer_min, answer_max, hint, explanation) VALUES
    ('GATE sample', 'easy', 'MCQ', 'If $x^2 = 9$ and $x > 0$, what is $x$?', '$3$', '$-3$', '$9$', '$\sqrt{3}$',
     '$3$', '1', NULL, NULL, 'Positive root', '$\sqrt{9} = 3$; the root $-3$ is excluded by $x > 0$.'),
    ('GATE sample', 'medium', 'MSQ', E'After this code runs, which statements are true?\n\n```java\nint[] a = {1, 2, 3};\nint s = 0;\nfor (int x : a) s += x;\n```',
     '`s` is 6', '`a.length` is 3', '`s` is 3', '`a[3]` is 3',
     '`s` is 6; `a.length` is 3', '1,2', NULL, NULL, NULL, 'The loop adds **1 + 2 + 3**. Arrays are zero-indexed, so `a[3]` throws.'),
    ('GATE sample', 'medium', 'NAT', E'Evaluate, to two decimal places:\n\n$$\n\int_0^1 2x \, dx\n$$',
     NULL, NULL, NULL, NULL, '0.99 to 1.01', NULL, 0.99, 1.01, NULL, '$\int_0^1 2x \, dx = [x^2]_0^1 = 1$');
*/
