-- ============================================
-- User Data Service Database Schema
-- Database: userdb   (CREATE DATABASE userdb; then run this file)
-- psql -U postgres -h localhost -p 6543 -d userdb -f user-data/schema.sql
-- ============================================

-- One row per user. user_id is the auth-service users.id, taken from the
-- X-User-ID header the gateway sets from the verified JWT.
CREATE TABLE IF NOT EXISTS user_profile (
    user_id          BIGINT PRIMARY KEY,
    full_name        VARCHAR(100),
    college          VARCHAR(150),
    branch           VARCHAR(100),
    graduation_year  INTEGER,
    age              INTEGER,
    target_exam      VARCHAR(50),
    target_year      INTEGER,
    bio              VARCHAR(500),
    theme            VARCHAR(32),
    updated_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT user_profile_age_range CHECK (age IS NULL OR age BETWEEN 10 AND 100),
    CONSTRAINT user_profile_grad_year CHECK (graduation_year IS NULL OR graduation_year BETWEEN 1950 AND 2100),
    CONSTRAINT user_profile_target_year CHECK (target_year IS NULL OR target_year BETWEEN 2000 AND 2100)
);

COMMENT ON TABLE user_profile IS 'Editable profile details; identity (username, email) stays in auth-service';

-- Added in B6: the UI theme id (e.g. 'graphite'), applied on sign-in when the browser has none.
ALTER TABLE user_profile ADD COLUMN IF NOT EXISTS theme VARCHAR(32);

-- Revision: questions a user bookmarked (question ids live in question-service's questiondb).
CREATE TABLE IF NOT EXISTS bookmark (
    id          SERIAL PRIMARY KEY,
    user_id     BIGINT NOT NULL,
    question_id INTEGER NOT NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT bookmark_user_question UNIQUE (user_id, question_id)
);
CREATE INDEX IF NOT EXISTS idx_bookmark_user_time ON bookmark(user_id, created_at DESC);

COMMENT ON TABLE bookmark IS 'Bookmarked questions per user, for revision';
