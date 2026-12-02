import "./styles.css";
import { api } from "./api.ts";
import curatedData from "./data/curated-questions.json";
import { build, ST, TT } from "./engine/generators.ts";
import {
  defaultSettings,
  esc,
  getActiveChildId,
  getAttempts,
  getBankScore,
  getBankWrong,
  getProg,
  getSettings,
  getWrong,
  saveBankScore,
  saveBankWrong,
  setActiveChildId,
  setAttempts,
  setProg,
  setSettings,
  setWrong
} from "./storage.ts";
import type {
  AuthUser,
  BuiltQuestion,
  ChildProfile,
  CuratedQuestionInput
} from "./types.ts";

interface SessionState {
  bi: number;
  sh: number;
  qs: BuiltQuestion[];
  i: number;
  retry: boolean;
  draftList: Array<number | null>;
  lockedList: Array<number | null>;
  startedAt: number;
  attemptId: string | null;
}

const BANKS_PER_TOPIC = 5;

const curatedByBank = new Map<number, CuratedQuestionInput[]>();
for (const item of curatedData as CuratedQuestionInput[]) {
  const list = curatedByBank.get(item.bank_id) || [];
  list.push(item);
  curatedByBank.set(item.bank_id, list);
}

let S: SessionState | null = null;
let timerId: ReturnType<typeof setInterval> | null = null;
let noticeMsg = "";
let authUser: AuthUser | null = null;
let childrenList: ChildProfile[] = [];
let activeChildId: string | null = getActiveChildId();
let cloudBestScores: Record<string, number> = {};
let backendOnline = false;

function applyTheme(): void {
  const st = getSettings();
  const root = document.documentElement;
  if (st.theme === "dark" || st.theme === "light") {
    root.setAttribute("data-theme", st.theme);
  } else {
    root.removeAttribute("data-theme");
  }
}

function stopTimer(): void {
  if (timerId !== null) {
    clearInterval(timerId);
    timerId = null;
  }
}

function formatClock(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function toggleFullscreen(): void {
  try {
    if (!document.fullscreenElement) {
      const el = document.documentElement as HTMLElement & {
        webkitRequestFullscreen?: () => Promise<void> | void;
      };
      if (el.requestFullscreen) void el.requestFullscreen();
      else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
    } else if (document.exitFullscreen) {
      void document.exitFullscreen();
    }
  } catch {
    // Abaikan jika peramban tidak mengizinkan layar penuh
  }
}

function getWeekDays(): Array<{ label: string; done: boolean }> {
  const now = new Date();
  const day = now.getDay();
  const diffToMon = day === 0 ? -6 : 1 - day;
  const mon = new Date(now.getFullYear(), now.getMonth(), now.getDate() + diffToMon);
  const labels = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
  const attempts = getAttempts();
  const trainedDates = new Set(
    attempts.map(a => {
      const d = new Date(a.t);
      return Number.isNaN(d.getTime())
        ? ""
        : `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
    })
  );

  return labels.map((label, idx) => {
    const d = new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + idx);
    const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
    return { label, done: trainedDates.has(key) };
  });
}

async function syncCloudContext(): Promise<void> {
  if (location.hostname.endsWith("github.io")) {
    backendOnline = false;
    return;
  }
  try {
    await api.health();
    backendOnline = true;
  } catch {
    backendOnline = false;
    return;
  }

  try {
    const me = await api.me();
    authUser = me.user;
    const ch = await api.getChildren();
    childrenList = ch.children;
    if (childrenList.length > 0 && !childrenList.some(c => c.id === activeChildId)) {
      activeChildId = childrenList[0].id;
      setActiveChildId(activeChildId);
    }
    if (activeChildId) {
      const bRes = await api.getBanks(activeChildId);
      cloudBestScores = {};
      for (const b of bRes.banks) {
        const bi = b.id - 1;
        if (b.best_score !== null) {
          cloudBestScores[String(bi)] = b.best_score;
        }
        if (b.best_by_shift) {
          for (const [shKey, sc] of Object.entries(b.best_by_shift)) {
            cloudBestScores[`${bi}:${shKey}`] = sc;
          }
        }
      }
    }
  } catch {
    authUser = null;
    childrenList = [];
    cloudBestScores = {};
  }
}

function getEffectiveProg(): Record<string, number> {
  const local = getProg();
  if (!authUser || !activeChildId) return local;
  const merged: Record<string, number> = { ...cloudBestScores };
  for (const [k, v] of Object.entries(local)) {
    merged[k] = Math.max(merged[k] || 0, v);
  }
  return merged;
}

function home(): void {
  stopTimer();
  S = null;
  const app = document.getElementById("app")!;
  const prog = getEffectiveProg();
  const wrong = getWrong();
  const settings = getSettings();
  const days = getWeekDays();
  const trainedCount = days.filter(d => d.done).length;
  const activeChild = childrenList.find(c => c.id === activeChildId) || null;

  const themeText =
    settings.theme === "dark" ? "Gelap" : settings.theme === "light" ? "Terang" : "Otomatis";

  let recTopic = -1;
  for (let i = 0; i < TT.length; i++) {
    let allDone = true;
    for (let sh = 0; sh < BANKS_PER_TOPIC; sh++) {
      if ((getBankScore(prog, i, sh) || 0) < 20) {
        allDone = false;
        break;
      }
    }
    if (!allDone) {
      recTopic = i;
      break;
    }
  }

  const stageHtml = ST.map(stage => {
    const itemsHtml = stage.banks
      .map(bi => {
        let doneCount = 0;
        let topicBest = 0;
        let hasAny = false;
        const subBtnsHtml = Array.from({ length: BANKS_PER_TOPIC }, (_, sh) => {
          const sc = getBankScore(prog, bi, sh);
          const hasSc = typeof sc === "number";
          if (hasSc) {
            hasAny = true;
            topicBest = Math.max(topicBest, sc);
            if (sc >= 20) doneCount += 1;
          }
          const isDone = hasSc && sc >= 20;
          return `
            <button class="sub-bank-btn ${isDone ? "done" : ""}" type="button" data-action="start" data-bi="${bi}" data-sh="${sh}">
              <span class="sub-bank-title">Bank ${sh + 1}</span>
              <span class="sub-bank-score">${hasSc ? `${sc}/25${isDone ? " ✓" : ""}` : "Belum"}</span>
            </button>
          `;
        }).join("");

        const wrongBtnsHtml = Array.from({ length: BANKS_PER_TOPIC }, (_, sh) => {
          const wList = getBankWrong(wrong, bi, sh);
          if (wList.length === 0) return "";
          return `
            <button class="btn-small" type="button" data-action="retry-wrong" data-bi="${bi}" data-sh="${sh}">
              Ulangi Bank ${sh + 1} (${wList.length})
            </button>
          `;
        }).join("");

        const completedAll = doneCount === BANKS_PER_TOPIC;
        const isRec = bi === recTopic;
        const hasCurated = (curatedByBank.get(bi + 1) || []).length > 0;

        return `
          <div class="bank-item ${isRec ? "recommended" : ""}">
            <div class="bank-head">
              <span class="bank-no">${bi + 1}</span>
              <div class="bank-info">
                <div class="bank-name">${esc(TT[bi])}</div>
                <div class="bank-meta">
                  <span class="badge ${completedAll ? "ok" : ""}">${doneCount}/${BANKS_PER_TOPIC} Bank ✓</span>
                  ${isRec ? '<span class="badge rec">Disarankan</span>' : ""}
                  ${hasCurated ? '<span class="badge">+ Soal Kurasi</span>' : ""}
                </div>
              </div>
              <div class="bank-score ${hasAny ? "" : "empty"}">
                ${hasAny ? `Terbaik ${topicBest}/25` : "Belum dicoba"}
              </div>
            </div>
            <div class="sub-banks">${subBtnsHtml}</div>
            ${wrongBtnsHtml ? `<div class="bank-actions">${wrongBtnsHtml}</div>` : ""}
          </div>
        `;
      })
      .join("");

    return `
      <section class="stage-group">
        <div class="stage-title">
          <h2>${esc(stage.name)}</h2>
          <span class="stage-period">${esc(stage.period)}</span>
        </div>
        <div class="bank-list">${itemsHtml}</div>
      </section>
    `;
  }).join("");

  app.innerHTML = `
    <header class="card hero">
      <h1>Latihan Olimpiade Matematika</h1>
      <p>
        ${activeChild ? `Profil aktif: <strong>${esc(activeChild.nickname)}</strong> (Kelas ${activeChild.grade}) • ` : ""}
        20 topik × 5 bank soal (100 bank) • 15–20 menit per hari
      </p>
      <div class="toolbar">
        <button class="btn-small" type="button" id="btn-theme">Tema: ${themeText}</button>
        <button class="btn-small" type="button" id="btn-timer">Timer: ${settings.timer ? "Nyala" : "Mati"}</button>
        <button class="btn-small" type="button" id="btn-fs">Mode TV (Layar Penuh)</button>
        <button class="btn-small" type="button" id="btn-parent">
          ${authUser ? "Portal Orang Tua ✓" : "Akun Orang Tua"}
        </button>
      </div>
      ${noticeMsg ? `<div class="notice">${esc(noticeMsg)}</div>` : ""}
    </header>

    <section class="card habit-card" aria-label="Kebiasaan latihan mingguan">
      <div class="habit-head">
        <span>Latihan minggu ini: ${trainedCount}/4 hari</span>
        <span class="habit-sub">Target ≥ 4 hari/minggu</span>
      </div>
      <div class="days-row">
        ${days.map(d => `<div class="day-pill ${d.done ? "done" : ""}">${d.label}${d.done ? " ✓" : ""}</div>`).join("")}
      </div>
    </section>

    ${stageHtml}

    <footer class="footer-tools">
      <div><strong>Catatan orang tua:</strong> ${backendOnline ? "Mode sinkronisasi tersedia di Akun Orang Tua." : "Berjalan dalam mode offline/lokal di perangkat ini."}</div>
      <div class="footer-btns">
        <button class="btn-small" type="button" id="btn-export">Simpan cadangan</button>
        <button class="btn-small" type="button" id="btn-import">Pulihkan cadangan</button>
      </div>
    </footer>
  `;
  noticeMsg = "";

  app.querySelectorAll<HTMLButtonElement>('[data-action="start"]').forEach(btn => {
    btn.onclick = () => start(Number(btn.dataset.bi), Number(btn.dataset.sh || 0));
  });
  app.querySelectorAll<HTMLButtonElement>('[data-action="retry-wrong"]').forEach(btn => {
    btn.onclick = () => startWrong(Number(btn.dataset.bi), Number(btn.dataset.sh || 0));
  });
  document.getElementById("btn-theme")!.onclick = () => {
    const order: Array<"auto" | "light" | "dark"> = ["auto", "light", "dark"];
    const nextTheme = order[(order.indexOf(settings.theme) + 1) % order.length];
    setSettings({ ...settings, theme: nextTheme });
    applyTheme();
    home();
  };
  document.getElementById("btn-timer")!.onclick = () => {
    setSettings({ ...settings, timer: !settings.timer });
    home();
  };
  document.getElementById("btn-fs")!.onclick = toggleFullscreen;
  document.getElementById("btn-parent")!.onclick = () => parentPortal();
  document.getElementById("btn-export")!.onclick = exportLocalData;
  document.getElementById("btn-import")!.onclick = importLocalData;
}

function exportLocalData(): void {
  const payload = {
    version: 2,
    exportedAt: new Date().toISOString(),
    prog: getProg(),
    attempts: getAttempts(),
    wrong: getWrong(),
    settings: getSettings()
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "cadangan-latihan-matematika.json";
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  noticeMsg = "Cadangan berhasil diunduh.";
  home();
}

function importLocalData(): void {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = "application/json,.json";
  input.onchange = () => {
    const file = input.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(String(reader.result || "{}"));
        if (data.prog && typeof data.prog === "object") setProg(data.prog);
        if (Array.isArray(data.attempts)) setAttempts(data.attempts);
        if (data.wrong && typeof data.wrong === "object") setWrong(data.wrong);
        if (data.settings && typeof data.settings === "object") setSettings(data.settings);
        applyTheme();
        noticeMsg = "Cadangan berhasil dipulihkan.";
      } catch {
        noticeMsg = "Berkas cadangan tidak valid.";
      }
      home();
    };
    reader.readAsText(file);
  };
  input.click();
}

async function start(bi: number, sh = 0): Promise<void> {
  stopTimer();
  const curated = curatedByBank.get(bi + 1) || [];
  const qs = build(bi, sh, curated);
  const settings = getSettings();

  S = {
    bi,
    sh,
    qs,
    i: 0,
    retry: false,
    draftList: new Array(qs.length).fill(null),
    lockedList: new Array(qs.length).fill(null),
    startedAt: Date.now(),
    attemptId: null
  };

  if (authUser && activeChildId && backendOnline) {
    try {
      const created = await api.startAttempt({
        child_id: activeChildId,
        bank_id: bi + 1,
        seed_shift: sh,
        mode: settings.timer ? "timed" : "normal",
        total_questions: qs.length
      });
      if (S) S.attemptId = created.attempt_id;
    } catch {
      // Tetap lanjut offline bila gagal
    }
  }

  startSessionTimer();
  quiz();
}

async function startWrong(bi: number, sh = 0): Promise<void> {
  stopTimer();
  const list = getBankWrong(getWrong(), bi, sh);
  if (list.length === 0) {
    home();
    return;
  }

  S = {
    bi,
    sh,
    qs: list,
    i: 0,
    retry: true,
    draftList: new Array(list.length).fill(null),
    lockedList: new Array(list.length).fill(null),
    startedAt: Date.now(),
    attemptId: null
  };

  if (authUser && activeChildId && backendOnline) {
    try {
      const created = await api.startAttempt({
        child_id: activeChildId,
        bank_id: bi + 1,
        seed_shift: sh,
        mode: "retry",
        total_questions: list.length
      });
      if (S) S.attemptId = created.attempt_id;
    } catch {
      // Abaikan jika offline
    }
  }

  startSessionTimer();
  quiz();
}

function startSessionTimer(): void {
  const settings = getSettings();
  if (!settings.timer) return;
  timerId = setInterval(() => {
    const el = document.getElementById("quiz-timer");
    if (!el || !S) return;
    const sec = Math.max(0, Math.floor((Date.now() - S.startedAt) / 1000));
    el.textContent = formatClock(sec);
  }, 1000);
}

function quiz(): void {
  if (!S) return home();
  const app = document.getElementById("app")!;
  const q = S.qs[S.i];
  const total = S.qs.length;
  const draft = S.draftList[S.i];
  const locked = S.lockedList[S.i];
  const isLocked = locked !== null;
  const answeredCount = S.lockedList.filter(x => x !== null).length;
  const pct = Math.round((answeredCount / total) * 100);
  const settings = getSettings();
  const elapsed = Math.max(0, Math.floor((Date.now() - S.startedAt) / 1000));
  const letters = ["A", "B", "C", "D", "E"];

  const optsHtml = q.o
    .map((optText, idx) => {
      let cls = "opt-btn";
      if (isLocked) {
        if (idx === q.a) cls += " correct";
        else if (idx === locked) cls += " wrong";
      } else if (draft === idx) {
        cls += " selected";
      }
      return `
        <button class="${cls}" type="button" data-idx="${idx}" ${isLocked ? "disabled" : ""}>
          <span class="opt-letter">${letters[idx]}</span>
          <span class="opt-val">${esc(optText)}</span>
        </button>
      `;
    })
    .join("");

  let feedbackHtml = "";
  if (isLocked) {
    const isRight = locked === q.a;
    feedbackHtml = `
      <div class="feedback-box ${isRight ? "ok" : "bad"}">
        <div class="feedback-status">
          ${isRight ? "✓ Benar! Hebat!" : `✗ Belum tepat. Jawaban benar: ${letters[q.a]}`}
        </div>
        <p class="feedback-exp">${esc(q.ex)}</p>
      </div>
    `;
  }

  const navHtml = `
    <div class="quiz-nav">
      <button class="btn-secondary nav-btn" type="button" id="btn-prev" ${S.i === 0 ? "disabled" : ""}>← Kembali</button>
      ${!isLocked ? `
        <button class="btn-primary nav-confirm" type="button" id="btn-confirm" ${draft === null ? "disabled" : ""}>
          Yakin Jawab
        </button>
      ` : ""}
      <button class="${isLocked ? "btn-primary" : "btn-secondary"} nav-btn" type="button" id="btn-next">
        ${S.i + 1 < total ? "Lanjut →" : "Lihat Hasil"}
      </button>
    </div>
  `;

  app.innerHTML = `
    <div class="quiz-top">
      <div class="quiz-meta">
        ${S.retry ? `Ulangi salah ${S.i + 1}/${total}` : `Soal ${S.i + 1}/${total}`} • Terjawab ${answeredCount}/${total}
      </div>
      <div class="quiz-right">
        ${settings.timer ? `<span id="quiz-timer" class="timer-pill">${formatClock(elapsed)}</span>` : ""}
        <button class="btn-small" type="button" id="btn-q-fs">Layar Penuh</button>
        <button class="btn-small" type="button" id="btn-quit">Keluar</button>
      </div>
    </div>

    <div class="progress-track" aria-hidden="true">
      <div class="progress-fill" style="width: ${pct}%"></div>
    </div>

    <article class="card quiz-card">
      <div class="quiz-grid">
        <div class="q-panel">
          <div class="q-bank-label">${S.bi + 1}. ${esc(TT[S.bi])} — Bank ${S.sh + 1}</div>
          <p class="q-text">${esc(q.q)}</p>
          ${q.svg ? `<div class="q-svg-wrap">${q.svg}</div>` : ""}
        </div>
        <div class="opts-panel">
          <div class="options">${optsHtml}</div>
          ${navHtml}
        </div>
        ${feedbackHtml ? `<div class="fb-panel">${feedbackHtml}</div>` : ""}
      </div>
    </article>
  `;

  document.getElementById("btn-q-fs")!.onclick = toggleFullscreen;
  document.getElementById("btn-quit")!.onclick = home;
  app.querySelectorAll<HTMLButtonElement>(".opt-btn").forEach(btn => {
    btn.onclick = () => pick(Number(btn.dataset.idx));
  });
  document.getElementById("btn-prev")!.onclick = prev;
  const confirmBtn = document.getElementById("btn-confirm");
  if (confirmBtn) confirmBtn.onclick = confirmPick;
  document.getElementById("btn-next")!.onclick = next;
}

function pick(i: number): void {
  if (!S || S.lockedList[S.i] !== null) return;
  S.draftList[S.i] = i;
  quiz();
}

function confirmPick(): void {
  if (!S || S.lockedList[S.i] !== null) return;
  const draft = S.draftList[S.i];
  if (draft === null) return;
  S.lockedList[S.i] = draft;
  quiz();
}

function prev(): void {
  if (!S || S.i <= 0) return;
  S.i -= 1;
  quiz();
}

function next(): void {
  if (!S) return home();
  if (S.i + 1 < S.qs.length) {
    S.i += 1;
    quiz();
  } else {
    void res();
  }
}

async function res(): Promise<void> {
  if (!S) return home();
  stopTimer();

  const total = S.qs.length;
  let score = 0;
  const wrongItems: BuiltQuestion[] = [];
  S.qs.forEach((q, idx) => {
    if (S!.lockedList[idx] === q.a) {
      score += 1;
    } else {
      wrongItems.push(q);
    }
  });

  const durationSec = Math.max(1, Math.round((Date.now() - S.startedAt) / 1000));
  const settings = getSettings();
  const letters = ["A", "B", "C", "D", "E"];

  if (!S.retry) {
    saveBankScore(S.bi, S.sh, score);

    const attempts = getAttempts();
    attempts.push({ b: S.bi, sh: S.sh, s: score, t: new Date().toISOString(), d: durationSec });
    setAttempts(attempts);

    saveBankWrong(S.bi, S.sh, wrongItems);
  }

  // Kirim snapshot jawaban ke backend Fase 4 bila aktif
  if (S.attemptId && authUser && backendOnline) {
    try {
      await api.finishAttempt(S.attemptId, {
        finished_at: new Date().toISOString(),
        duration_s: durationSec,
        answers: S.qs.map((q, idx) => {
          const optsObj: Record<string, string> = {};
          letters.forEach((l, j) => {
            optsObj[l] = q.o[j];
          });
          const chosenIdx = S!.lockedList[idx];
          return {
            no: idx + 1,
            question_id: q.questionId ?? null,
            prompt: q.q,
            options: optsObj,
            correct: letters[q.a],
            chosen: chosenIdx !== null ? letters[chosenIdx] : null,
            explanation: q.ex
          };
        })
      });
      if (!S.retry) {
        cloudBestScores[String(S.bi)] = Math.max(cloudBestScores[String(S.bi)] || 0, score);
        cloudBestScores[`${S.bi}:${S.sh}`] = Math.max(cloudBestScores[`${S.bi}:${S.sh}`] || 0, score);
      }
    } catch {
      // Tetap tampilkan hasil dari penyimpanan lokal
    }
  }

  const ratio = score / total;
  let msg = "Terus berlatih, kamu pasti makin paham!";
  if (ratio === 1) msg = "Luar biasa! Semua jawaban benar!";
  else if (ratio >= 0.8) msg = "Hebat sekali! Sudah siap melangkah lebih jauh!";
  else if (ratio >= 0.6) msg = "Bagus! Yuk ulangi yang salah supaya makin mahir.";

  const wrongReviewHtml =
    wrongItems.length > 0
      ? `
        <section class="wrong-review">
          <h3>Soal yang perlu diulang (${wrongItems.length}):</h3>
          ${wrongItems
            .map(
              item => `
            <div class="wrong-item">
              <div class="wrong-q">${esc(item.q)}</div>
              <div class="wrong-a">Jawaban benar: ${letters[item.a]}. ${esc(item.o[item.a])}</div>
              <div>${esc(item.ex)}</div>
            </div>
          `
            )
            .join("")}
        </section>
      `
      : "";

  const bi = S.bi;
  const curShift = S.sh;
  const nextShift = S.sh + 1 < BANKS_PER_TOPIC ? S.sh + 1 : 0;
  const retryMode = S.retry;
  const wrongCount = wrongItems.length;

  const app = document.getElementById("app")!;
  app.innerHTML = `
    <section class="card res-card">
      <div class="res-grid ${wrongCount > 0 ? "has-wrong" : ""}">
        <div class="res-summary">
          <div>${bi + 1}. ${esc(TT[bi])} — Bank ${curShift + 1}</div>
          <div class="res-score">${score}/${total}</div>
          <div class="res-msg">${esc(msg)}</div>
          <p class="res-sub">
            ${retryMode ? "Sesi mengulang soal yang salah selesai." : "Skor terbaikmu sudah tersimpan."}
            ${settings.timer ? ` • Waktu: ${formatClock(durationSec)}` : ""}
          </p>

          <div class="res-actions">
            ${!retryMode && wrongCount > 0 ? `<button class="btn-primary" type="button" id="btn-retry-wrong">Ulangi yang salah (${wrongCount})</button>` : ""}
            <button class="${!retryMode && wrongCount > 0 ? "btn-secondary" : "btn-primary"}" type="button" id="btn-new-set">Lanjut ke Bank ${nextShift + 1}</button>
            <button class="btn-secondary" type="button" id="btn-back-home">Kembali</button>
          </div>
        </div>

        ${wrongReviewHtml}
      </div>
    </section>
  `;

  const retryBtn = document.getElementById("btn-retry-wrong");
  if (retryBtn) retryBtn.onclick = () => startWrong(bi, curShift);
  document.getElementById("btn-new-set")!.onclick = () => start(bi, nextShift);
  document.getElementById("btn-back-home")!.onclick = home;
}

// =========================================================================
// Portal Orang Tua (Fase 4: Akun, Multi-Anak, Grafik Progres, Rencana, UU PDP)
// =========================================================================
function renderStageChartSvg(stageStats: Array<{ label: string; pct: number }>): string {
  const barW = 54;
  const gap = 20;
  const bars = stageStats
    .map((st, idx) => {
      const x = 18 + idx * (barW + gap);
      const h = Math.max(4, Math.round((st.pct / 100) * 76));
      const y = 86 - h;
      return `
        <rect x="${x}" y="${y}" width="${barW}" height="${h}" rx="6" fill="var(--primary)" />
        <text x="${x + barW / 2}" y="${y - 6}" text-anchor="middle" fill="var(--text)" font-size="12" font-weight="700">${st.pct}%</text>
        <text x="${x + barW / 2}" y="104" text-anchor="middle" fill="var(--muted)" font-size="11" font-weight="600">${esc(st.label)}</text>
      `;
    })
    .join("");

  return `
    <svg class="chart-svg" viewBox="0 0 310 115" role="img" aria-label="Grafik persentase skor terbaik per tahap">
      <line x1="12" y1="86" x2="298" y2="86" stroke="var(--border)" stroke-width="2" />
      ${bars}
    </svg>
  `;
}

async function parentPortal(statusMsg = ""): Promise<void> {
  const app = document.getElementById("app")!;
  await syncCloudContext();

  if (!backendOnline) {
    app.innerHTML = `
      <section class="card stack">
        <div class="row-between">
          <h2 style="margin:0">Portal Orang Tua</h2>
          <button class="btn-small" type="button" id="btn-p-home">Kembali</button>
        </div>
        <p class="muted">Server backend belum aktif. Aplikasi tetap dapat digunakan penuh secara offline di perangkat ini.</p>
      </section>
    `;
    document.getElementById("btn-p-home")!.onclick = home;
    return;
  }

  if (!authUser) {
    app.innerHTML = `
      <section class="card stack">
        <div class="row-between">
          <h2 style="margin:0">Akun Orang Tua</h2>
          <button class="btn-small" type="button" id="btn-p-home">Kembali</button>
        </div>
        <p class="muted">Masuk atau daftar untuk menyinkronkan profil anak, riwayat sesi, dan rencana belajar mingguan.</p>
        ${statusMsg ? `<div class="notice">${esc(statusMsg)}</div>` : ""}
        <input class="field" id="auth-email" type="email" placeholder="Email orang tua">
        <input class="field" id="auth-pass" type="password" placeholder="Kata sandi (min. 6 karakter)">
        <div class="toolbar">
          <button class="btn-primary" type="button" id="btn-login">Masuk</button>
          <button class="btn-secondary" type="button" id="btn-register">Daftar Akun Baru</button>
        </div>
      </section>
    `;
    document.getElementById("btn-p-home")!.onclick = home;
    document.getElementById("btn-login")!.onclick = async () => {
      const email = (document.getElementById("auth-email") as HTMLInputElement).value;
      const pass = (document.getElementById("auth-pass") as HTMLInputElement).value;
      try {
        await api.login(email, pass);
        await parentPortal("Berhasil masuk.");
      } catch (e) {
        await parentPortal(e instanceof Error ? e.message : "Gagal masuk.");
      }
    };
    document.getElementById("btn-register")!.onclick = async () => {
      const email = (document.getElementById("auth-email") as HTMLInputElement).value;
      const pass = (document.getElementById("auth-pass") as HTMLInputElement).value;
      try {
        await api.register(email, pass);
        await parentPortal("Akun berhasil dibuat.");
      } catch (e) {
        await parentPortal(e instanceof Error ? e.message : "Gagal mendaftar.");
      }
    };
    return;
  }

  const activeChild = childrenList.find(c => c.id === activeChildId) || null;
  let progressData: Awaited<ReturnType<typeof api.getProgress>> | null = null;
  let planData: Awaited<ReturnType<typeof api.getPlan>> | null = null;

  if (activeChild) {
    try {
      [progressData, planData] = await Promise.all([
        api.getProgress(activeChild.id),
        api.getPlan(activeChild.id)
      ]);
    } catch {
      // Abaikan
    }
  }

  const stageStats = ST.map(st => {
    const scores = st.banks.map(bi => {
      const row = progressData?.best_scores.find(b => b.bank_id === bi + 1);
      return row ? row.best_score : 0;
    });
    const avgPct = Math.round((scores.reduce((a, b) => a + b, 0) / (st.banks.length * 25)) * 100);
    return { label: `Tahap ${st.stage}`, pct: avgPct };
  });

  const localProg = getProg();
  const hasLocalScores = Object.keys(localProg).length > 0;

  app.innerHTML = `
    <div class="stack">
      <section class="card stack">
        <div class="row-between">
          <div>
            <h2 style="margin:0">Portal Orang Tua</h2>
            <div class="muted">${esc(authUser.email)}</div>
          </div>
          <div class="toolbar" style="margin:0">
            <button class="btn-small" type="button" id="btn-logout">Keluar Akun</button>
            <button class="btn-small" type="button" id="btn-p-home">Beranda</button>
          </div>
        </div>
        ${statusMsg ? `<div class="notice">${esc(statusMsg)}</div>` : ""}
      </section>

      <section class="card stack">
        <h3 style="margin:0">Profil Anak (Nama Panggilan Saja)</h3>
        ${childrenList.length > 0 ? `
          <div class="toolbar" style="margin:0">
            ${childrenList
              .map(
                c => `<button class="btn-small" style="${c.id === activeChildId ? "border-color:var(--primary);background:var(--primary-soft)" : ""}" type="button" data-child="${esc(c.id)}">${esc(c.nickname)} (Kls ${c.grade})</button>`
              )
              .join("")}
          </div>
        ` : '<p class="muted">Belum ada profil anak. Tambahkan di bawah ini.</p>'}
        <div class="toolbar" style="margin:0">
          <input class="field" id="child-nick" placeholder="Nama panggilan (mis. Budi)" style="flex:2;min-width:140px">
          <select class="field" id="child-grade" style="flex:1;min-width:100px">
            <option value="2" selected>Kelas 2</option>
            <option value="3">Kelas 3</option>
            <option value="1">Kelas 1</option>
            <option value="4">Kelas 4</option>
          </select>
          <button class="btn-small" type="button" id="btn-add-child">+ Tambah Anak</button>
        </div>
      </section>

      ${activeChild ? `
        <section class="card stack">
          <div class="row-between">
            <h3 style="margin:0">Perkembangan ${esc(activeChild.nickname)}</h3>
            ${hasLocalScores ? '<button class="btn-small" type="button" id="btn-import-local">Impor Skor Lokal</button>' : ""}
          </div>
          ${renderStageChartSvg(stageStats)}
          <div class="muted">Riwayat sesi selesai terbaru: ${progressData?.attempts.length || 0} sesi</div>
          ${(progressData?.attempts || []).slice(0, 5).map(a => `
            <div class="wrong-item">
              <strong>Bank ${a.bank_id}: ${esc(a.title)}</strong> (${esc(a.mode)}) — Skor <strong>${a.score}/${a.total_questions}</strong>
            </div>
          `).join("")}
        </section>

        <section class="card stack">
          <div class="row-between">
            <h3 style="margin:0">Rencana Belajar Mingguan</h3>
            <button class="btn-small" type="button" id="btn-gen-plan">Buat Target Minggu Ini</button>
          </div>
          ${planData?.plan?.items.length ? planData.plan.items.map(it => `
            <div class="row-between wrong-item">
              <span>Bank ${it.bank_id} • Target ${it.target_min} menit/hari</span>
              <button class="btn-small" type="button" data-toggle-plan="${esc(it.id)}">
                ${it.done_at ? "Selesai ✓" : "Tandai Selesai"}
              </button>
            </div>
          `).join("") : '<p class="muted">Belum ada rencana belajar aktif.</p>'}
        </section>

        <section class="card stack">
          <h3 style="margin:0">Privasi & Kontrol Data Anak (UU PDP)</h3>
          <div class="toolbar" style="margin:0">
            <button class="btn-small" type="button" id="btn-export-cloud">Ekspor Data Anak (JSON)</button>
            <button class="btn-small btn-danger" type="button" id="btn-delete-child">Hapus Semua Data Anak Ini</button>
          </div>
        </section>
      ` : ""}
    </div>
  `;

  document.getElementById("btn-p-home")!.onclick = home;
  document.getElementById("btn-logout")!.onclick = async () => {
    await api.logout();
    authUser = null;
    childrenList = [];
    setActiveChildId(null);
    activeChildId = null;
    await parentPortal("Anda telah keluar.");
  };

  app.querySelectorAll<HTMLButtonElement>("[data-child]").forEach(btn => {
    btn.onclick = async () => {
      activeChildId = btn.dataset.child || null;
      setActiveChildId(activeChildId);
      await parentPortal();
    };
  });

  document.getElementById("btn-add-child")!.onclick = async () => {
    const nickname = (document.getElementById("child-nick") as HTMLInputElement).value;
    const grade = Number((document.getElementById("child-grade") as HTMLSelectElement).value);
    try {
      const created = await api.createChild(nickname, grade);
      activeChildId = created.child.id;
      setActiveChildId(activeChildId);
      await parentPortal(`Profil ${created.child.nickname} ditambahkan.`);
    } catch (e) {
      await parentPortal(e instanceof Error ? e.message : "Gagal menambah anak.");
    }
  };

  const impBtn = document.getElementById("btn-import-local");
  if (impBtn && activeChild) {
    impBtn.onclick = async () => {
      const r = await api.importLocal(activeChild.id, localProg);
      await parentPortal(`Berhasil mengimpor ${r.imported} skor dari perangkat.`);
    };
  }

  const genPlanBtn = document.getElementById("btn-gen-plan");
  if (genPlanBtn && activeChild) {
    genPlanBtn.onclick = async () => {
      const today = new Date().toISOString().slice(0, 10);
      const end = new Date(Date.now() + 6 * 86400000).toISOString().slice(0, 10);
      await api.savePlan(activeChild.id, {
        starts_on: today,
        ends_on: end,
        items: [
          { bank_id: 1, week_start: today, target_min: 20 },
          { bank_id: 2, week_start: today, target_min: 20 }
        ]
      });
      await parentPortal("Rencana belajar mingguan dibuat.");
    };
  }

  app.querySelectorAll<HTMLButtonElement>("[data-toggle-plan]").forEach(btn => {
    btn.onclick = async () => {
      if (!activeChild) return;
      await api.savePlan(activeChild.id, { toggle_item_id: btn.dataset.togglePlan || "" });
      await parentPortal();
    };
  });

  const expCloud = document.getElementById("btn-export-cloud");
  if (expCloud && activeChild) {
    expCloud.onclick = async () => {
      const data = await api.exportChild(activeChild.id);
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `data-${activeChild.nickname}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      await parentPortal("Data anak berhasil diekspor.");
    };
  }

  const delChild = document.getElementById("btn-delete-child");
  if (delChild && activeChild) {
    delChild.onclick = async () => {
      await api.deleteChild(activeChild.id);
      activeChildId = null;
      setActiveChildId(null);
      await parentPortal("Profil dan seluruh data anak telah dihapus permanen.");
    };
  }
}

// Daftarkan Service Worker PWA bila didukung
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
}

// Inisialisasi awal
applyTheme();
home();
void syncCloudContext().then(() => {
  if (!S && document.getElementById("btn-parent")) {
    home();
  }
});
