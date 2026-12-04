-- ============================================
-- Auth Service Database Schema
-- Database: securitydb
--   psql -h localhost -p 6543 -U postgres -d securitydb -f auth-service/schema.sql
-- Safe to re-run: every statement is idempotent. Matches the live DB (ddl-auto=validate).
-- ============================================

CREATE TABLE IF NOT EXISTS role (
    id        SERIAL PRIMARY KEY,
    role_name VARCHAR(45) NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS users (
    id       SERIAL PRIMARY KEY,
    username TEXT NOT NULL,
    password TEXT NOT NULL,
    enabled  BOOLEAN DEFAULT TRUE,
    email    TEXT
);

CREATE TABLE IF NOT EXISTS user_role (
    user_id INTEGER NOT NULL,
    role_id INTEGER NOT NULL,
    CONSTRAINT user_role_pkey PRIMARY KEY (user_id, role_id),
    CONSTRAINT fk_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fd_user FOREIGN KEY (role_id) REFERENCES role(id) ON DELETE CASCADE
);

-- One account per username. Before this, a retried POST /auth/register could create
-- duplicates. Check first on an existing DB:
--   SELECT username, count(*) FROM users GROUP BY username HAVING count(*) > 1;
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'users_username_key') THEN
        ALTER TABLE users ADD CONSTRAINT users_username_key UNIQUE (username);
    END IF;
END $$;

-- Every new account gets ROLE_USER (RegistrationService looks it up by name).
INSERT INTO role (role_name) VALUES ('ROLE_USER') ON CONFLICT (role_name) DO NOTHING;

-- B4: admins manage the question bank (/admin, /question/all|import, PUT/DELETE /question/{id}).
-- Grant it by hand; the user signs in again to get a token carrying the role:
--   INSERT INTO user_role (user_id, role_id)
--   SELECT u.id, r.id FROM users u, role r WHERE u.username = '<username>' AND r.role_name = 'ROLE_ADMIN'
--   ON CONFLICT DO NOTHING;
INSERT INTO role (role_name) VALUES ('ROLE_ADMIN') ON CONFLICT (role_name) DO NOTHING;
