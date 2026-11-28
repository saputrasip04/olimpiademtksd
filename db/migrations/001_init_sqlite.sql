-- Skema SQLite (kompatibel penuh dengan PostgreSQL di 001_init_postgres.sql)
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  id            TEXT PRIMARY KEY,
  email         TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  created_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS children (
  id         TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  nickname   TEXT NOT NULL,
  grade      INTEGER NOT NULL CHECK (grade BETWEEN 1 AND 6),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS banks (
  id        INTEGER PRIMARY KEY CHECK (id BETWEEN 1 AND 20),
  title     TEXT NOT NULL,
  stage     INTEGER NOT NULL CHECK (stage BETWEEN 1 AND 4),
  topic     TEXT NOT NULL,
  generator TEXT
);

CREATE TABLE IF NOT EXISTS questions (
  id          TEXT PRIMARY KEY,
  bank_id     INTEGER NOT NULL REFERENCES banks(id),
  set_no      INTEGER NOT NULL DEFAULT 1 CHECK (set_no >= 1),
  no          INTEGER NOT NULL CHECK (no BETWEEN 1 AND 25),
  prompt      TEXT NOT NULL,
  correct     TEXT NOT NULL CHECK (correct IN ('A','B','C','D','E')),
  explanation TEXT NOT NULL,
  difficulty  INTEGER NOT NULL DEFAULT 1 CHECK (difficulty BETWEEN 1 AND 3),
  svg         TEXT,
  UNIQUE (bank_id, set_no, no)
);

CREATE TABLE IF NOT EXISTS question_options (
  question_id TEXT NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
  label       TEXT NOT NULL CHECK (label IN ('A','B','C','D','E')),
  text        TEXT NOT NULL,
  PRIMARY KEY (question_id, label)
);

CREATE TABLE IF NOT EXISTS attempts (
  id              TEXT PRIMARY KEY,
  child_id        TEXT NOT NULL REFERENCES children(id) ON DELETE CASCADE,
  bank_id         INTEGER NOT NULL REFERENCES banks(id),
  seed_shift      INTEGER NOT NULL DEFAULT 0,
  mode            TEXT NOT NULL DEFAULT 'normal' CHECK (mode IN ('normal', 'retry', 'timed')),
  total_questions INTEGER NOT NULL DEFAULT 25 CHECK (total_questions BETWEEN 1 AND 25),
  score           INTEGER CHECK (score BETWEEN 0 AND 25),
  started_at      TEXT NOT NULL DEFAULT (datetime('now')),
  finished_at     TEXT,
  duration_s      INTEGER
);
CREATE INDEX IF NOT EXISTS idx_attempts_child_bank ON attempts(child_id, bank_id, started_at DESC);

CREATE TABLE IF NOT EXISTS attempt_answers (
  attempt_id  TEXT NOT NULL REFERENCES attempts(id) ON DELETE CASCADE,
  no          INTEGER NOT NULL CHECK (no BETWEEN 1 AND 25),
  question_id TEXT REFERENCES questions(id) ON DELETE SET NULL,
  prompt      TEXT NOT NULL,
  options     TEXT NOT NULL,
  correct     TEXT NOT NULL,
  chosen      TEXT,
  explanation TEXT NOT NULL,
  is_correct  INTEGER NOT NULL CHECK (is_correct IN (0, 1)),
  PRIMARY KEY (attempt_id, no)
);

CREATE TABLE IF NOT EXISTS plans (
  id         TEXT PRIMARY KEY,
  child_id   TEXT NOT NULL REFERENCES children(id) ON DELETE CASCADE,
  starts_on  TEXT NOT NULL,
  ends_on    TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS plan_items (
  id         TEXT PRIMARY KEY,
  plan_id    TEXT NOT NULL REFERENCES plans(id) ON DELETE CASCADE,
  bank_id    INTEGER NOT NULL REFERENCES banks(id),
  week_start TEXT NOT NULL,
  target_min INTEGER NOT NULL DEFAULT 20,
  done_at    TEXT
);

CREATE VIEW IF NOT EXISTS best_scores AS
SELECT child_id, bank_id, MAX(score) AS best_score, COUNT(*) AS tries
FROM attempts
WHERE finished_at IS NOT NULL AND mode != 'retry'
GROUP BY child_id, bank_id;
