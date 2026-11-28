-- Skema Fase 2: PostgreSQL (sesuai database.md + penyempurnaan v2)
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS users (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email         TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS children (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  nickname   TEXT NOT NULL,
  grade      SMALLINT NOT NULL CHECK (grade BETWEEN 1 AND 6),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS banks (
  id        SMALLINT PRIMARY KEY CHECK (id BETWEEN 1 AND 20),
  title     TEXT NOT NULL,
  stage     SMALLINT NOT NULL CHECK (stage BETWEEN 1 AND 4),
  topic     TEXT NOT NULL,
  generator TEXT
);

CREATE TABLE IF NOT EXISTS questions (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  bank_id     SMALLINT NOT NULL REFERENCES banks(id),
  set_no      SMALLINT NOT NULL DEFAULT 1 CHECK (set_no >= 1),
  no          SMALLINT NOT NULL CHECK (no BETWEEN 1 AND 25),
  prompt      TEXT NOT NULL,
  correct     CHAR(1) NOT NULL CHECK (correct IN ('A','B','C','D','E')),
  explanation TEXT NOT NULL,
  difficulty  SMALLINT NOT NULL DEFAULT 1 CHECK (difficulty BETWEEN 1 AND 3),
  svg         TEXT,
  UNIQUE (bank_id, set_no, no)
);

CREATE TABLE IF NOT EXISTS question_options (
  question_id UUID NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
  label       CHAR(1) NOT NULL CHECK (label IN ('A','B','C','D','E')),
  text        TEXT NOT NULL,
  PRIMARY KEY (question_id, label)
);

CREATE TABLE IF NOT EXISTS attempts (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  child_id        UUID NOT NULL REFERENCES children(id) ON DELETE CASCADE,
  bank_id         SMALLINT NOT NULL REFERENCES banks(id),
  seed_shift      INTEGER NOT NULL DEFAULT 0,
  mode            TEXT NOT NULL DEFAULT 'normal' CHECK (mode IN ('normal', 'retry', 'timed')),
  total_questions SMALLINT NOT NULL DEFAULT 25 CHECK (total_questions BETWEEN 1 AND 25),
  score           SMALLINT CHECK (score BETWEEN 0 AND 25),
  started_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  finished_at     TIMESTAMPTZ,
  duration_s      INTEGER
);
CREATE INDEX IF NOT EXISTS idx_attempts_child_bank ON attempts(child_id, bank_id, started_at DESC);

CREATE TABLE IF NOT EXISTS attempt_answers (
  attempt_id  UUID NOT NULL REFERENCES attempts(id) ON DELETE CASCADE,
  no          SMALLINT NOT NULL CHECK (no BETWEEN 1 AND 25),
  question_id UUID REFERENCES questions(id) ON DELETE SET NULL,
  prompt      TEXT NOT NULL,
  options     JSONB NOT NULL,
  correct     CHAR(1) NOT NULL,
  chosen      CHAR(1),
  explanation TEXT NOT NULL,
  is_correct  BOOLEAN NOT NULL,
  PRIMARY KEY (attempt_id, no)
);

CREATE TABLE IF NOT EXISTS plans (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  child_id   UUID NOT NULL REFERENCES children(id) ON DELETE CASCADE,
  starts_on  DATE NOT NULL,
  ends_on    DATE NOT NULL
);

CREATE TABLE IF NOT EXISTS plan_items (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_id    UUID NOT NULL REFERENCES plans(id) ON DELETE CASCADE,
  bank_id    SMALLINT NOT NULL REFERENCES banks(id),
  week_start DATE NOT NULL,
  target_min SMALLINT NOT NULL DEFAULT 20,
  done_at    TIMESTAMPTZ
);

CREATE OR REPLACE VIEW best_scores AS
SELECT child_id, bank_id, MAX(score) AS best_score, COUNT(*) AS tries
FROM attempts
WHERE finished_at IS NOT NULL AND mode <> 'retry'
GROUP BY child_id, bank_id;
