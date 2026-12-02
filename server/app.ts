import { randomUUID } from "node:crypto";
import fs from "node:fs";
import http, { type IncomingMessage, type ServerResponse } from "node:http";
import path from "node:path";
import {
  hashPassword,
  parseCookieHeader,
  signToken,
  verifyPassword,
  verifyToken
} from "./auth.ts";
import type { DbAdapter } from "./db.ts";

const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".svg": "image/svg+xml"
};

function sendJson(res: ServerResponse, status: number, body: unknown, cookie?: string): void {
  const headers: Record<string, string> = {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store"
  };
  if (cookie) headers["Set-Cookie"] = cookie;
  res.writeHead(status, headers);
  res.end(JSON.stringify(body));
}

async function readJsonBody<T = Record<string, unknown>>(req: IncomingMessage): Promise<T> {
  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buf.length;
    if (total > 1024 * 1024) throw new Error("PAYLOAD_TOO_LARGE");
    chunks.push(buf);
  }
  const text = Buffer.concat(chunks).toString("utf8").trim();
  if (!text) return {} as T;
  return JSON.parse(text) as T;
}

function getAuthUserId(req: IncomingMessage): { uid: string; email: string } | null {
  const authHeader = req.headers.authorization;
  let token = "";
  if (authHeader && authHeader.startsWith("Bearer ")) {
    token = authHeader.slice(7).trim();
  } else {
    const cookies = parseCookieHeader(req.headers.cookie);
    token = cookies.omt_token || "";
  }
  if (!token) return null;
  const payload = verifyToken(token);
  return payload ? { uid: payload.uid, email: payload.email } : null;
}

function makeSessionCookie(token: string, maxAgeSeconds: number): string {
  return `omt_token=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSeconds}`;
}

export function createServerApp(db: DbAdapter, staticDir = path.resolve("dist")): http.Server {
  return http.createServer(async (req, res) => {
    const method = req.method || "GET";
    const url = new URL(req.url || "/", "http://localhost");
    const pathname = url.pathname;

    try {
      // ---------------------------------------------------------------------
      // Health check
      // ---------------------------------------------------------------------
      if (method === "GET" && pathname === "/api/health") {
        return sendJson(res, 200, { ok: true, time: new Date().toISOString() });
      }

      // ---------------------------------------------------------------------
      // Auth endpoints
      // ---------------------------------------------------------------------
      if (method === "POST" && pathname === "/api/auth/register") {
        const body = await readJsonBody<{ email?: string; password?: string }>(req);
        const email = String(body.email || "").trim().toLowerCase();
        const password = String(body.password || "");
        if (!email.includes("@") || password.length < 6) {
          return sendJson(res, 400, { error: "Email valid dan kata sandi minimal 6 karakter diperlukan." });
        }
        const existing = await db.query("SELECT id FROM users WHERE email = $1", [email]);
        if (existing.length > 0) {
          return sendJson(res, 409, { error: "Email sudah terdaftar." });
        }
        const uid = randomUUID();
        await db.execute(
          "INSERT INTO users (id, email, password_hash) VALUES ($1, $2, $3)",
          [uid, email, hashPassword(password)]
        );
        const token = signToken(uid, email);
        return sendJson(
          res,
          201,
          { user: { id: uid, email }, token },
          makeSessionCookie(token, 60 * 60 * 24 * 14)
        );
      }

      if (method === "POST" && pathname === "/api/auth/login") {
        const body = await readJsonBody<{ email?: string; password?: string }>(req);
        const email = String(body.email || "").trim().toLowerCase();
        const password = String(body.password || "");
        const rows = await db.query(
          "SELECT id, email, password_hash FROM users WHERE email = $1",
          [email]
        );
        const row = rows[0];
        if (!row || !verifyPassword(password, String(row.password_hash))) {
          return sendJson(res, 401, { error: "Email atau kata sandi salah." });
        }
        const uid = String(row.id);
        const token = signToken(uid, email);
        return sendJson(
          res,
          200,
          { user: { id: uid, email }, token },
          makeSessionCookie(token, 60 * 60 * 24 * 14)
        );
      }

      if (method === "POST" && pathname === "/api/auth/logout") {
        return sendJson(res, 200, { ok: true }, makeSessionCookie("", 0));
      }

      if (method === "GET" && pathname === "/api/auth/me") {
        const auth = getAuthUserId(req);
        if (!auth) return sendJson(res, 401, { error: "Belum masuk." });
        return sendJson(res, 200, { user: { id: auth.uid, email: auth.email } });
      }

      // ---------------------------------------------------------------------
      // Public bank catalog + optional child best scores
      // ---------------------------------------------------------------------
      if (method === "GET" && pathname === "/api/banks") {
        const banks = await db.query(
          `SELECT b.id, b.title, b.stage, b.topic, b.generator,
                  COUNT(q.id) AS curated_count
           FROM banks b
           LEFT JOIN questions q ON q.bank_id = b.id
           GROUP BY b.id, b.title, b.stage, b.topic, b.generator
           ORDER BY b.id ASC`
        );

        const childId = url.searchParams.get("child_id");
        const bestMap = new Map<number, { best_score: number; tries: number }>();
        const shiftMap = new Map<number, Record<string, number>>();

        if (childId) {
          const auth = getAuthUserId(req);
          if (!auth) return sendJson(res, 401, { error: "Belum masuk." });
          const owned = await db.query(
            "SELECT id FROM children WHERE id = $1 AND user_id = $2",
            [childId, auth.uid]
          );
          if (owned.length === 0) return sendJson(res, 404, { error: "Profil anak tidak ditemukan." });

          const scores = await db.query(
            "SELECT bank_id, best_score, tries FROM best_scores WHERE child_id = $1",
            [childId]
          );
          for (const row of scores) {
            bestMap.set(Number(row.bank_id), {
              best_score: Number(row.best_score),
              tries: Number(row.tries)
            });
          }

          const shiftRows = await db.query(
            `SELECT bank_id, seed_shift, MAX(score) AS best_score
             FROM attempts
             WHERE child_id = $1 AND finished_at IS NOT NULL AND mode <> 'retry'
             GROUP BY bank_id, seed_shift`,
            [childId]
          );
          for (const row of shiftRows) {
            const bid = Number(row.bank_id);
            const map = shiftMap.get(bid) || {};
            map[String(row.seed_shift)] = Number(row.best_score);
            shiftMap.set(bid, map);
          }
        }

        const result = banks.map(b => {
          const id = Number(b.id);
          const bs = bestMap.get(id);
          return {
            id,
            title: String(b.title),
            stage: Number(b.stage),
            topic: String(b.topic),
            generator: b.generator ? String(b.generator) : null,
            curated_count: Number(b.curated_count || 0),
            best_score: bs ? bs.best_score : null,
            tries: bs ? bs.tries : 0,
            best_by_shift: shiftMap.get(id) || {}
          };
        });
        return sendJson(res, 200, { banks: result });
      }

      const curatedMatch = pathname.match(/^\/api\/banks\/(\d+)\/curated$/);
      if (method === "GET" && curatedMatch) {
        const bankId = Number(curatedMatch[1]);
        const rows = await db.query(
          `SELECT q.id, q.bank_id, q.set_no, q.no, q.prompt, q.correct, q.explanation, q.difficulty, q.svg,
                  o.label, o.text
           FROM questions q
           JOIN question_options o ON o.question_id = q.id
           WHERE q.bank_id = $1
           ORDER BY q.set_no ASC, q.no ASC, o.label ASC`,
          [bankId]
        );
        const byId = new Map<string, Record<string, unknown>>();
        for (const r of rows) {
          const id = String(r.id);
          let entry = byId.get(id);
          if (!entry) {
            entry = {
              id,
              bank_id: Number(r.bank_id),
              set_no: Number(r.set_no),
              no: Number(r.no),
              prompt: String(r.prompt),
              correct: String(r.correct),
              explanation: String(r.explanation),
              difficulty: Number(r.difficulty),
              svg: r.svg ? String(r.svg) : undefined,
              options: {} as Record<string, string>
            };
            byId.set(id, entry);
          }
          (entry.options as Record<string, string>)[String(r.label)] = String(r.text);
        }
        return sendJson(res, 200, { questions: [...byId.values()] });
      }

      // ---------------------------------------------------------------------
      // Protected routes (memerlukan autentikasi orang tua)
      // ---------------------------------------------------------------------
      if (pathname.startsWith("/api/")) {
        const auth = getAuthUserId(req);
        if (!auth) return sendJson(res, 401, { error: "Autentikasi diperlukan." });

        // GET /api/children
        if (method === "GET" && pathname === "/api/children") {
          const children = await db.query(
            "SELECT id, user_id, nickname, grade, created_at FROM children WHERE user_id = $1 ORDER BY created_at ASC",
            [auth.uid]
          );
          return sendJson(res, 200, { children });
        }

        // POST /api/children
        if (method === "POST" && pathname === "/api/children") {
          const body = await readJsonBody<{ nickname?: string; grade?: number }>(req);
          const nickname = String(body.nickname || "").trim();
          const grade = Number(body.grade);
          if (!nickname || nickname.length > 30 || !Number.isInteger(grade) || grade < 1 || grade > 6) {
            return sendJson(res, 400, { error: "Nama panggilan (1–30 huruf) dan kelas (1–6) wajib valid." });
          }
          const cid = randomUUID();
          await db.execute(
            "INSERT INTO children (id, user_id, nickname, grade) VALUES ($1, $2, $3, $4)",
            [cid, auth.uid, nickname, grade]
          );
          const created = await db.query(
            "SELECT id, user_id, nickname, grade, created_at FROM children WHERE id = $1",
            [cid]
          );
          return sendJson(res, 201, { child: created[0] });
        }

        // Child-specific routes
        const childMatch = pathname.match(/^\/api\/children\/([^/]+)(?:\/(progress|plan|export|import-local|data))?$/);
        if (childMatch) {
          const childId = decodeURIComponent(childMatch[1]);
          const sub = childMatch[2] || "";

          const owned = await db.query(
            "SELECT id, user_id, nickname, grade, created_at FROM children WHERE id = $1 AND user_id = $2",
            [childId, auth.uid]
          );
          if (owned.length === 0) {
            return sendJson(res, 404, { error: "Profil anak tidak ditemukan." });
          }
          const child = owned[0];

          // DELETE /api/children/:id (hapus profil + semua data secara cascade)
          if (method === "DELETE" && sub === "") {
            await db.execute("DELETE FROM children WHERE id = $1 AND user_id = $2", [childId, auth.uid]);
            return sendJson(res, 200, { ok: true, deleted_child_id: childId });
          }

          // DELETE /api/children/:id/data (UU PDP: hapus seluruh riwayat & rencana anak)
          if (method === "DELETE" && sub === "data") {
            await db.execute("DELETE FROM attempts WHERE child_id = $1", [childId]);
            await db.execute("DELETE FROM plans WHERE child_id = $1", [childId]);
            return sendJson(res, 200, { ok: true, cleared_child_id: childId });
          }

          // GET /api/children/:id/progress
          if (method === "GET" && sub === "progress") {
            const bestScores = await db.query(
              `SELECT bs.bank_id, bs.best_score, bs.tries, b.title, b.stage, b.topic
               FROM best_scores bs
               JOIN banks b ON b.id = bs.bank_id
               WHERE bs.child_id = $1
               ORDER BY bs.bank_id ASC`,
              [childId]
            );
            const recentAttempts = await db.query(
              `SELECT a.id, a.bank_id, b.title, a.seed_shift, a.mode, a.total_questions,
                      a.score, a.started_at, a.finished_at, a.duration_s
               FROM attempts a
               JOIN banks b ON b.id = a.bank_id
               WHERE a.child_id = $1 AND a.finished_at IS NOT NULL
               ORDER BY a.started_at DESC
               LIMIT 50`,
              [childId]
            );
            const wrongAnswers = await db.query(
              `SELECT aa.prompt, aa.options, aa.correct, aa.chosen, aa.explanation, a.bank_id
               FROM attempt_answers aa
               JOIN attempts a ON a.id = aa.attempt_id
               WHERE a.child_id = $1 AND aa.is_correct = $2
               ORDER BY a.started_at DESC
               LIMIT 50`,
              [childId, process.env.DATABASE_URL ? false : 0]
            );
            return sendJson(res, 200, {
              child,
              best_scores: bestScores,
              attempts: recentAttempts,
              recent_wrong: wrongAnswers
            });
          }

          // GET /api/children/:id/plan
          if (method === "GET" && sub === "plan") {
            const plans = await db.query(
              "SELECT id, child_id, starts_on, ends_on FROM plans WHERE child_id = $1 ORDER BY starts_on DESC LIMIT 1",
              [childId]
            );
            const plan = plans[0];
            if (!plan) return sendJson(res, 200, { plan: null });
            const items = await db.query(
              `SELECT pi.id, pi.plan_id, pi.bank_id, b.title, pi.week_start, pi.target_min, pi.done_at
               FROM plan_items pi
               JOIN banks b ON b.id = pi.bank_id
               WHERE pi.plan_id = $1
               ORDER BY pi.week_start ASC, pi.bank_id ASC`,
              [String(plan.id)]
            );
            return sendJson(res, 200, { plan: { ...plan, items } });
          }

          // PUT /api/children/:id/plan
          if (method === "PUT" && sub === "plan") {
            const body = await readJsonBody<{
              starts_on?: string;
              ends_on?: string;
              items?: Array<{ bank_id: number; week_start: string; target_min?: number; done_at?: string | null }>;
              toggle_item_id?: string;
            }>(req);

            if (body.toggle_item_id) {
              const existingItem = await db.query(
                `SELECT pi.id, pi.done_at
                 FROM plan_items pi
                 JOIN plans p ON p.id = pi.plan_id
                 WHERE pi.id = $1 AND p.child_id = $2`,
                [body.toggle_item_id, childId]
              );
              if (existingItem.length === 0) {
                return sendJson(res, 404, { error: "Item rencana tidak ditemukan." });
              }
              const nextDone = existingItem[0].done_at ? null : new Date().toISOString();
              await db.execute("UPDATE plan_items SET done_at = $1 WHERE id = $2", [
                nextDone,
                body.toggle_item_id
              ]);
              return sendJson(res, 200, { ok: true, done_at: nextDone });
            }

            const startsOn = String(body.starts_on || new Date().toISOString().slice(0, 10));
            const endsOn = String(body.ends_on || startsOn);
            const items = Array.isArray(body.items) ? body.items : [];

            await db.execute("DELETE FROM plans WHERE child_id = $1", [childId]);
            const planId = randomUUID();
            await db.execute(
              "INSERT INTO plans (id, child_id, starts_on, ends_on) VALUES ($1, $2, $3, $4)",
              [planId, childId, startsOn, endsOn]
            );
            for (const it of items) {
              const bankId = Number(it.bank_id);
              if (!Number.isInteger(bankId) || bankId < 1 || bankId > 20) continue;
              await db.execute(
                `INSERT INTO plan_items (id, plan_id, bank_id, week_start, target_min, done_at)
                 VALUES ($1, $2, $3, $4, $5, $6)`,
                [
                  randomUUID(),
                  planId,
                  bankId,
                  String(it.week_start || startsOn),
                  Number(it.target_min || 20),
                  it.done_at ?? null
                ]
              );
            }
            return sendJson(res, 200, { ok: true, plan_id: planId });
          }

          // GET /api/children/:id/export (UU PDP: ekspor lengkap JSON)
          if (method === "GET" && sub === "export") {
            const attempts = await db.query(
              "SELECT * FROM attempts WHERE child_id = $1 ORDER BY started_at ASC",
              [childId]
            );
            const answers = await db.query(
              `SELECT aa.* FROM attempt_answers aa
               JOIN attempts a ON a.id = aa.attempt_id
               WHERE a.child_id = $1
               ORDER BY aa.attempt_id ASC, aa.no ASC`,
              [childId]
            );
            const plans = await db.query("SELECT * FROM plans WHERE child_id = $1", [childId]);
            const planItems = await db.query(
              `SELECT pi.* FROM plan_items pi
               JOIN plans p ON p.id = pi.plan_id
               WHERE p.child_id = $1`,
              [childId]
            );
            return sendJson(res, 200, {
              exported_at: new Date().toISOString(),
              child,
              attempts,
              attempt_answers: answers,
              plans,
              plan_items: planItems
            });
          }

          // POST /api/children/:id/import-local (migrasi skor localStorage Fase 1 → Fase 2)
          if (method === "POST" && sub === "import-local") {
            const body = await readJsonBody<{ prog?: Record<string, number> }>(req);
            const prog = body.prog && typeof body.prog === "object" ? body.prog : {};
            let imported = 0;
            const now = new Date().toISOString();
            for (const [k, rawScore] of Object.entries(prog)) {
              const bi = Number(k);
              const score = Number(rawScore);
              if (!Number.isInteger(bi) || bi < 0 || bi > 19) continue;
              if (!Number.isInteger(score) || score < 0 || score > 25) continue;
              const aid = randomUUID();
              await db.execute(
                `INSERT INTO attempts (id, child_id, bank_id, seed_shift, mode, total_questions, score, started_at, finished_at, duration_s)
                 VALUES ($1, $2, $3, 0, 'normal', 25, $4, $5, $5, NULL)`,
                [aid, childId, bi + 1, score, now]
              );
              imported += 1;
            }
            return sendJson(res, 200, { ok: true, imported });
          }
        }

        // POST /api/attempts
        if (method === "POST" && pathname === "/api/attempts") {
          const body = await readJsonBody<{
            child_id?: string;
            bank_id?: number;
            seed_shift?: number;
            mode?: "normal" | "retry" | "timed";
            total_questions?: number;
          }>(req);

          const childId = String(body.child_id || "");
          const bankId = Number(body.bank_id);
          const shift = Number.isInteger(body.seed_shift) ? Number(body.seed_shift) : 0;
          const mode = body.mode || "normal";
          const totalQ = Number.isInteger(body.total_questions) ? Number(body.total_questions) : 25;

          if (!Number.isInteger(bankId) || bankId < 1 || bankId > 20) {
            return sendJson(res, 400, { error: "bank_id harus 1–20." });
          }
          if (!["normal", "retry", "timed"].includes(mode)) {
            return sendJson(res, 400, { error: "mode tidak valid." });
          }
          if (totalQ < 1 || totalQ > 25) {
            return sendJson(res, 400, { error: "total_questions harus 1–25." });
          }

          const owned = await db.query(
            "SELECT id FROM children WHERE id = $1 AND user_id = $2",
            [childId, auth.uid]
          );
          if (owned.length === 0) {
            return sendJson(res, 404, { error: "Profil anak tidak ditemukan." });
          }

          const aid = randomUUID();
          const now = new Date().toISOString();
          await db.execute(
            `INSERT INTO attempts (id, child_id, bank_id, seed_shift, mode, total_questions, started_at)
             VALUES ($1, $2, $3, $4, $5, $6, $7)`,
            [aid, childId, bankId, shift, mode, totalQ, now]
          );
          return sendJson(res, 201, { attempt_id: aid, started_at: now });
        }

        // PUT /api/attempts/:id
        const attemptMatch = pathname.match(/^\/api\/attempts\/([^/]+)$/);
        if (method === "PUT" && attemptMatch) {
          const attemptId = decodeURIComponent(attemptMatch[1]);
          const owned = await db.query(
            `SELECT a.id FROM attempts a
             JOIN children c ON c.id = a.child_id
             WHERE a.id = $1 AND c.user_id = $2`,
            [attemptId, auth.uid]
          );
          if (owned.length === 0) {
            return sendJson(res, 404, { error: "Sesi latihan tidak ditemukan." });
          }

          const body = await readJsonBody<{
            answers?: Array<{
              no: number;
              question_id?: string | null;
              prompt: string;
              options: Record<string, string>;
              correct: string;
              chosen?: string | null;
              explanation: string;
            }>;
            finished_at?: string;
            duration_s?: number;
          }>(req);

          const answers = Array.isArray(body.answers) ? body.answers : [];
          let score = 0;

          await db.execute("DELETE FROM attempt_answers WHERE attempt_id = $1", [attemptId]);

          const isPg = Boolean(process.env.DATABASE_URL);
          for (const ans of answers) {
            const isCorrect = ans.chosen === ans.correct;
            if (isCorrect) score += 1;
            await db.execute(
              `INSERT INTO attempt_answers (attempt_id, no, question_id, prompt, options, correct, chosen, explanation, is_correct)
               VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
              [
                attemptId,
                Number(ans.no),
                ans.question_id ?? null,
                String(ans.prompt),
                JSON.stringify(ans.options),
                String(ans.correct),
                ans.chosen ?? null,
                String(ans.explanation),
                isPg ? isCorrect : isCorrect ? 1 : 0
              ]
            );
          }

          const finishedAt = body.finished_at || new Date().toISOString();
          const durationS = typeof body.duration_s === "number" ? Math.max(0, Math.round(body.duration_s)) : null;

          await db.execute(
            "UPDATE attempts SET score = $1, finished_at = $2, duration_s = $3 WHERE id = $4",
            [score, finishedAt, durationS, attemptId]
          );
          return sendJson(res, 200, { ok: true, score, finished_at: finishedAt });
        }

        return sendJson(res, 404, { error: "Endpoint API tidak ditemukan." });
      }

      // ---------------------------------------------------------------------
      // Static file serving untuk build frontend (dist/)
      // ---------------------------------------------------------------------
      if (method === "GET" && fs.existsSync(staticDir)) {
        const cleanPath = pathname === "/" ? "/index.html" : pathname;
        const resolved = path.resolve(staticDir, `.${cleanPath}`);
        if (resolved.startsWith(staticDir) && fs.existsSync(resolved) && fs.statSync(resolved).isFile()) {
          const ext = path.extname(resolved);
          res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream" });
          fs.createReadStream(resolved).pipe(res);
          return;
        }
        const indexHtml = path.join(staticDir, "index.html");
        if (fs.existsSync(indexHtml)) {
          res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
          fs.createReadStream(indexHtml).pipe(res);
          return;
        }
      }

      sendJson(res, 404, { error: "Tidak ditemukan." });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Kesalahan internal.";
      const status = message === "PAYLOAD_TOO_LARGE" ? 413 : 500;
      sendJson(res, status, { error: status === 413 ? "Ukuran permintaan terlalu besar." : "Terjadi kesalahan server." });
    }
  });
}
