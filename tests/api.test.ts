import type http from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createServerApp } from "../server/app.ts";
import { createDbAdapter, seedBanksAndCurated, type DbAdapter } from "../server/db.ts";

describe("API Backend Fase 4 & Privasi Data Anak", () => {
  let db: DbAdapter;
  let server: http.Server;
  let baseUrl = "";

  beforeAll(async () => {
    db = await createDbAdapter({ sqlitePath: ":memory:" });
    await seedBanksAndCurated(db);
    server = createServerApp(db);
    await new Promise<void>(resolve => server.listen(0, "127.0.0.1", resolve));
    const port = (server.address() as AddressInfo).port;
    baseUrl = `http://127.0.0.1:${port}`;
  });

  afterAll(async () => {
    await new Promise<void>((resolve, reject) => server.close(err => (err ? reject(err) : resolve())));
    await db.close();
  });

  async function apiCall(path: string, opts: RequestInit = {}, token?: string) {
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (token) headers.Authorization = `Bearer ${token}`;
    const res = await fetch(`${baseUrl}${path}`, { ...opts, headers: { ...headers, ...(opts.headers || {}) } });
    const json = await res.json();
    return { status: res.status, json };
  }

  it("menyediakan katalog 20 bank dan soal kurasi", async () => {
    const banksRes = await apiCall("/api/banks");
    expect(banksRes.status).toBe(200);
    expect(banksRes.json.banks).toHaveLength(20);

    const curatedRes = await apiCall("/api/banks/7/curated");
    expect(curatedRes.status).toBe(200);
    expect(curatedRes.json.questions.length).toBeGreaterThan(0);
  });

  it("mengelola registrasi, login, profil anak, isolasi antar akun, sesi latihan, rencana, ekspor, dan hapus cascade", async () => {
    // 1. Register orang tua A
    const regA = await apiCall("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({ email: "ortuA@contoh.id", password: "rahasia123" })
    });
    expect(regA.status).toBe(201);
    const tokenA = regA.json.token as string;

    // Register orang tua B untuk uji isolasi akses
    const regB = await apiCall("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({ email: "ortuB@contoh.id", password: "rahasia123" })
    });
    const tokenB = regB.json.token as string;

    // 2. Buat profil anak untuk A
    const childRes = await apiCall(
      "/api/children",
      { method: "POST", body: JSON.stringify({ nickname: "Rafi", grade: 2 }) },
      tokenA
    );
    expect(childRes.status).toBe(201);
    const childId = childRes.json.child.id as string;

    // Pastikan orang tua B tidak bisa mengakses profil anak milik A
    const forbiddenProg = await apiCall(`/api/children/${childId}/progress`, {}, tokenB);
    expect(forbiddenProg.status).toBe(404);

    // 3. Impor skor localStorage Fase 1 → Fase 2
    const imp = await apiCall(
      `/api/children/${childId}/import-local`,
      { method: "POST", body: JSON.stringify({ prog: { "0": 21, "4": 24 } }) },
      tokenA
    );
    expect(imp.status).toBe(200);
    expect(imp.json.imported).toBe(2);

    // 4. Mulai & selesaikan sesi normal (Bank 2)
    const startNorm = await apiCall(
      "/api/attempts",
      {
        method: "POST",
        body: JSON.stringify({ child_id: childId, bank_id: 2, seed_shift: 1, mode: "normal", total_questions: 2 })
      },
      tokenA
    );
    expect(startNorm.status).toBe(201);

    const putNorm = await apiCall(
      `/api/attempts/${startNorm.json.attempt_id}`,
      {
        method: "PUT",
        body: JSON.stringify({
          duration_s: 120,
          answers: [
            {
              no: 1,
              prompt: "50 − 20 = ...",
              options: { A: "20", B: "30", C: "40", D: "10", E: "70" },
              correct: "B",
              chosen: "B",
              explanation: "50 − 20 = 30."
            },
            {
              no: 2,
              prompt: "45 − 18 = ...",
              options: { A: "25", B: "26", C: "27", D: "28", E: "37" },
              correct: "C",
              chosen: "A",
              explanation: "45 − 18 = 27."
            }
          ]
        })
      },
      tokenA
    );
    expect(putNorm.status).toBe(200);
    expect(putNorm.json.score).toBe(1);

    // 5. Sesi mode retry tidak boleh memengaruhi best_scores
    const startRetry = await apiCall(
      "/api/attempts",
      {
        method: "POST",
        body: JSON.stringify({ child_id: childId, bank_id: 2, seed_shift: 0, mode: "retry", total_questions: 1 })
      },
      tokenA
    );
    await apiCall(
      `/api/attempts/${startRetry.json.attempt_id}`,
      {
        method: "PUT",
        body: JSON.stringify({
          duration_s: 20,
          answers: [
            {
              no: 1,
              prompt: "45 − 18 = ...",
              options: { A: "25", B: "26", C: "27", D: "28", E: "37" },
              correct: "C",
              chosen: "C",
              explanation: "45 − 18 = 27."
            }
          ]
        })
      },
      tokenA
    );

    const prog = await apiCall(`/api/children/${childId}/progress`, {}, tokenA);
    expect(prog.status).toBe(200);
    const bank2Best = prog.json.best_scores.find((b: { bank_id: number }) => b.bank_id === 2);
    expect(bank2Best.best_score).toBe(1);
    expect(bank2Best.tries).toBe(1);

    const banksForChild = await apiCall(`/api/banks?child_id=${childId}`, {}, tokenA);
    const bank2Catalog = banksForChild.json.banks.find((b: { id: number }) => b.id === 2);
    expect(bank2Catalog.best_by_shift["1"]).toBe(1);

    // 6. Rencana belajar mingguan
    const savePlan = await apiCall(
      `/api/children/${childId}/plan`,
      {
        method: "PUT",
        body: JSON.stringify({
          starts_on: "2026-12-01",
          ends_on: "2026-12-07",
          items: [{ bank_id: 1, week_start: "2026-12-01", target_min: 20 }]
        })
      },
      tokenA
    );
    expect(savePlan.status).toBe(200);

    const planRes = await apiCall(`/api/children/${childId}/plan`, {}, tokenA);
    expect(planRes.json.plan.items).toHaveLength(1);

    // 7. Ekspor JSON (UU PDP)
    const exp = await apiCall(`/api/children/${childId}/export`, {}, tokenA);
    expect(exp.status).toBe(200);
    expect(exp.json.child.nickname).toBe("Rafi");
    expect(exp.json.attempts.length).toBeGreaterThanOrEqual(4);

    // 8. Hapus anak secara cascade
    const del = await apiCall(`/api/children/${childId}`, { method: "DELETE" }, tokenA);
    expect(del.status).toBe(200);
    const afterDel = await apiCall(`/api/children/${childId}/progress`, {}, tokenA);
    expect(afterDel.status).toBe(404);
  });
});
