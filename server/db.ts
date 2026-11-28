import { randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import type { CuratedQuestionInput } from "../src/types.ts";
import { BANKS_META } from "../src/engine/generators.ts";

export interface DbRow {
  [key: string]: unknown;
}

export interface DbAdapter {
  query(sql: string, params?: unknown[]): Promise<DbRow[]>;
  execute(sql: string, params?: unknown[]): Promise<void>;
  close(): Promise<void>;
}

/**
 * Mengonversi placeholder PostgreSQL ($1, $2, ...) menjadi '?' untuk SQLite
 * sambil menjaga urutan parameter saat ada parameter yang dipakai ulang.
 */
function toSqliteQuery(sql: string, params: unknown[]): { sql: string; params: unknown[] } {
  const mappedParams: unknown[] = [];
  const converted = sql.replace(/\$(\d+)/g, (_, numStr) => {
    const idx = Number(numStr) - 1;
    mappedParams.push(params[idx]);
    return "?";
  });
  return { sql: converted, params: mappedParams };
}

export class SqliteAdapter implements DbAdapter {
  private db: DatabaseSync;

  constructor(filename: string) {
    if (filename !== ":memory:") {
      fs.mkdirSync(path.dirname(filename), { recursive: true });
    }
    this.db = new DatabaseSync(filename);
    this.db.exec("PRAGMA foreign_keys = ON;");
  }

  execRaw(sql: string): void {
    this.db.exec(sql);
  }

  async query(sql: string, params: unknown[] = []): Promise<DbRow[]> {
    const q = toSqliteQuery(sql, params);
    return this.db.prepare(q.sql).all(...(q.params as never[])) as DbRow[];
  }

  async execute(sql: string, params: unknown[] = []): Promise<void> {
    const q = toSqliteQuery(sql, params);
    this.db.prepare(q.sql).run(...(q.params as never[]));
  }

  async close(): Promise<void> {
    this.db.close();
  }
}

export async function createDbAdapter(options?: {
  sqlitePath?: string;
  databaseUrl?: string;
}): Promise<DbAdapter> {
  const dbUrl = options?.databaseUrl ?? process.env.DATABASE_URL;
  if (dbUrl) {
    const { Pool } = await import("pg");
    const pool = new Pool({ connectionString: dbUrl });
    const migSql = fs.readFileSync(
      path.resolve("db/migrations/001_init_postgres.sql"),
      "utf8"
    );
    await pool.query(migSql);
    return {
      async query(sql: string, params: unknown[] = []): Promise<DbRow[]> {
        const res = await pool.query(sql, params);
        return res.rows as DbRow[];
      },
      async execute(sql: string, params: unknown[] = []): Promise<void> {
        await pool.query(sql, params);
      },
      async close(): Promise<void> {
        await pool.end();
      }
    };
  }

  const sqliteFile = options?.sqlitePath ?? path.resolve("data/olimpiade.db");
  const adapter = new SqliteAdapter(sqliteFile);
  const migSql = fs.readFileSync(
    path.resolve("db/migrations/001_init_sqlite.sql"),
    "utf8"
  );
  adapter.execRaw(migSql);
  return adapter;
}

export async function seedBanksAndCurated(db: DbAdapter): Promise<void> {
  for (const bank of BANKS_META) {
    await db.execute(
      `INSERT INTO banks (id, title, stage, topic, generator)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (id) DO UPDATE SET title = $2, stage = $3, topic = $4, generator = $5`,
      [bank.id, bank.title, bank.stage, bank.topic, bank.generator]
    );
  }

  const curatedPath = path.resolve("src/data/curated-questions.json");
  if (!fs.existsSync(curatedPath)) return;
  const items = JSON.parse(fs.readFileSync(curatedPath, "utf8")) as CuratedQuestionInput[];

  for (const item of items) {
    const existing = await db.query(
      "SELECT id FROM questions WHERE bank_id = $1 AND set_no = $2 AND no = $3",
      [item.bank_id, item.set_no, item.no]
    );
    const qId = existing[0] ? String(existing[0].id) : randomUUID();

    if (!existing[0]) {
      await db.execute(
        `INSERT INTO questions (id, bank_id, set_no, no, prompt, correct, explanation, difficulty, svg)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        [
          qId,
          item.bank_id,
          item.set_no,
          item.no,
          item.prompt,
          item.correct,
          item.explanation,
          item.difficulty,
          item.svg ?? null
        ]
      );
    } else {
      await db.execute(
        `UPDATE questions SET prompt = $2, correct = $3, explanation = $4, difficulty = $5, svg = $6 WHERE id = $1`,
        [
          qId,
          item.prompt,
          item.correct,
          item.explanation,
          item.difficulty,
          item.svg ?? null
        ]
      );
    }

    const labels = ["A", "B", "C", "D", "E"] as const;
    for (const label of labels) {
      await db.execute(
        `INSERT INTO question_options (question_id, label, text)
         VALUES ($1, $2, $3)
         ON CONFLICT (question_id, label) DO UPDATE SET text = $3`,
        [qId, label, item.options[label]]
      );
    }
  }
}
